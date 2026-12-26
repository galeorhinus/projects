#include "Hardware.h"

#include <mutex>

#include "Pump.h"
#include "esp_log.h"
#include "nvs.h"

namespace watering {

static const char *TAG = "WateringHardware";
static const char *kNamespace = "hy_water";  // also in DeviceSettings.cpp, which keeps it on erase
static const char *kKey = "hw";

static std::mutex s_lock;  // read by mDNS and the web server
static Profile s_profile;
static const char *s_status = "unset";

void loadHardware() {
    nvs_handle_t h;
    char text[160];
    size_t len = sizeof(text);
    esp_err_t err = nvs_open(kNamespace, NVS_READONLY, &h);
    if (err == ESP_OK) {
        err = nvs_get_str(h, kKey, text, &len);
        nvs_close(h);
    }
    std::lock_guard<std::mutex> hold(s_lock);
    if (err == ESP_ERR_NVS_NOT_FOUND) s_status = "unset";
    else s_status = err == ESP_OK && parseProfile(text, &s_profile) ? "ok" : "unknown";
    if (s_status[0] == 'o') ESP_LOGI(TAG, "%s", text);
    else ESP_LOGW(TAG, "Hardware profile %s: pump and valve stay off", s_status);
}

const char *hardwareStatus() {
    std::lock_guard<std::mutex> hold(s_lock);
    return s_status;
}

bool hardware(Profile *profile, Pins *pins) {
    std::lock_guard<std::mutex> hold(s_lock);
    if (s_status[0] != 'o') return false;
    if (profile) *profile = s_profile;
    if (pins) *pins = findBoard(s_profile.board)->pins;
    return true;
}

bool saveHardware(const Profile &profile) {
    if (profileProblem(profile)) return false;
    command(false);
    const std::string text = formatProfile(profile);
    nvs_handle_t h;
    esp_err_t err = nvs_open(kNamespace, NVS_READWRITE, &h);
    if (err == ESP_OK) {
        err = nvs_set_str(h, kKey, text.c_str());
        if (err == ESP_OK) err = nvs_commit(h);
        nvs_close(h);
    }
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "Saving failed: %s", esp_err_to_name(err));
        return false;
    }
    std::lock_guard<std::mutex> hold(s_lock);
    s_profile = profile;
    s_status = "ok";
    ESP_LOGI(TAG, "Saved %s", text.c_str());
    return true;
}

}  // namespace watering
