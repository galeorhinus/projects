#include "DeviceSettings.h"

#include <cstdlib>
#include <cstring>
#include <ctime>
#include <vector>

#include "esp_log.h"
#include "esp_mac.h"
#include "esp_random.h"
#include "esp_wifi.h"
#include "nvs.h"

namespace device {

static const char *TAG = "DeviceSettings";
static const char *kNamespace = "hy_setup";
static const char *kLabels = "labels";  // shared with NetworkManager's /rpc/System.Labels

static std::string s_host, s_ssid, s_words;

static std::string readString(const char *ns, const char *key) {
    nvs_handle_t h;
    if (nvs_open(ns, NVS_READONLY, &h) != ESP_OK) return {};
    size_t len = 0;
    std::string value;
    if (nvs_get_str(h, key, nullptr, &len) == ESP_OK && len > 1) {
        value.resize(len);
        if (nvs_get_str(h, key, value.data(), &len) == ESP_OK) value.resize(len - 1);
        else value.clear();
    }
    nvs_close(h);
    return value;
}

static bool writeString(const char *ns, const char *key, const std::string &value) {
    nvs_handle_t h;
    if (nvs_open(ns, NVS_READWRITE, &h) != ESP_OK) return false;
    esp_err_t err = nvs_set_str(h, key, value.c_str());
    if (err == ESP_OK) err = nvs_commit(h);
    nvs_close(h);
    if (err != ESP_OK) ESP_LOGE(TAG, "Saving %s failed: %s", key, esp_err_to_name(err));
    return err == ESP_OK;
}

static void applyTimezone(const std::string &tz) {
    if (!setup::validTimezone(tz)) return;
    setenv("TZ", tz.c_str(), 1);
    tzset();
}

void begin() {
    applyTimezone(timezone());
}

void beginName(bool hadWifiBefore) {
    uint8_t mac[6] = {};
    esp_read_mac(mac, ESP_MAC_WIFI_STA);
    std::string word = setup::proquint(static_cast<uint16_t>(mac[4] << 8 | mac[5]));

    s_host = readString(kNamespace, "host");
    if (s_host.empty()) {
        s_host = "homeyantric-" + (hadWifiBefore ? std::string{char('0' + mac[5] % 100 / 10), char('0' + mac[5] % 10)}
                                                 : word);
        writeString(kNamespace, "host", s_host);
    }
    word[0] -= 'a' - 'A';
    s_ssid = "HomeYantric-" + word;
}

void beginSetupWords() {
    s_words = readString(kNamespace, "words");
    if (!setup::validSetupWords(s_words)) {
        s_words = setup::setupWords(esp_random(), esp_random());
        writeString(kNamespace, "words", s_words);
    }
}

const std::string &hostname() { return s_host; }
const std::string &setupSsid() { return s_ssid; }
const std::string &setupPassword() { return s_words; }

// ---- Time zone, room, Wi-Fi ----

bool setTimezone(const std::string &tz, const std::string &name) {
    if (!setup::validTimezone(tz) || name.size() > 40) return false;
    if (!writeString(kNamespace, "tz", tz) || !writeString(kNamespace, "tzname", name)) return false;
    applyTimezone(tz);
    return true;
}

std::string timezone() { return readString(kNamespace, "tz"); }
std::string timezoneName() { return readString(kNamespace, "tzname"); }

bool setRoom(const std::string &value) { return value.size() <= 32 && writeString(kLabels, "room", value); }
std::string room() { return readString(kLabels, "room"); }

setup::Credentials savedWifi() {
    return {readString(kNamespace, "ssid"), readString(kNamespace, "pass")};
}

bool saveWifi(const setup::Credentials &c) {
    nvs_handle_t h;
    if (nvs_open(kNamespace, NVS_READWRITE, &h) != ESP_OK) return false;
    // The name goes last and is removed first, so a power cut never leaves a mixed pair.
    esp_err_t err = nvs_erase_key(h, "ssid");
    if (err == ESP_ERR_NVS_NOT_FOUND) err = ESP_OK;
    if (err == ESP_OK) err = nvs_set_str(h, "pass", c.password.c_str());
    if (err == ESP_OK) err = nvs_set_str(h, "ssid", c.ssid.c_str());
    if (err == ESP_OK) err = nvs_commit(h);
    nvs_close(h);
    if (err != ESP_OK) ESP_LOGE(TAG, "Saving Wi-Fi failed: %s", esp_err_to_name(err));
    return err == ESP_OK;
}

// ---- Opening setup on purpose, and erasing ----

void requestSetup(SetupRequest from) {
    nvs_handle_t h;
    if (nvs_open(kNamespace, NVS_READWRITE, &h) != ESP_OK) return;
    nvs_set_u8(h, "open", static_cast<uint8_t>(from));
    nvs_commit(h);
    nvs_close(h);
}

SetupRequest takeSetupRequest() {
    nvs_handle_t h;
    if (nvs_open(kNamespace, NVS_READWRITE, &h) != ESP_OK) return SetupRequest::None;
    uint8_t value = 0;
    if (nvs_get_u8(h, "open", &value) == ESP_OK) {
        nvs_erase_key(h, "open");
        nvs_commit(h);
    }
    nvs_close(h);
    return value == 1 ? SetupRequest::App : value == 2 ? SetupRequest::Button : SetupRequest::None;
}

static bool keepOnErase(const char *ns, const char *key) {
    static const char *const keep[][2] = {
        {"hy_setup", "host"}, {"hy_setup", "words"},
        {"storage", "headPos"}, {"storage", "footPos"},
        {"storage", "head_max_ms"}, {"storage", "foot_max_ms"},
        {"hy_water", "hw"},
    };
    for (const auto &k : keep)
        if (strcmp(ns, k[0]) == 0 && strcmp(key, k[1]) == 0) return true;
    return strcmp(ns, "phy") == 0 || strcmp(ns, "nvs.net80211") == 0;  // radio calibration; Wi-Fi's own store
}

bool eraseSettings() {
    std::vector<nvs_entry_info_t> doomed;
    nvs_iterator_t it = nullptr;
    esp_err_t err = nvs_entry_find(NVS_DEFAULT_PART_NAME, nullptr, NVS_TYPE_ANY, &it);
    while (err == ESP_OK) {
        nvs_entry_info_t info;
        nvs_entry_info(it, &info);
        if (!keepOnErase(info.namespace_name, info.key)) doomed.push_back(info);
        err = nvs_entry_next(&it);
    }
    nvs_release_iterator(it);

    bool ok = true;
    for (const auto &info : doomed) {
        nvs_handle_t h;
        if (nvs_open(info.namespace_name, NVS_READWRITE, &h) != ESP_OK) {
            ok = false;
            continue;
        }
        const esp_err_t e = nvs_erase_key(h, info.key);
        if (e != ESP_OK && e != ESP_ERR_NVS_NOT_FOUND) ok = false;
        nvs_commit(h);
        nvs_close(h);
    }
    esp_wifi_set_storage(WIFI_STORAGE_FLASH);  // so restore clears the saved copy, not only memory
    if (esp_wifi_restore() != ESP_OK) ok = false;
    ESP_LOGW(TAG, "Erased %u settings", static_cast<unsigned>(doomed.size()));
    return ok;
}

}  // namespace device
