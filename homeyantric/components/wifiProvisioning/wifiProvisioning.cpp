#include "wifiProvisioning.h"
#include "BoardConfig.h"
#include "DeviceSettings.h"
#include "HouseholdDevice.h"
#include "SetupLogic.h"
#ifdef CONFIG_APP_ENABLE_MATTER
#include "MatterManager.h"
#endif

#include <atomic>
#include <cstdio>
#include <cstring>
#include <mutex>
#include <set>
#include <string>

extern "C" {
#include "freertos/FreeRTOS.h"
#include "freertos/queue.h"
#include "freertos/task.h"

#include "esp_wifi.h"
#include "esp_event.h"
#include "esp_log.h"
#include "esp_system.h"
#include "esp_timer.h"
#include "nvs_flash.h"
#include "esp_netif.h"
#include "esp_mac.h"

#include "lwip/inet.h"
#include "lwip/sockets.h"

#include "esp_http_server.h"
#include "mdns.h"

#include "cJSON.h"
}

static const char *TAG = "WiFiProvisioning";
static const char *const kSetupIp = "192.168.4.1";  // ESP-IDF's default for its own network
extern "C" bool log_store_cleanup_if_low();

static wifiProvisioningConfig provConfig;
static bool dnsStop = false;
static int dnsSock = -1;
static httpd_handle_t g_http_server = nullptr;
static std::atomic<bool> s_setupOpen{false};
static std::atomic<bool> s_newPinAllowed{false};

// What the web pages may read. Only the setup task writes it.
struct Snapshot {
    setup::WifiMachine::State state = setup::WifiMachine::State::Idle;
    std::string ssid, ip, error;
};
static Snapshot s_snapshot;
static std::mutex s_snapshotMutex;

static Snapshot snapshot() {
    std::lock_guard<std::mutex> lock(s_snapshotMutex);
    return s_snapshot;
}

static void startSoftAP();
static void startDnsCaptivePortal();
static httpd_handle_t startWebserver();
static void stopWebserver();

extern const uint8_t provisioning_html_start[] asm("_binary_provisioning_html_start");
extern const uint8_t provisioning_html_end[] asm("_binary_provisioning_html_end");
extern const uint8_t styles_css_start[] asm("_binary_styles_css_start");
extern const uint8_t styles_css_end[] asm("_binary_styles_css_end");

// -------------------- Setup task --------------------
// Wi-Fi events and web requests only post messages. One task owns every decision,
// so an event can never race a password being typed.

struct Message {
    enum Type : uint8_t { Lost, Address, TryNew, Scan, Person, CloseSetup } type;
    uint8_t reason;
    char ssid[33];
    char password[65];
    uint32_t ip;
};
static QueueHandle_t s_queue = nullptr;

static bool post(const Message &m) {
    return s_queue && xQueueSend(s_queue, &m, pdMS_TO_TICKS(200)) == pdTRUE;
}

static bool post(Message::Type type) {
    Message m = {};
    m.type = type;
    return post(m);
}

