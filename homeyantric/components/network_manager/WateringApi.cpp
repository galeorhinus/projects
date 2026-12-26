#include "sdkconfig.h"
#ifdef CONFIG_APP_ROLE_WATERING
#include "WateringApi.h"

#include <cmath>

#include "Hardware.h"
#include "HomeApi.h"
#include "esp_efuse.h"
#include "esp_efuse_table.h"
#include "esp_flash.h"
#include "esp_log.h"
#include "mdns.h"

using namespace watering;

static cJSON *partList(uint8_t parts) {
    cJSON *list = cJSON_CreateArray();
    for (const PartName &p : kParts)
        if (parts & p.part) cJSON_AddItemToArray(list, cJSON_CreateString(p.id));
    return list;
}

// The ESP32 board is read from the chip, so nobody has to type it in.
static cJSON *chipJson() {
    uint32_t flash = 0;
    esp_flash_get_physical_size(nullptr, &flash);
    cJSON *o = cJSON_CreateObject();
    cJSON_AddStringToObject(o, "model", CONFIG_IDF_TARGET);
    cJSON_AddNumberToObject(o, "flash_mb", flash / (1024 * 1024));
#if CONFIG_IDF_TARGET_ESP32S3
    // Memory inside the chip package, as marked at the factory. 0 also covers memory it cannot see.
    uint8_t psram = 0;
    esp_efuse_read_field_blob(ESP_EFUSE_PSRAM_CAP, &psram, 2);
    cJSON_AddNumberToObject(o, "psram_mb", psram == 1 ? 8 : psram == 2 ? 2 : 0);
#endif
    return o;
}

static esp_err_t sendHardware(httpd_req_t *req) {
    cJSON *root = cJSON_CreateObject();
    cJSON_AddStringToObject(root, "status", hardwareStatus());
    Profile p;
    if (hardware(&p)) {
        cJSON *o = cJSON_AddObjectToObject(root, "profile");
        cJSON_AddStringToObject(o, "board", p.board.c_str());
        cJSON_AddStringToObject(o, "valve", valveId(p.valve));
        cJSON_AddNumberToObject(o, "outlets", p.outlets);
        cJSON_AddItemToObject(o, "parts", partList(p.parts));
        cJSON_AddNumberToObject(o, "soil", p.soil);
    }
    cJSON *boards = cJSON_AddArrayToObject(root, "boards");
    for (const Board &board : kBoards) {
        cJSON *o = cJSON_CreateObject();
        cJSON_AddStringToObject(o, "id", board.id);
        cJSON_AddStringToObject(o, "name", board.name);
        cJSON_AddItemToObject(o, "parts", partList(board.parts));
        cJSON_AddNumberToObject(o, "soil", board.soil);
        cJSON_AddItemToArray(boards, o);
    }
    cJSON_AddNumberToObject(root, "max_outlets", kMaxOutlets);
    cJSON_AddItemToObject(root, "chip", chipJson());
    return homeapi::sendJson(req, root);
}

static bool number(const cJSON *root, const char *name, int *out) {
    const cJSON *item = cJSON_GetObjectItemCaseSensitive(root, name);
    if (!cJSON_IsNumber(item) || item->valuedouble < 0 || item->valuedouble > 99 ||
        std::floor(item->valuedouble) != item->valuedouble)
        return false;
    *out = static_cast<int>(item->valuedouble);
    return true;
}

static std::string text(const cJSON *item) {
    return cJSON_IsString(item) && item->valuestring ? item->valuestring : "";
}

// Every field is required, so a page that knows less than this firmware cannot save half a profile.
// Returns the field that is wrong, or null.
static const char *readProfile(const cJSON *root, Profile *p) {
    p->board = text(cJSON_GetObjectItemCaseSensitive(root, "board"));
    if (!parseValve(text(cJSON_GetObjectItemCaseSensitive(root, "valve")), &p->valve)) return "valve";
    if (!number(root, "outlets", &p->outlets)) return "outlets";
    if (!number(root, "soil", &p->soil)) return "soil";
    const cJSON *parts = cJSON_GetObjectItemCaseSensitive(root, "parts");
    if (!cJSON_IsArray(parts)) return "parts";
    const cJSON *part;
    cJSON_ArrayForEach(part, parts)
        if (!parsePart(text(part), &p->parts)) return "parts";
    return profileProblem(*p);
}

static esp_err_t hardwareHandler(httpd_req_t *req) {
    homeapi::addCors(req);
    if (req->method == HTTP_POST) {
        if (!homeapi::allowed(req)) return ESP_OK;  // wrong pins can start a pump, so this needs the PIN
        cJSON *root = homeapi::readJson(req, 512);
        if (!root) return ESP_OK;
        Profile profile;
        const char *problem = readProfile(root, &profile);
        cJSON_Delete(root);
        if (problem) return homeapi::sendError(req, "400 Bad Request", problem);
        if (!saveHardware(profile)) return homeapi::sendError(req, "500 Internal Server Error", "save");
        const esp_err_t err = mdns_service_txt_item_set("_homeyantric", "_tcp", "outlets",
                                                        std::to_string(profile.outlets).c_str());
        if (err != ESP_OK) ESP_LOGW("WateringApi", "Outlets not announced: %s", esp_err_to_name(err));
    }
    return sendHardware(req);
}

void registerWateringHardware(httpd_handle_t server) {
    static const httpd_uri_t uris[] = {
        {"/rpc/Watering.Hardware", HTTP_GET, hardwareHandler, nullptr},
        {"/rpc/Watering.Hardware", HTTP_POST, hardwareHandler, nullptr},
    };
    for (const httpd_uri_t &uri : uris) homeapi::registerGuarded(server, &uri);
}
#endif
