#include "HomeApi.h"

#include <cstring>
#include <set>
#include <vector>

#include "DeviceSettings.h"
#include "HouseholdDevice.h"
#include "SetupLogic.h"
#include "esp_log.h"
#include "esp_mac.h"
#include "esp_netif.h"
#include "esp_system.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "lwip/inet.h"
#include "mdns.h"
#include "wifiProvisioning.h"

extern "C" bool log_store_clear_all();

namespace homeapi {

static const char *TAG = "HomeApi";
static const char *kPinHeader = "X-HomeYantric-Pin";
static const char *kPassHeader = "X-HomeYantric-Pass";

static std::string header(httpd_req_t *req, const char *name) {
    const size_t len = httpd_req_get_hdr_value_len(req, name);
    if (!len) return {};
    std::string value(len + 1, 0);
    if (httpd_req_get_hdr_value_str(req, name, value.data(), value.size()) != ESP_OK) return {};
    value.resize(len);
    return value;
}

// ---- Who may call ----

static bool knownOrigin(const std::string &origin) {
    setup::Subnet nets[2];
    size_t count = 0;
    for (const char *key : {"WIFI_STA_DEF", "WIFI_AP_DEF"}) {
        esp_netif_t *netif = esp_netif_get_handle_from_ifkey(key);
        esp_netif_ip_info_t info;
        if (netif && esp_netif_get_ip_info(netif, &info) == ESP_OK && info.ip.addr)
            nets[count++] = {lwip_ntohl(info.ip.addr), lwip_ntohl(info.netmask.addr)};
    }
    return setup::originAllowed(origin, nets, count);
}

static bool hasPass(httpd_req_t *req) {
    const std::string pass = header(req, kPassHeader);
    return !pass.empty() && home::checkPass(pass);
}

// A browser always names the website that sent a command. An app outside a browser does not,
// and an app built from web pages shows its pass instead.
static bool trustedSender(httpd_req_t *req) {
    const std::string origin = header(req, "Origin");
    return origin.empty() || knownOrigin(origin) || hasPass(req);
}

void addCors(httpd_req_t *req) {
    httpd_resp_set_hdr(req, "Vary", "Origin");
    const std::string origin = header(req, "Origin");
    if (origin.empty() || origin.size() > 200) return;
    bool ok = knownOrigin(origin) || hasPass(req);
    if (!ok && req->method == HTTP_OPTIONS) {
        // The browser asks first whether it may send a pass. The pass itself is checked on the real request.
        std::string wanted = header(req, "Access-Control-Request-Headers");
        for (char &c : wanted) c = tolower(static_cast<unsigned char>(c));
        ok = wanted.find("x-homeyantric-pass") != std::string::npos;
    }
    if (!ok) return;

    // The server keeps only a pointer until it answers, and live events answer from another task,
    // so remember each origin for good. The limit stops made-up names from filling the memory.
    static std::set<std::string> origins;
    auto it = origins.find(origin);
    if (it == origins.end()) {
        if (origins.size() >= 32) return;
        it = origins.insert(origin).first;
    }
    httpd_resp_set_hdr(req, "Access-Control-Allow-Origin", it->c_str());
    httpd_resp_set_hdr(req, "Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    httpd_resp_set_hdr(req, "Access-Control-Allow-Headers",
                       "Content-Type, contenttype, Accept, X-HomeYantric-Pin, X-HomeYantric-Pass");
    httpd_resp_set_hdr(req, "Access-Control-Max-Age", "600");
}

static esp_err_t guarded(httpd_req_t *req) {
    const httpd_uri_t *uri = static_cast<const httpd_uri_t *>(req->user_ctx);
    req->user_ctx = uri->user_ctx;
    if (req->method == HTTP_POST && !trustedSender(req)) {
        ESP_LOGW(TAG, "Refused %s from another website", req->uri);
        httpd_resp_set_status(req, "403 Forbidden");
        cJSON *root = cJSON_CreateObject();
        cJSON_AddStringToObject(root, "error", "origin");
        return sendJson(req, root);
    }
    return uri->handler(req);
}

esp_err_t registerGuarded(httpd_handle_t server, const httpd_uri_t *uri) {
    httpd_uri_t wrapped = *uri;
    wrapped.handler = guarded;
    wrapped.user_ctx = const_cast<httpd_uri_t *>(uri);  // every httpd_uri_t here is static
    const esp_err_t err = httpd_register_uri_handler(server, &wrapped);
    if (err != ESP_OK) ESP_LOGE(TAG, "Could not register %s: %s", uri->uri, esp_err_to_name(err));
    return err;
}

// ---- Answers ----

esp_err_t sendJson(httpd_req_t *req, cJSON *root) {
    char *text = cJSON_PrintUnformatted(root);
    cJSON_Delete(root);
    if (!text) return httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Out of memory");
    httpd_resp_set_type(req, "application/json");
    httpd_resp_set_hdr(req, "Cache-Control", "no-store");
    const esp_err_t err = httpd_resp_sendstr(req, text);
    cJSON_free(text);
    return err;
}

static esp_err_t sendOk(httpd_req_t *req) {
    cJSON *root = cJSON_CreateObject();
    cJSON_AddStringToObject(root, "status", "ok");
    return sendJson(req, root);
}

static esp_err_t sendError(httpd_req_t *req, const char *status, const char *error) {
    httpd_resp_set_status(req, status);
    cJSON *root = cJSON_CreateObject();
    cJSON_AddStringToObject(root, "error", error);
    return sendJson(req, root);
}

static bool pinAccepted(httpd_req_t *req, const std::string &pin) {
    unsigned wait = 0;
    const home::Check check = home::checkPin(pin, &wait);
    if (check == home::Check::Ok) return true;
    if (check == home::Check::Wrong) {
        sendError(req, "401 Unauthorized", "pin");
        return false;
    }
    httpd_resp_set_status(req, "429 Too Many Requests");
    cJSON *root = cJSON_CreateObject();
    cJSON_AddStringToObject(root, "error", "locked");
    cJSON_AddNumberToObject(root, "wait_s", wait);
    sendJson(req, root);
    return false;
}

bool allowed(httpd_req_t *req) {
    return !home::hasPin() || hasPass(req) || pinAccepted(req, header(req, kPinHeader));
}

static bool readBody(httpd_req_t *req, size_t limit, std::vector<uint8_t> *out) {
    if (req->content_len == 0 || req->content_len > limit) return false;
    out->resize(req->content_len);
    size_t used = 0;
    while (used < out->size()) {
        const int n = httpd_req_recv(req, reinterpret_cast<char *>(out->data()) + used, out->size() - used);
        if (n == HTTPD_SOCK_ERR_TIMEOUT) continue;
        if (n <= 0) return false;
        used += n;
    }
    return true;
}

// Answers 400 and returns null when the body is not a JSON object.
static cJSON *readJson(httpd_req_t *req, size_t limit) {
    std::vector<uint8_t> body;
    cJSON *root = readBody(req, limit, &body)
                      ? cJSON_ParseWithLength(reinterpret_cast<const char *>(body.data()), body.size()) : nullptr;
    if (cJSON_IsObject(root)) return root;
    cJSON_Delete(root);
    sendError(req, "400 Bad Request", "json");
    return nullptr;
}

static std::string text(const cJSON *root, const char *name) {
    const cJSON *item = cJSON_GetObjectItemCaseSensitive(root, name);
    return cJSON_IsString(item) && item->valuestring ? item->valuestring : "";
}

// ---- Clock ----

static esp_err_t timeHandler(httpd_req_t *req) {
    addCors(req);
    if (req->method == HTTP_POST) {
        cJSON *root = readJson(req, 256);
        if (!root) return ESP_OK;
        const std::string tz = text(root, "tz"), name = text(root, "name");
        const bool keep = cJSON_IsTrue(cJSON_GetObjectItemCaseSensitive(root, "only_if_unset")) && !device::timezone().empty();
        cJSON_Delete(root);
        if (!keep && !device::setTimezone(tz, name)) return sendError(req, "400 Bad Request", "tz");
    }
    cJSON *root = cJSON_CreateObject();
    cJSON_AddStringToObject(root, "tz", device::timezone().c_str());
    cJSON_AddStringToObject(root, "name", device::timezoneName().c_str());
    const time_t now = time(nullptr);
    if (now > 1700000000) {  // the clock has been set from the internet
        tm local;
        localtime_r(&now, &local);
        char clock[24];
        strftime(clock, sizeof(clock), "%Y-%m-%dT%H:%M:%S", &local);
        cJSON_AddStringToObject(root, "local", clock);
    }
    return sendJson(req, root);
}

// ---- PIN and passes ----

// GET: is there a PIN? POST {"pin"}: is it right? POST {"pin","new"}: change it.
static esp_err_t pinHandler(httpd_req_t *req) {
    addCors(req);
    if (req->method == HTTP_POST) {
        cJSON *root = readJson(req, 128);
        if (!root) return ESP_OK;
        const std::string pin = text(root, "pin"), next = text(root, "new");
        cJSON_Delete(root);
        if (!pinAccepted(req, pin)) return ESP_OK;  // a pass is not enough here
        if (!next.empty()) {
            if (!setup::validPin(next)) return sendError(req, "400 Bad Request", "digits");
            if (!home::setPin(next)) return sendError(req, "500 Internal Server Error", "save");
        }
        return sendOk(req);
    }
    cJSON *root = cJSON_CreateObject();
    cJSON_AddBoolToObject(root, "set", home::hasPin());
    return sendJson(req, root);
}

// GET: who has a pass. POST {"add":"Kitchen iPad"}: a new pass. POST {"cancel":id}: end one.
static esp_err_t passHandler(httpd_req_t *req) {
    addCors(req);
    if (!home::hasPin()) return sendError(req, "409 Conflict", "no_pin");
    if (req->method == HTTP_POST) {
        cJSON *root = readJson(req, 256);
        if (!root) return ESP_OK;
        const std::string name = text(root, "add");
        const cJSON *cancel = cJSON_GetObjectItemCaseSensitive(root, "cancel");
        const bool cancelling = cJSON_IsNumber(cancel);
        const uint32_t id = cancelling ? static_cast<uint32_t>(cancel->valuedouble) : 0;
        cJSON_Delete(root);
        if (cancelling) {
            if (!allowed(req)) return ESP_OK;
            return home::cancelPass(id) ? sendOk(req) : sendError(req, "404 Not Found", "id");
        }
        if (name.empty() || name.size() > home::kMaxPassName) return sendError(req, "400 Bad Request", "name");
        if (!pinAccepted(req, header(req, kPinHeader))) return ESP_OK;  // a pass cannot make more passes
        uint32_t newId = 0;
        const std::string pass = home::addPass(name, &newId);
        if (pass.empty()) return sendError(req, "409 Conflict", "full");
        cJSON *res = cJSON_CreateObject();
        cJSON_AddNumberToObject(res, "id", newId);
        cJSON_AddStringToObject(res, "pass", pass.c_str());
        return sendJson(req, res);
    }
    if (!allowed(req)) return ESP_OK;
    cJSON *list = cJSON_CreateArray();
    for (const home::Pass &p : home::passes()) {
        cJSON *item = cJSON_CreateObject();
        cJSON_AddNumberToObject(item, "id", p.id);
        cJSON_AddStringToObject(item, "name", p.name.c_str());
        cJSON_AddItemToArray(list, item);
    }
    return sendJson(req, list);
}

// ---- Between devices ----

static esp_err_t syncHandler(httpd_req_t *req) {
    std::vector<uint8_t> body, reply;
    if (!readBody(req, 4096, &body)) return sendError(req, "400 Bad Request", "size");
    if (!home::answerSync(body, &reply)) return sendError(req, "409 Conflict", "household");
    httpd_resp_set_type(req, "application/octet-stream");
    return httpd_resp_send(req, reinterpret_cast<const char *>(reply.data()), reply.size());
}

static int hexDigit(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    return -1;
}

static esp_err_t joinHandler(httpd_req_t *req) {
    cJSON *root = readJson(req, 8192);
    if (!root) return ESP_OK;
    const std::string pin = text(root, "pin"), hex = text(root, "home");
    cJSON_Delete(root);
    std::vector<uint8_t> theirs, reply;
    for (size_t i = 0; i + 1 < hex.size(); i += 2) {
        const int high = hexDigit(hex[i]), low = hexDigit(hex[i + 1]);
        if (high < 0 || low < 0) return sendError(req, "400 Bad Request", "home");
        theirs.push_back(static_cast<uint8_t>(high << 4 | low));
    }
    unsigned wait = 0;
    switch (home::answerJoin(pin, theirs, &reply, &wait)) {
        case home::Check::Ok: break;
        case home::Check::Wrong: return sendError(req, "401 Unauthorized", "pin");
        case home::Check::Locked: return sendError(req, "429 Too Many Requests", "locked");
    }
    httpd_resp_set_type(req, "application/octet-stream");
    return httpd_resp_send(req, reinterpret_cast<const char *>(reply.data()), reply.size());
}

static std::vector<std::string> peerAddresses() {
    std::vector<std::string> out;
    mdns_result_t *results = nullptr;
    if (mdns_query_ptr("_homeyantric", "_tcp", 2000, 16, &results) != ESP_OK) return out;
    for (mdns_result_t *r = results; r; r = r->next) {
        if (!r->hostname || device::hostname() == r->hostname) continue;
        for (mdns_ip_addr_t *a = r->addr; a; a = a->next) {
            if (a->addr.type != ESP_IPADDR_TYPE_V4) continue;
            char ip[16];
            esp_ip4addr_ntoa(&a->addr.u_addr.ip4, ip, sizeof(ip));
            out.push_back(ip);
            break;
        }
    }
    mdns_query_results_free(results);
    return out;
}

void startSharing() { home::startSharing(peerAddresses); }

// ---- Setup and erase ----

static void restartSoon() {
    vTaskDelay(pdMS_TO_TICKS(300));  // let the answer leave
    esp_restart();
}

// Opens the setup network and keeps the current Wi-Fi until a new one works.
static esp_err_t resetWifiHandler(httpd_req_t *req) {
    addCors(req);
    if (!allowed(req)) return ESP_OK;
    device::requestSetup(device::SetupRequest::App);
    cJSON *root = cJSON_CreateObject();
    cJSON_AddStringToObject(root, "status", "ok");
    cJSON_AddStringToObject(root, "setup_ssid", device::setupSsid().c_str());
    sendJson(req, root);
    restartSoon();
    return ESP_OK;
}

// What the printed label shows.
static esp_err_t setupLabelHandler(httpd_req_t *req) {
    addCors(req);
    if (!allowed(req)) return ESP_OK;
    cJSON *root = cJSON_CreateObject();
    cJSON_AddStringToObject(root, "ssid", device::setupSsid().c_str());
    cJSON_AddStringToObject(root, "password", device::setupPassword().c_str());
    cJSON_AddStringToObject(root, "address", ("http://" + device::hostname() + ".local").c_str());
    return sendJson(req, root);
}

static esp_err_t eraseHandler(httpd_req_t *req) {
    addCors(req);
    if (!allowed(req)) return ESP_OK;
    cJSON *root = readJson(req, 64);
    if (!root) return ESP_OK;
    const bool confirmed = text(root, "confirm") == "erase";
    cJSON_Delete(root);
    if (!confirmed) return sendError(req, "400 Bad Request", "confirm");
    ESP_LOGW(TAG, "Erasing all settings");
    log_store_clear_all();
    const bool ok = device::eraseSettings();
    if (ok) sendOk(req);
    else sendError(req, "500 Internal Server Error", "erase");
    restartSoon();
    return ESP_OK;
}

std::string chipId() {
    uint8_t mac[6] = {};
    esp_read_mac(mac, ESP_MAC_WIFI_STA);
    char id[13];
    snprintf(id, sizeof(id), "%02x%02x%02x%02x%02x%02x", mac[0], mac[1], mac[2], mac[3], mac[4], mac[5]);
    return id;
}

void registerHandlers(httpd_handle_t server) {
    static const httpd_uri_t uris[] = {
        {"/rpc/System.Time", HTTP_GET, timeHandler, nullptr},
        {"/rpc/System.Time", HTTP_POST, timeHandler, nullptr},
        {"/rpc/System.Pin", HTTP_GET, pinHandler, nullptr},
        {"/rpc/System.Pin", HTTP_POST, pinHandler, nullptr},
        {"/rpc/System.Setup", HTTP_GET, setupLabelHandler, nullptr},
        {"/rpc/System.Erase", HTTP_POST, eraseHandler, nullptr},
        {"/rpc/Home.Pass", HTTP_GET, passHandler, nullptr},
        {"/rpc/Home.Pass", HTTP_POST, passHandler, nullptr},
        {"/rpc/Home.Sync", HTTP_POST, syncHandler, nullptr},
        {"/rpc/Home.Join", HTTP_POST, joinHandler, nullptr},
        {"/reset_wifi", HTTP_POST, resetWifiHandler, nullptr},
    };
    for (const httpd_uri_t &uri : uris) registerGuarded(server, &uri);
}

}  // namespace homeapi