class DeviceActions : public setup::WifiActions {
public:
    void connect(const setup::Credentials &c) override {
        wifi_config_t cfg = {};
        strncpy(reinterpret_cast<char *>(cfg.sta.ssid), c.ssid.c_str(), sizeof(cfg.sta.ssid));
        strncpy(reinterpret_cast<char *>(cfg.sta.password), c.password.c_str(), sizeof(cfg.sta.password));
        // Be permissive for mixed WPA2/WPA3 networks and avoid PMF-required failures.
        cfg.sta.threshold.authmode = c.password.empty() ? WIFI_AUTH_OPEN : WIFI_AUTH_WPA2_PSK;
        cfg.sta.pmf_cfg.capable = true;
        cfg.sta.pmf_cfg.required = false;

        ESP_LOGI(TAG, "Joining '%s'", c.ssid.c_str());
        esp_err_t err = esp_wifi_set_config(WIFI_IF_STA, &cfg);
        for (int i = 0; err == ESP_ERR_WIFI_STATE && i < 10; ++i) {  // an older attempt is still ending
            esp_wifi_disconnect();
            vTaskDelay(pdMS_TO_TICKS(200));
            err = esp_wifi_set_config(WIFI_IF_STA, &cfg);
        }
        if (err == ESP_OK) err = esp_wifi_connect();
        // A failure here is treated like a router that never answers, and is tried again.
        if (err != ESP_OK) ESP_LOGW(TAG, "Join could not start: %s", esp_err_to_name(err));
    }
    void disconnect() override { esp_wifi_disconnect(); }
    void openSetup() override {
        s_setupOpen = true;
        startSoftAP();
        g_http_server = startWebserver();
        startDnsCaptivePortal();
    }
    void closeSetup() override {
        ESP_LOGI(TAG, "Closing the setup network");
        esp_wifi_set_mode(WIFI_MODE_STA);
        s_setupOpen = false;
        dnsStop = true;
        if (dnsSock >= 0) shutdown(dnsSock, SHUT_RDWR);  // its task closes it
    }
    void save(const setup::Credentials &c) override { device::saveWifi(c); }
    void online() override { justOnline = true; }
    bool justOnline = false;
};

static void publish(const setup::WifiMachine &machine, const std::string &ip) {
    std::lock_guard<std::mutex> lock(s_snapshotMutex);
    s_snapshot.state = machine.state();
    s_snapshot.ssid = machine.ssid();
    s_snapshot.error = machine.error();
    s_snapshot.ip = ip;
}

struct StartInfo {
    setup::Credentials saved;
    bool alreadySaved;
    bool force;
};

static void setupTask(void *arg) {
    static DeviceActions actions;
    static setup::WifiMachine machine(actions);
    std::string ip;
    {
        StartInfo *info = static_cast<StartInfo *>(arg);
        machine.start(info->saved, info->alreadySaved, info->force, esp_timer_get_time() / 1000);
        delete info;
    }
    publish(machine, ip);

    Message m;
    while (true) {
        const bool got = xQueueReceive(s_queue, &m, pdMS_TO_TICKS(250)) == pdTRUE;
        const int64_t now = esp_timer_get_time() / 1000;
        if (got) switch (m.type) {
            case Message::Lost:
                ESP_LOGW(TAG, "Wi-Fi not connected, code %d", m.reason);
                machine.disconnected(m.ssid, m.reason, now);
                break;
            case Message::Address: {
                char text[16];
                inet_ntoa_r(m.ip, text, sizeof(text));
                ip = text;
                ESP_LOGI(TAG, "Got IP: %s", text);
                machine.gotAddress(now);
                break;
            }
            case Message::TryNew: machine.tryNew({m.ssid, m.password}, now); break;
            case Message::Scan: machine.beforeScan(now); break;
            case Message::Person: machine.personActive(now); break;
            case Message::CloseSetup: machine.closeSetupNow(); break;
        }
        machine.tick(now);
        publish(machine, ip);
        if (actions.justOnline) {
            actions.justOnline = false;
            stopWebserver();  // the main app takes over port 80
            if (provConfig.onSuccess) provConfig.onSuccess(ip.c_str());
        }
    }
}

static void wifiEventHandler(void *, esp_event_base_t base, int32_t id, void *data)
{
    Message m = {};
    if (base == WIFI_EVENT && id == WIFI_EVENT_STA_DISCONNECTED) {
        m.type = Message::Lost;
        if (auto *lost = static_cast<wifi_event_sta_disconnected_t *>(data)) {
            m.reason = lost->reason;
            memcpy(m.ssid, lost->ssid, sizeof(lost->ssid));
        }
        post(m);
    } else if (base == IP_EVENT && id == IP_EVENT_STA_GOT_IP && data) {
        m.type = Message::Address;
        m.ip = static_cast<ip_event_got_ip_t *>(data)->ip_info.ip.addr;
        post(m);
    }
}

static void startSoftAP()
{
    if (!esp_netif_get_handle_from_ifkey("WIFI_AP_DEF")) esp_netif_create_default_wifi_ap();

    const std::string &ssid = device::setupSsid();
    const std::string &password = device::setupPassword();
    wifi_config_t cfg = {};
    strncpy(reinterpret_cast<char *>(cfg.ap.ssid), ssid.c_str(), sizeof(cfg.ap.ssid));
    strncpy(reinterpret_cast<char *>(cfg.ap.password), password.c_str(), sizeof(cfg.ap.password));
    cfg.ap.ssid_len = ssid.size();
    cfg.ap.max_connection = 4;
    cfg.ap.authmode = WIFI_AUTH_WPA2_PSK;
    cfg.ap.pmf_cfg.required = false;

    ESP_ERROR_CHECK(esp_wifi_set_mode(WIFI_MODE_APSTA));
    ESP_ERROR_CHECK(esp_wifi_set_config(WIFI_IF_AP, &cfg));
    // 20 MHz only. At the default 40 MHz, following a 20 MHz router to its channel during a
    // join stopped the setup network on a bare ESP32-S3 (2026-12-24): the phone lost the page.
    esp_err_t bw = esp_wifi_set_bandwidth(WIFI_IF_AP, WIFI_BW_HT20);
    if (bw != ESP_OK) ESP_LOGW(TAG, "Setup network bandwidth: %s", esp_err_to_name(bw));
    ESP_LOGI(TAG, "Setup network open: %s at %s", ssid.c_str(), kSetupIp);
}

// -------------------- Captive Portal DNS --------------------

static void dnsServerTask(void *pvParameters)
{
    dnsStop = false;
    dnsSock = socket(AF_INET, SOCK_DGRAM, IPPROTO_IP);
    if (dnsSock < 0) {
        ESP_LOGE(TAG, "DNS socket failed");
        vTaskDelete(NULL);
        return;
    }

    struct sockaddr_in addr{};
    addr.sin_family = AF_INET;
    addr.sin_addr.s_addr = htonl(INADDR_ANY);
    addr.sin_port = htons(53);

    if (bind(dnsSock, (struct sockaddr *)&addr, sizeof(addr)) < 0) {
        ESP_LOGE(TAG, "DNS bind failed");
        close(dnsSock);
        dnsSock = -1;
        vTaskDelete(NULL);
        return;
    }

    ESP_LOGI(TAG, "DNS captive portal server started");

    uint8_t rx_buf[512];

    while (true) {
        struct sockaddr_in source_addr{};
        socklen_t socklen = sizeof(source_addr);
        int len = recvfrom(dnsSock, rx_buf, sizeof(rx_buf), 0,
                           (struct sockaddr *)&source_addr, &socklen);
        if (dnsStop || len <= 0) {
            break;
        }
        if (len < 17) continue;  // shorter than any real question

        uint8_t tx_buf[512];
        if (len > (int)sizeof(tx_buf)) len = sizeof(tx_buf);

        memcpy(tx_buf, rx_buf, len);

        tx_buf[2] |= 0x80;
        tx_buf[3] |= 0x80;
        tx_buf[7] = 1;

        int pos = 12;
        while (pos < len && tx_buf[pos] != 0) {
            pos += tx_buf[pos] + 1;
        }
        pos += 5;

        if (pos + 16 > (int)sizeof(tx_buf)) continue;

        tx_buf[pos++] = 0xC0;
        tx_buf[pos++] = 0x0C;
        tx_buf[pos++] = 0x00;
        tx_buf[pos++] = 0x01;
        tx_buf[pos++] = 0x00;
        tx_buf[pos++] = 0x01;
        tx_buf[pos++] = 0x00;
        tx_buf[pos++] = 0x00;
        tx_buf[pos++] = 0x00;
        tx_buf[pos++] = 0x3C;
        tx_buf[pos++] = 0x00;
        tx_buf[pos++] = 0x04;

        inet_pton(AF_INET, kSetupIp, &tx_buf[pos]);
        pos += 4;

        sendto(dnsSock, tx_buf, pos, 0, (struct sockaddr *)&source_addr, socklen);
    }

    if (dnsSock >= 0) {
        close(dnsSock);
        dnsSock = -1;
    }
    vTaskDelete(NULL);
}

static void startDnsCaptivePortal()
{
    xTaskCreate(&dnsServerTask, "dnsServerTask", 4096, NULL, 5, NULL);
}

// -------------------- HTTP Server + Handlers --------------------

static esp_err_t sendJson(httpd_req_t *req, cJSON *root)
{
    char *text = cJSON_PrintUnformatted(root);
    cJSON_Delete(root);
    if (!text) return httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Out of memory");
    httpd_resp_set_type(req, "application/json");
    httpd_resp_set_hdr(req, "Cache-Control", "no-store");
    const esp_err_t err = httpd_resp_sendstr(req, text);
    cJSON_free(text);
    return err;
}

static esp_err_t badRequest(httpd_req_t *req, const char *message)
{
    httpd_resp_set_status(req, "400 Bad Request");
    cJSON *root = cJSON_CreateObject();
    cJSON_AddStringToObject(root, "error", message);
    return sendJson(req, root);
}

static esp_err_t setupPageHandler(httpd_req_t *req)
{
    // Phones probe other names to find this page. Send them to one address, so that the
    // page's later requests still reach the device once the main app has taken over.
    char host[64] = {};
    httpd_req_get_hdr_value_str(req, "Host", host, sizeof(host));
    if (strcmp(host, kSetupIp) != 0 || strcmp(req->uri, "/") != 0) {
        httpd_resp_set_status(req, "302 Found");
        httpd_resp_set_hdr(req, "Location", "http://192.168.4.1/");
        return httpd_resp_send(req, nullptr, 0);
    }
    post(Message::Person);
    httpd_resp_set_type(req, "text/html");
    httpd_resp_set_hdr(req, "Cache-Control", "no-store");
    return httpd_resp_send(req, reinterpret_cast<const char *>(provisioning_html_start),
                           provisioning_html_end - provisioning_html_start - 1);  // EMBED_TXTFILES adds a zero
}

static esp_err_t stylesCssGetHandler(httpd_req_t *req)
{
    httpd_resp_set_type(req, "text/css");
    return httpd_resp_send(req, reinterpret_cast<const char *>(styles_css_start),
                           styles_css_end - styles_css_start - 1);
}

static esp_err_t matterInfoHandler(httpd_req_t *req)
{
#if ENABLE_MATTER
    const char *qr = nullptr;
    const char *manual = nullptr;
    int pin = 0, disc = 0, vid = 0, pid = 0;
#ifdef CONFIG_APP_ENABLE_MATTER
    qr = MatterManager::instance().getQrCode();
    pin = MatterManager::instance().getPinCode();
    disc = MatterManager::instance().getDiscriminator();
    vid = MatterManager::instance().getVid();
    pid = MatterManager::instance().getPid();
    manual = MatterManager::instance().getManualCode();
#endif
    cJSON *root = cJSON_CreateObject();
    cJSON_AddStringToObject(root, "qr", qr);
    cJSON_AddStringToObject(root, "manual", manual);
    cJSON_AddNumberToObject(root, "pin", pin);
    cJSON_AddNumberToObject(root, "discriminator", disc);
    cJSON_AddNumberToObject(root, "vid", vid);
    cJSON_AddNumberToObject(root, "pid", pid);

    char *resp_str = cJSON_PrintUnformatted(root);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_sendstr(req, resp_str);

    cJSON_free(resp_str);
    cJSON_Delete(root);
    return ESP_OK;
#else
    httpd_resp_send_err(req, HTTPD_404_NOT_FOUND, "Matter disabled");
    return ESP_FAIL;
#endif
}


static esp_err_t infoGetHandler(httpd_req_t *req)
{
    cJSON *root = cJSON_CreateObject();
    cJSON_AddStringToObject(root, "name", device::setupSsid().c_str());
    cJSON_AddStringToObject(root, "address", ("http://" + device::hostname() + ".local").c_str());
    cJSON_AddStringToObject(root, "room", device::room().c_str());
    cJSON_AddBoolToObject(root, "newPin", s_newPinAllowed);
    cJSON_AddBoolToObject(root, "pinRequired", !home::hasPin());
    return sendJson(req, root);
}

static esp_err_t scanGetHandler(httpd_req_t *req)
{
    post(Message::Scan);
    wifi_scan_config_t config = {};
    esp_err_t err = ESP_FAIL;
    for (int i = 0; i < 10 && err != ESP_OK; ++i) {  // refused while a join is still ending
        vTaskDelay(pdMS_TO_TICKS(300));
        err = esp_wifi_scan_start(&config, true);
    }
    uint16_t count = 0;
    if (err == ESP_OK) err = esp_wifi_scan_get_ap_num(&count);
    if (err != ESP_OK) {
        ESP_LOGW(TAG, "Scan failed: %s", esp_err_to_name(err));
        httpd_resp_set_status(req, "503 Service Unavailable");
        cJSON *root = cJSON_CreateObject();
        cJSON_AddStringToObject(root, "error", "The scan did not work. Try again.");
        return sendJson(req, root);
    }
    if (count > 40) count = 40;
    cJSON *list = cJSON_CreateArray();
    wifi_ap_record_t *records = static_cast<wifi_ap_record_t *>(calloc(count ? count : 1, sizeof(wifi_ap_record_t)));
    if (records && esp_wifi_scan_get_ap_records(&count, records) == ESP_OK) {
        std::set<std::string> seen;  // strongest first, so later copies of a name are weaker
        for (int i = 0; i < count; ++i) {
            const std::string ssid(reinterpret_cast<const char *>(records[i].ssid));
            if (ssid.empty() || !seen.insert(ssid).second) continue;
            cJSON *item = cJSON_CreateObject();
            cJSON_AddStringToObject(item, "ssid", ssid.c_str());
            cJSON_AddNumberToObject(item, "rssi", records[i].rssi);
            cJSON_AddBoolToObject(item, "open", records[i].authmode == WIFI_AUTH_OPEN);
            cJSON_AddItemToArray(list, item);
        }
    } else {
        esp_wifi_clear_ap_list();
    }
    free(records);
    return sendJson(req, list);
}

static std::string stringField(const cJSON *root, const char *name)
{
    const cJSON *item = cJSON_GetObjectItemCaseSensitive(root, name);
    return cJSON_IsString(item) && item->valuestring ? item->valuestring : "";
}

static esp_err_t wifiPostHandler(httpd_req_t *req)
{
    char body[1024];
    if (req->content_len == 0 || req->content_len >= sizeof(body)) return badRequest(req, "Nothing was sent. Try again.");
    size_t used = 0;
    while (used < req->content_len) {
        const int n = httpd_req_recv(req, body + used, req->content_len - used);
        if (n == HTTPD_SOCK_ERR_TIMEOUT) continue;
        if (n <= 0) return ESP_FAIL;
        used += n;
    }
    body[used] = 0;
    cJSON *root = cJSON_Parse(body);
    if (!root) return badRequest(req, "That could not be read. Try again.");
    const std::string ssid = stringField(root, "ssid"), password = stringField(root, "password");
    const std::string pin = stringField(root, "pin"), room = stringField(root, "room");
    const std::string tz = stringField(root, "tz"), tzName = stringField(root, "tzName");
    cJSON_Delete(root);

    if (ssid.empty() || ssid.size() > 32) return badRequest(req, "Choose a Wi-Fi network.");
    if (!password.empty() && (password.size() < 8 || password.size() > 64))
        return badRequest(req, "A Wi-Fi password has at least 8 characters.");
    if (room.size() > 32) return badRequest(req, "Use a shorter place name.");
    if (s_newPinAllowed) {
        if (pin.empty() ? !home::hasPin() : !setup::validPin(pin))
            return badRequest(req, "Choose a household PIN of 4 to 8 digits.");
        if (!pin.empty() && !home::setPin(pin)) return badRequest(req, "The PIN could not be saved. Try again.");
    }
    if (!room.empty()) device::setRoom(room);
    if (!tz.empty()) device::setTimezone(tz, tzName);

    Message m = {};
    m.type = Message::TryNew;
    memcpy(m.ssid, ssid.data(), ssid.size());
    memcpy(m.password, password.data(), password.size());
    if (!post(m)) return badRequest(req, "The device is busy. Try again.");
    // The page asks for progress straight away, and must not see the last attempt's result.
    {
        std::lock_guard<std::mutex> lock(s_snapshotMutex);
        s_snapshot.state = setup::WifiMachine::State::Connecting;
        s_snapshot.error.clear();
    }
    cJSON *ok = cJSON_CreateObject();
    cJSON_AddStringToObject(ok, "status", "ok");
    return sendJson(req, ok);
}

static esp_err_t statusGetHandler(httpd_req_t *req)
{
    const Snapshot s = snapshot();
    cJSON *root = cJSON_CreateObject();
    switch (s.state) {
        case setup::WifiMachine::State::Connected:
            cJSON_AddStringToObject(root, "state", "connected");
            cJSON_AddStringToObject(root, "staIpStr", s.ip.c_str());
            cJSON_AddStringToObject(root, "mdnsHostStr", device::hostname().c_str());
            cJSON_AddStringToObject(root, "ssid", s.ssid.c_str());
            break;
        case setup::WifiMachine::State::Error:
            cJSON_AddStringToObject(root, "state", "error");
            cJSON_AddStringToObject(root, "wifiErrorReason", s.error.c_str());
            break;
        case setup::WifiMachine::State::Connecting:
            cJSON_AddStringToObject(root, "state", "connecting");
            break;
        case setup::WifiMachine::State::Idle:
            cJSON_AddStringToObject(root, "state", "idle");
            break;
    }
    return sendJson(req, root);
}

static httpd_handle_t startWebserver()
{
    httpd_config_t config = HTTPD_DEFAULT_CONFIG();
    config.uri_match_fn = httpd_uri_match_wildcard;
    config.stack_size = 12288;
    config.lru_purge_enable = true;  // phones open several probe connections

    httpd_handle_t server = nullptr;
    if (httpd_start(&server, &config) != ESP_OK) {
        ESP_LOGE(TAG, "Setup web server did not start");
        return nullptr;
    }
    static const httpd_uri_t uris[] = {
        { "/styles.css", HTTP_GET, stylesCssGetHandler, nullptr },
        { "/info", HTTP_GET, infoGetHandler, nullptr },
        { "/scan", HTTP_GET, scanGetHandler, nullptr },
        { "/status", HTTP_GET, statusGetHandler, nullptr },
        { "/matter_info", HTTP_GET, matterInfoHandler, nullptr },
        { "/wifi", HTTP_POST, wifiPostHandler, nullptr },
        { "/*", HTTP_GET, setupPageHandler, nullptr },
        { "/*", HTTP_POST, setupPageHandler, nullptr },
    };
    for (const auto &uri : uris) httpd_register_uri_handler(server, &uri);
    return server;
}

static void stopWebserver()
{
    if (!g_http_server) return;
    httpd_stop(g_http_server);
    g_http_server = nullptr;
}

// -------------------- Public API --------------------

void wifiProvisioningCloseAp(void)
{
    post(Message::CloseSetup);
}

const char* wifiProvisioningGetHostname(void)
{
    return device::hostname().c_str();
}

std::string wifiProvisioningGetSsid(void)
{
    return snapshot().ssid;
}

bool wifiProvisioningIsSetupOpen(void)
{
    return s_setupOpen;
}

esp_err_t wifiProvisioningStart(const wifiProvisioningConfig *config)
{
    if (!config) return ESP_ERR_INVALID_ARG;
    provConfig = *config;

    esp_err_t ret = nvs_flash_init();
    if (ret == ESP_ERR_NVS_NO_FREE_PAGES || ret == ESP_ERR_NVS_NEW_VERSION_FOUND) {
        ESP_ERROR_CHECK(nvs_flash_erase());
        ret = nvs_flash_init();
    }
    ESP_ERROR_CHECK(ret);
    device::begin();
    home::begin();
    if (log_store_cleanup_if_low()) {
        ESP_LOGW(TAG, "NVS low; cleared syslog to free space");
    }

    ESP_ERROR_CHECK(esp_netif_init());
    esp_err_t loop_ret = esp_event_loop_create_default();
    if (loop_ret != ESP_ERR_INVALID_STATE) ESP_ERROR_CHECK(loop_ret);

    if (!esp_netif_get_handle_from_ifkey("WIFI_STA_DEF")) esp_netif_create_default_wifi_sta();

    wifi_init_config_t cfg = WIFI_INIT_CONFIG_DEFAULT();
    ESP_ERROR_CHECK(esp_wifi_init(&cfg));

    // The Wi-Fi library's own saved network: what older firmware used, and still reads after a rollback.
    wifi_config_t library = {};
    esp_wifi_get_config(WIFI_IF_STA, &library);
    const setup::Credentials old = {
        std::string(reinterpret_cast<char *>(library.sta.ssid), strnlen(reinterpret_cast<char *>(library.sta.ssid), sizeof(library.sta.ssid))),
        std::string(reinterpret_cast<char *>(library.sta.password), strnlen(reinterpret_cast<char *>(library.sta.password), sizeof(library.sta.password))),
    };
    device::beginName(old.valid());

    setup::Credentials saved = device::savedWifi();
    const bool alreadySaved = saved.valid();
    ESP_ERROR_CHECK(esp_wifi_set_mode(WIFI_MODE_STA));
    if (!alreadySaved) {
        saved = old;
    } else if (!(saved == old)) {
        library = {};
        memcpy(library.sta.ssid, saved.ssid.data(), saved.ssid.size());
        memcpy(library.sta.password, saved.password.data(), saved.password.size());
        esp_wifi_set_config(WIFI_IF_STA, &library);  // proved on an earlier start
    }
    // From here on, passwords being tried stay in memory only.
    ESP_ERROR_CHECK(esp_wifi_set_storage(WIFI_STORAGE_RAM));

#if CONFIG_APP_ENABLE_MATTER
    ESP_LOGI(TAG, "Skipping esp_mdns init (Matter mDNS handles discovery)");
#else
    esp_err_t mdns_ret = mdns_init();
    if (mdns_ret != ESP_OK && mdns_ret != ESP_ERR_INVALID_STATE) {
        ESP_LOGW(TAG, "mDNS init failed: %s", esp_err_to_name(mdns_ret));
    }
    mdns_hostname_set(device::hostname().c_str());
    mdns_instance_name_set("HomeYantric Device");
#endif

    s_queue = xQueueCreate(12, sizeof(Message));
    if (!s_queue) return ESP_ERR_NO_MEM;
    ESP_ERROR_CHECK(esp_event_handler_instance_register(WIFI_EVENT, ESP_EVENT_ANY_ID, &wifiEventHandler, NULL, NULL));
    ESP_ERROR_CHECK(esp_event_handler_instance_register(IP_EVENT, IP_EVENT_STA_GOT_IP, &wifiEventHandler, NULL, NULL));
    ESP_ERROR_CHECK(esp_wifi_start());
    device::beginSetupWords();

    // Straight to the USB cable. ESP_LOG would also store it where the web page can read it.
    printf("\nHomeYantric setup network: %s  password: %s\nAddress after setup: http://%s.local\n\n",
           device::setupSsid().c_str(), device::setupPassword().c_str(), device::hostname().c_str());
    fflush(stdout);

    const device::SetupRequest request = device::takeSetupRequest();
    // Someone holding the button is at the device, so they may replace a forgotten PIN.
    s_newPinAllowed = request == device::SetupRequest::Button || !home::hasPin();
    auto *info = new StartInfo{saved, alreadySaved, request != device::SetupRequest::None};
    if (xTaskCreate(setupTask, "wifi_setup", 8192, info, 5, nullptr) != pdPASS) {
        delete info;
        return ESP_ERR_NO_MEM;
    }
    return ESP_OK;
}
