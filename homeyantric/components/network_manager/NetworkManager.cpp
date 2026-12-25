#include "NetworkManager.h"
#ifdef CONFIG_APP_ROLE_WATERING
#include "Pump.h"
#endif
#include "BoardConfig.h"
#include "HomeApi.h"
#include "LightConfig.h"
#include "esp_log.h"
#include "esp_ota_ops.h"
#include "cJSON.h"
#include "esp_sntp.h" 
#include "esp_timer.h"
#include "esp_netif.h"
#include "mdns.h"
#include "esp_wifi.h"
#include "esp_system.h"
#include "esp_spiffs.h"
#include <inttypes.h>
#include <vector>
#include <cmath>
#include "nvs.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#if APP_ROLE_BED
#include "BedDriver.h"
#include "BedPresets.h"
#endif
#include "build_info.h"
#include "driver/gpio.h"
#include "driver/ledc.h"
#include "LightControl.h"
#include <sys/stat.h>
#include <sys/socket.h>
#include <netinet/in.h>
#include <arpa/inet.h>
#include <time.h>
#include <sys/time.h>
#include <string>
#include <cstring>
#include <algorithm> // Needed for std::transform
#include <sstream>
#include <cstdio>

extern void status_led_override(uint8_t r, uint8_t g, uint8_t b, uint32_t duration_ms);
extern "C" bool addressable_led_fill_strip(uint8_t r, uint8_t g, uint8_t b, uint16_t count);
extern "C" bool addressable_led_fill_palette(const uint8_t *colors, size_t color_count, uint16_t count);
extern "C" bool addressable_led_fill_gradient(const uint8_t *colors, size_t color_count, uint16_t count);
extern "C" bool addressable_led_chase(uint8_t r, uint8_t g, uint8_t b, uint16_t count, uint16_t steps, uint16_t delay_ms);
extern "C" bool addressable_led_chase_dir(uint8_t r, uint8_t g, uint8_t b, uint16_t count, uint16_t steps, uint16_t delay_ms, bool reverse);
extern "C" bool addressable_led_wipe(uint8_t r, uint8_t g, uint8_t b, uint16_t count, uint16_t delay_ms);
extern "C" bool addressable_led_wipe_dir(uint8_t r, uint8_t g, uint8_t b, uint16_t count, uint16_t delay_ms, bool reverse);
extern "C" bool addressable_led_pulse(uint8_t r, uint8_t g, uint8_t b, uint16_t count, uint16_t steps, uint16_t delay_ms);
extern "C" bool addressable_led_rainbow(uint16_t count, uint16_t steps, uint16_t delay_ms, uint8_t brightness);
extern "C" bool addressable_led_rainbow_dir(uint16_t count, uint16_t steps, uint16_t delay_ms, uint8_t brightness, bool reverse);
extern "C" void addressable_led_set_order(bool grb);
extern "C" void addressable_led_set_abort(bool abort);
extern "C" void addressable_led_set_effect_active(bool active);
extern "C" uint32_t addressable_led_bump_epoch();
extern "C" uint32_t addressable_led_get_epoch();

static const char *TAG = "NET_MGR";
#if APP_ROLE_BED
extern BedDriver* bedDriver;
#endif

struct LightWiringPreset {
    const char *type;
    const char *label;
    const char *terminals;
    uint8_t channels;
    const char *ui_mode;
};
struct LightRgbPreset {
    uint8_t r;
    uint8_t g;
    uint8_t b;
    uint8_t brightness;
};

// Shared Globals
extern std::string activeCommandLog; 
static time_t boot_epoch = 0;
static NetworkManager* s_instance = nullptr;
static bool s_light_initialized = false;
static bool s_light_state = false;
static LightControl s_light;
static uint8_t s_light_brightness = 0;
static const LightWiringPreset *s_light_wiring_preset = nullptr;
static bool s_light_wiring_configured = false;
static bool s_light_rgb_initialized = false;
static bool s_peer_log_enabled = false;
static uint8_t s_light_rgb[3] = {0, 0, 0};
static uint16_t s_light_digital_count = 90;
static bool s_http_server_started = false;
static uint32_t s_http_server_start_attempts = 0;
enum class DigitalEffectType {
    None = 0,
    Chase,
    Wipe,
    Pulse,
    Rainbow,
    Palette,
    Scroll,
    Morph,
    Sweep
};
enum class DigitalEffectDirection {
    Forward = 0,
    Reverse,
    PingPong
};
struct DigitalEffectConfig {
    DigitalEffectType type = DigitalEffectType::None;
    DigitalEffectDirection direction = DigitalEffectDirection::PingPong;
    bool loop = true;
    uint16_t count = 0;
    uint16_t steps = 0;
    uint16_t delay_ms = 0;
    uint8_t brightness = 0;
    uint8_t r = 0;
    uint8_t g = 0;
    uint8_t b = 0;
};

struct SweepState {
    std::vector<uint8_t> colors;
    std::vector<uint8_t> master_colors;
    std::vector<uint8_t> frame_colors; // <--- NEW: Permanent scratch buffer
    std::vector<uint8_t> last_base;
    DigitalEffectConfig last_cfg;
    float current_rotation_angle = 0.0f;
    bool initialized = false;
};

enum class DigitalOutputMode {
    Solid = 0,
    Gradient,
    Pattern,
    Scroll,
    Morph,
    Sweep,
    Effect
};
static TaskHandle_t s_digital_effect_task = nullptr;
static volatile bool s_digital_effect_stop = false;
static DigitalEffectConfig s_digital_effect_cfg;
static DigitalOutputMode s_digital_output_mode = DigitalOutputMode::Solid;
static std::string s_digital_effect_name;
static std::string s_digital_palette_name;
static std::vector<uint8_t> s_digital_palette_effect_colors;
static std::string s_digital_pattern_style = "stripes";
static portMUX_TYPE s_digital_effect_mux = portMUX_INITIALIZER_UNLOCKED;
static portMUX_TYPE s_light_persist_mux = portMUX_INITIALIZER_UNLOCKED;
static esp_timer_handle_t s_light_digital_persist_timer = nullptr;
static int64_t s_light_digital_persist_last_schedule_us = 0;
static uint32_t s_light_digital_state_saved_ms = 0;
static bool s_light_digital_restore = false;

struct PaletteItem {
    std::string name;
    std::vector<uint8_t> colors; // r,g,b triplets
};

struct LightDigitalStateSnapshot {
    char mode[8];
    char effect[16];
    char palette[32];
    char pattern_style[12];
    char effect_mode[8];
    char effect_dir[12];
    uint8_t r;
    uint8_t g;
    uint8_t b;
    uint16_t count;
};
static bool s_light_digital_state_cached = false;
static LightDigitalStateSnapshot s_light_digital_state_cache = {};

static const uint8_t kLightGammaTable[101] = {
    0, 0, 0, 0, 0, 0, 0, 0, 0, 1,
    1, 1, 1, 1, 1, 2, 2, 2, 2, 3,
    3, 3, 4, 4, 4, 5, 5, 6, 6, 7,
    7, 8, 8, 9, 9, 10, 11, 11, 12, 13,
    13, 14, 15, 16, 16, 17, 18, 19, 20, 21,
    22, 23, 24, 25, 26, 27, 28, 29, 30, 31,
    33, 34, 35, 36, 37, 39, 40, 41, 43, 44,
    46, 47, 49, 50, 52, 53, 55, 56, 58, 60,
    61, 63, 65, 66, 68, 70, 72, 74, 75, 77,
    79, 81, 83, 85, 87, 89, 91, 94, 96, 98,
    100
};

static uint8_t light_gamma_percent(uint8_t percent) {
    if (percent > 100) percent = 100;
    return kLightGammaTable[percent];
}

static std::string sanitize_palette_name(const char *name) {
    if (!name) return "";
    std::string out;
    for (const unsigned char *p = reinterpret_cast<const unsigned char *>(name); *p; ++p) {
        if (*p >= 0x20 && *p <= 0x7e) {
            out.push_back(static_cast<char>(*p));
        }
    }
    size_t start = out.find_first_not_of(' ');
    if (start == std::string::npos) return "";
    size_t end = out.find_last_not_of(' ');
    out = out.substr(start, end - start + 1);
    if (out.size() > 24) {
        out.resize(24);
    }
    std::string lowered = out;
    std::transform(lowered.begin(), lowered.end(), lowered.begin(), ::tolower);
    if (lowered == "aurora") return "Rainbow";
    return out;
}

static bool is_default_palette_name(const std::string &name) {
    static const char *kDefaultNames[] = {"Sunset", "Ocean", "Forest", "Ember", "Rainbow", "Dusk", "Fire", "Ice"};
    for (const char *candidate : kDefaultNames) {
        if (name == candidate) {
            return true;
        }
    }
    return false;
}
static const ledc_mode_t kLightRgbSpeedMode = LEDC_LOW_SPEED_MODE;
static const ledc_timer_t kLightRgbTimer = LEDC_TIMER_1;
static const ledc_timer_bit_t kLightRgbDutyResolution = LEDC_TIMER_13_BIT;
static const uint32_t kLightRgbFreqHz = 5000;
// Avoid status LED channels (0-2) used in main for light builds.
static const ledc_channel_t kLightRgbChannels[3] = {LEDC_CHANNEL_3, LEDC_CHANNEL_4, LEDC_CHANNEL_5};
static const int kLightRgbPins[3] = {LIGHT_RGB_GPIO_R, LIGHT_RGB_GPIO_G, LIGHT_RGB_GPIO_B};

// Embedded (gzipped) web assets
extern const unsigned char _binary_index_html_gz_start[] asm("_binary_index_html_gz_start");
extern const unsigned char _binary_index_html_gz_end[] asm("_binary_index_html_gz_end");
extern const unsigned char _binary_app_js_gz_start[] asm("_binary_app_js_gz_start");
extern const unsigned char _binary_app_js_gz_end[] asm("_binary_app_js_gz_end");
extern const unsigned char _binary_bed_visualizer_js_gz_start[] asm("_binary_bed_visualizer_js_gz_start");
extern const unsigned char _binary_bed_visualizer_js_gz_end[] asm("_binary_bed_visualizer_js_gz_end");
extern const unsigned char _binary_bed_looks_js_gz_start[] asm("_binary_bed_looks_js_gz_start");
extern const unsigned char _binary_bed_looks_js_gz_end[] asm("_binary_bed_looks_js_gz_end");
extern const unsigned char _binary_style_css_gz_start[] asm("_binary_style_css_gz_start");
extern const unsigned char _binary_style_css_gz_end[] asm("_binary_style_css_gz_end");
extern const unsigned char _binary_sw_js_gz_start[] asm("_binary_sw_js_gz_start");
extern const unsigned char _binary_sw_js_gz_end[] asm("_binary_sw_js_gz_end");
extern const unsigned char _binary_branding_json_gz_start[] asm("_binary_branding_json_gz_start");
extern const unsigned char _binary_branding_json_gz_end[] asm("_binary_branding_json_gz_end");
extern const unsigned char _binary_favicon_png_gz_start[] asm("_binary_favicon_png_gz_start");
extern const unsigned char _binary_favicon_png_gz_end[] asm("_binary_favicon_png_gz_end");

// Forward declarations for HTTP handlers
static esp_err_t log_handler(httpd_req_t *req);
static esp_err_t log_settings_handler(httpd_req_t *req);
static esp_err_t log_get_handler(httpd_req_t *req);
static esp_err_t log_cleanup_handler(httpd_req_t *req);
static esp_err_t log_stats_handler(httpd_req_t *req);
static esp_err_t file_server_handler(httpd_req_t *req);
static esp_err_t rpc_command_handler(httpd_req_t *req);
static esp_err_t rpc_status_handler(httpd_req_t *req);
static esp_err_t rpc_events_handler(httpd_req_t *req);
static esp_err_t light_command_handler(httpd_req_t *req);
static esp_err_t light_status_handler(httpd_req_t *req);
static esp_err_t light_migrate_handler(httpd_req_t *req);
static esp_err_t role_disabled_handler(httpd_req_t *req);
static esp_err_t legacy_status_handler(httpd_req_t *req);
static esp_err_t close_ap_handler(httpd_req_t *req);
static esp_err_t ota_upload_handler(httpd_req_t *req);
static esp_err_t peer_discover_handler(httpd_req_t *req);
static esp_err_t peer_lookup_handler(httpd_req_t *req);
static esp_err_t device_info_handler(httpd_req_t *req);
static esp_err_t system_role_handler(httpd_req_t *req);
static esp_err_t system_labels_handler(httpd_req_t *req);
static esp_err_t light_brightness_handler(httpd_req_t *req);
static esp_err_t light_wiring_handler(httpd_req_t *req);
static esp_err_t light_rgb_test_handler(httpd_req_t *req);
static esp_err_t light_rgb_handler(httpd_req_t *req);
static esp_err_t light_preset_handler(httpd_req_t *req);
static esp_err_t light_digital_test_handler(httpd_req_t *req);
static esp_err_t light_digital_chase_handler(httpd_req_t *req);
static esp_err_t light_digital_wipe_handler(httpd_req_t *req);
static esp_err_t light_digital_pulse_handler(httpd_req_t *req);
static esp_err_t light_digital_rainbow_handler(httpd_req_t *req);
static esp_err_t light_digital_palette_handler(httpd_req_t *req);
static esp_err_t light_digital_palette_effect_handler(httpd_req_t *req);
static esp_err_t light_digital_gradient_handler(httpd_req_t *req);
static esp_err_t light_digital_scroll_handler(httpd_req_t *req);
static esp_err_t light_digital_morph_handler(httpd_req_t *req);
static esp_err_t light_digital_sweep_handler(httpd_req_t *req);
static esp_err_t light_digital_stop_handler(httpd_req_t *req);
static esp_err_t light_digital_preset_handler(httpd_req_t *req);
static esp_err_t options_cors_handler(httpd_req_t *req);
static esp_err_t light_rgb_init();
static void light_rgb_set_channel(int channel, uint8_t percent);
static void light_rgb_apply_outputs();
static void light_rgb_set_base(int channel, uint8_t percent);
static std::string normalize_pattern_style(const char *style);
static std::vector<uint8_t> build_pattern_palette(const std::vector<uint8_t> &colors,
                                                  const std::string &pattern_style,
                                                  uint16_t count);
static std::string sanitize_log_text(const char *text);
static bool stop_digital_effect_task();
static const int kLightPresetCount = 6;
static const LightRgbPreset kLightRgbDefaultPresets[kLightPresetCount] = {
    { 100, 70, 40, 70 },  // Warm White
    { 60, 80, 100, 80 },  // Cool White
    { 100, 0, 0, 30 },    // Night Red
    { 100, 0, 100, 80 },  // Party RGB
    { 0, 100, 0, 40 },    // Green
    { 0, 0, 100, 40 }     // Blue
};
static const LightWiringPreset *light_find_wiring_preset(const char *type);
static std::string normalize_effect_mode(const char *mode);
static DigitalEffectDirection parse_effect_direction(const char *direction);
static const char *digital_direction_str(DigitalEffectDirection direction);
static DigitalOutputMode parse_digital_output_mode(const char *mode);
static bool light_palette_list_from_nvs(std::vector<PaletteItem> &out, bool *sanitized_out);
static void light_palette_defaults(std::vector<PaletteItem> &out);
static uint8_t light_prepare_digital_effect();
static uint8_t light_scale_level(uint8_t value, uint8_t scale);
static uint8_t light_percent_to_u8(uint8_t percent);
static void update_digital_effect_cfg(const DigitalEffectConfig &cfg);
static bool start_digital_effect_task(const DigitalEffectConfig &cfg);
static bool run_digital_effect_once(const DigitalEffectConfig &cfg, bool reverse, SweepState* sweep_state = nullptr);
static void set_digital_palette_effect_colors(const std::vector<uint8_t> &colors);
static std::string light_wiring_type_from_nvs(bool *configured_out);
static void light_schedule_digital_state_persist();
static bool light_migrate_digital_effect_defaults(LightDigitalStateSnapshot *snap);
static bool light_restore_digital_state();
static bool light_is_digital_mode();
static const char *digital_output_mode_str(DigitalOutputMode mode);
struct DigitalPresetScene;
static bool light_apply_digital_scene(const DigitalPresetScene &scene, std::string *error_out);

extern "C" uint32_t log_get_dropped_queue();
extern "C" uint32_t log_get_dropped_full();
extern "C" size_t log_get_buffer_size();
extern "C" size_t log_get_max_size();
extern "C" size_t log_get_chunk_size();
extern "C" size_t log_get_chunks_per_day();
extern "C" bool log_store_clear_all();

static inline void add_cors(httpd_req_t *req) { homeapi::addCors(req); }

static const char *kLabelNamespace = "labels";
static const char *kLabelKeyDeviceName = "device_name";
static const char *kLabelKeyRoom = "room";
static const size_t kLabelMaxLen = 32;
static const char *kLightNamespace = "light";
static const char *kLightKeyBrightness = "brightness";
static const char *kLightKeyLastOn = "last_on";
static const char *kLightKeyState = "state";
static const char *kLightKeyPresetPrefix = "preset";
static const char *kLightKeyDigitalMode = "d_mode";
static const char *kLightKeyDigitalEffect = "d_eff";
static const char *kLightKeyDigitalPalette = "d_pal";
static const char *kLightKeyDigitalPattern = "d_pat";
static const char *kLightKeyDigitalEffectMode = "d_emode";
static const char *kLightKeyDigitalEffectDir = "d_dir";
static const char *kLightKeyDigitalEffectDefaultsV2 = "d_defv2";
static const char *kLightKeyDigitalR = "d_r";
static const char *kLightKeyDigitalG = "d_g";
static const char *kLightKeyDigitalB = "d_b";
static const char *kLightKeyDigitalCount = "d_cnt";
static const uint8_t kLightDefaultBrightness = 0;
static const char *kLightWiringNamespace = "light_wiring";
static const char *kLightWiringKeyType = "type";
static const char *kLightWiringKeyOrder = "order";
static const char *kLightWiringKeyCount = "count";
static const char *kLightPaletteNamespace = "light_palette";
static const char *kLightPaletteKeyList = "palettes";
static const char *kLightDigitalPresetNamespace = "light_dig";
static const char *kLightWiringDefaultType = "2wire-dim";

static std::string label_default_device_name(const std::string &host) {
    std::string fallback = CONFIG_APP_LABEL_DEVICE_NAME;
    if (fallback.empty()) {
        return host;
    }
    return fallback;
}

static std::string build_roles_string() {
    std::stringstream ss;
    bool first = true;
#if APP_ROLE_BED
    ss << (first ? "" : ",") << "bed";
    first = false;
#endif
#if APP_ROLE_LIGHT
    ss << (first ? "" : ",") << "light";
    first = false;
#endif
#if APP_ROLE_TRAY
    ss << (first ? "" : ",") << "tray";
    first = false;
#endif
#ifdef CONFIG_APP_ROLE_WATERING
    ss << "watering";
#endif
    std::string roles = ss.str();
    if (roles.empty()) roles = "none";
    return roles;
}

static std::string build_type_string() {
    std::string type = "multi";
#if APP_ROLE_BED && !APP_ROLE_LIGHT && !APP_ROLE_TRAY
    type = "bed";
#elif APP_ROLE_LIGHT && !APP_ROLE_BED && !APP_ROLE_TRAY
    type = "light";
#elif APP_ROLE_TRAY && !APP_ROLE_BED && !APP_ROLE_LIGHT
    type = "tray";
#elif defined(CONFIG_APP_ROLE_WATERING)
    type = "watering";
#endif
    return type;
}

static std::string label_from_nvs(const char *key, const std::string &fallback) {
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLabelNamespace, NVS_READONLY, &handle);
    if (err != ESP_OK) {
        return fallback;
    }
    size_t required_size = 0;
    err = nvs_get_str(handle, key, nullptr, &required_size);
    if (err != ESP_OK || required_size == 0 || required_size > (kLabelMaxLen + 1)) {
        nvs_close(handle);
        return fallback;
    }
    std::string value(required_size, '\0');
    err = nvs_get_str(handle, key, value.data(), &required_size);
    nvs_close(handle);
    if (err != ESP_OK) {
        return fallback;
    }
    if (!value.empty() && value.back() == '\0') {
        value.pop_back();
    }
    if (value.empty()) {
        return fallback;
    }
    return value;
}

static esp_err_t label_write_to_nvs(const char *key, const char *value) {
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLabelNamespace, NVS_READWRITE, &handle);
    if (err != ESP_OK) {
        return err;
    }
    if (!value || value[0] == '\0') {
        err = nvs_erase_key(handle, key);
        if (err == ESP_ERR_NVS_NOT_FOUND) {
            err = ESP_OK;
        }
    } else {
        err = nvs_set_str(handle, key, value);
    }
    if (err == ESP_OK) {
        err = nvs_commit(handle);
    }
    nvs_close(handle);
    return err;
}

static void load_labels(const std::string &host, std::string *device_name, std::string *room) {
    if (!device_name || !room) {
        return;
    }
    *device_name = label_from_nvs(kLabelKeyDeviceName, label_default_device_name(host));
    *room = label_from_nvs(kLabelKeyRoom, CONFIG_APP_LABEL_ROOM);
}

static uint8_t light_brightness_from_nvs(void) {
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLightNamespace, NVS_READONLY, &handle);
    if (err != ESP_OK) {
        return kLightDefaultBrightness;
    }
    uint8_t value = kLightDefaultBrightness;
    err = nvs_get_u8(handle, kLightKeyBrightness, &value);
    nvs_close(handle);
    if (err != ESP_OK) {
        return kLightDefaultBrightness;
    }
    if (value > 100) value = 100;
    return value;
}

static bool light_state_from_nvs(void) {
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLightNamespace, NVS_READONLY, &handle);
    if (err != ESP_OK) {
        return false;
    }
    uint8_t value = 0;
    err = nvs_get_u8(handle, kLightKeyState, &value);
    nvs_close(handle);
    if (err != ESP_OK) {
        return false;
    }
    return value != 0;
}

static bool light_last_on_from_nvs(uint8_t *out_value) {
    if (!out_value) return false;
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLightNamespace, NVS_READONLY, &handle);
    if (err != ESP_OK) {
        return false;
    }
    uint8_t value = 0;
    err = nvs_get_u8(handle, kLightKeyLastOn, &value);
    nvs_close(handle);
    if (err != ESP_OK) {
        return false;
    }
    if (value > 100) value = 100;
    if (value == 0) return false;
    *out_value = value;
    return true;
}

static void light_brightness_to_nvs(uint8_t value) {
    if (value > 100) value = 100;
    if (value == 0) {
        return;
    }
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLightNamespace, NVS_READWRITE, &handle);
    if (err != ESP_OK) {
        ESP_LOGW(TAG, "NVS open failed for light brightness: %s", esp_err_to_name(err));
        return;
    }
    err = nvs_set_u8(handle, kLightKeyBrightness, value);
    if (err == ESP_OK) {
        nvs_commit(handle);
    }
    nvs_close(handle);
}

static void light_last_on_to_nvs(uint8_t value) {
    if (value > 100) value = 100;
    if (value == 0) return;
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLightNamespace, NVS_READWRITE, &handle);
    if (err != ESP_OK) {
        ESP_LOGW(TAG, "NVS open failed for light last-on: %s", esp_err_to_name(err));
        return;
    }
    err = nvs_set_u8(handle, kLightKeyLastOn, value);
    if (err == ESP_OK) {
        nvs_commit(handle);
    }
    nvs_close(handle);
}

static void light_state_to_nvs(bool on) {
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLightNamespace, NVS_READWRITE, &handle);
    if (err != ESP_OK) {
        ESP_LOGW(TAG, "NVS open failed for light state: %s", esp_err_to_name(err));
        return;
    }
    uint8_t value = on ? 1 : 0;
    err = nvs_set_u8(handle, kLightKeyState, value);
    if (err == ESP_OK) {
        nvs_commit(handle);
    }
    nvs_close(handle);
}

static void nvs_set_str_or_erase(nvs_handle_t handle, const char *key, const char *value) {
    if (value && value[0] != '\0') {
        nvs_set_str(handle, key, value);
    } else {
        nvs_erase_key(handle, key);
    }
}

static void light_capture_digital_state_snapshot(LightDigitalStateSnapshot *out) {
    if (!out) return;
    memset(out, 0, sizeof(*out));
    const char *mode = digital_output_mode_str(s_digital_output_mode);
    strncpy(out->mode, mode ? mode : "", sizeof(out->mode) - 1);
    if (s_digital_output_mode == DigitalOutputMode::Effect) {
        strncpy(out->effect, s_digital_effect_name.c_str(), sizeof(out->effect) - 1);
    }
    if (s_digital_output_mode == DigitalOutputMode::Pattern ||
        s_digital_output_mode == DigitalOutputMode::Gradient ||
        s_digital_output_mode == DigitalOutputMode::Scroll ||
        s_digital_output_mode == DigitalOutputMode::Morph ||
        s_digital_output_mode == DigitalOutputMode::Sweep ||
        (s_digital_output_mode == DigitalOutputMode::Effect && s_digital_effect_name == "palette")) {
        strncpy(out->palette, s_digital_palette_name.c_str(), sizeof(out->palette) - 1);
    }
    if (s_digital_output_mode == DigitalOutputMode::Pattern) {
        strncpy(out->pattern_style, s_digital_pattern_style.c_str(), sizeof(out->pattern_style) - 1);
    }
    strncpy(out->effect_mode, s_digital_effect_cfg.loop ? "loop" : "once",
            sizeof(out->effect_mode) - 1);
    strncpy(out->effect_dir, digital_direction_str(s_digital_effect_cfg.direction),
            sizeof(out->effect_dir) - 1);
    out->r = s_light_rgb[0];
    out->g = s_light_rgb[1];
    out->b = s_light_rgb[2];
    out->count = s_light_digital_count;
}

static void light_digital_state_to_nvs(const LightDigitalStateSnapshot &snap) {
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLightNamespace, NVS_READWRITE, &handle);
    if (err != ESP_OK) {
        ESP_LOGW(TAG, "NVS open failed for digital state: %s", esp_err_to_name(err));
        return;
    }
    nvs_set_str_or_erase(handle, kLightKeyDigitalMode, snap.mode);
    nvs_set_str_or_erase(handle, kLightKeyDigitalEffect, snap.effect);
    nvs_set_str_or_erase(handle, kLightKeyDigitalPalette, snap.palette);
    nvs_set_str_or_erase(handle, kLightKeyDigitalPattern, snap.pattern_style);
    nvs_set_str_or_erase(handle, kLightKeyDigitalEffectMode, snap.effect_mode);
    nvs_set_str_or_erase(handle, kLightKeyDigitalEffectDir, snap.effect_dir);
    nvs_set_u8(handle, kLightKeyDigitalR, snap.r);
    nvs_set_u8(handle, kLightKeyDigitalG, snap.g);
    nvs_set_u8(handle, kLightKeyDigitalB, snap.b);
    if (snap.count > 0) {
        nvs_set_u16(handle, kLightKeyDigitalCount, snap.count);
    } else {
        nvs_erase_key(handle, kLightKeyDigitalCount);
    }
    nvs_commit(handle);
    nvs_close(handle);
    s_light_digital_state_cache = snap;
    s_light_digital_state_cached = true;
    s_light_digital_state_saved_ms = (uint32_t)(esp_timer_get_time() / 1000);
    ESP_LOGI(TAG, "Digital state saved mode=%s effect=%s palette=%s rgb=%u,%u,%u count=%u",
             snap.mode[0] ? snap.mode : "-",
             snap.effect[0] ? snap.effect : "-",
             snap.palette[0] ? snap.palette : "-",
             snap.r, snap.g, snap.b, snap.count);
}

static bool nvs_read_string(nvs_handle_t handle, const char *key, char *out, size_t out_len) {
    size_t required = 0;
    esp_err_t err = nvs_get_str(handle, key, nullptr, &required);
    if (err != ESP_OK || required == 0 || required > out_len) {
        return false;
    }
    std::string value(required, '\0');
    err = nvs_get_str(handle, key, value.data(), &required);
    if (err != ESP_OK) {
        return false;
    }
    if (!value.empty() && value.back() == '\0') {
        value.pop_back();
    }
    memset(out, 0, out_len);
    strncpy(out, value.c_str(), out_len - 1);
    return true;
}

static bool light_digital_state_from_nvs(LightDigitalStateSnapshot *out) {
    if (!out) return false;
    memset(out, 0, sizeof(*out));
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLightNamespace, NVS_READONLY, &handle);
    if (err != ESP_OK) {
        return false;
    }
    bool found = false;
    if (nvs_read_string(handle, kLightKeyDigitalMode, out->mode, sizeof(out->mode))) {
        found = true;
    }
    if (nvs_read_string(handle, kLightKeyDigitalEffect, out->effect, sizeof(out->effect))) {
        found = true;
    }
    if (nvs_read_string(handle, kLightKeyDigitalPalette, out->palette, sizeof(out->palette))) {
        found = true;
    }
    if (nvs_read_string(handle, kLightKeyDigitalPattern, out->pattern_style, sizeof(out->pattern_style))) {
        found = true;
    }
    if (nvs_read_string(handle, kLightKeyDigitalEffectMode, out->effect_mode, sizeof(out->effect_mode))) {
        found = true;
    }
    if (nvs_read_string(handle, kLightKeyDigitalEffectDir, out->effect_dir, sizeof(out->effect_dir))) {
        found = true;
    }
    uint8_t value = 0;
    if (nvs_get_u8(handle, kLightKeyDigitalR, &value) == ESP_OK) {
        out->r = value;
        found = true;
    }
    if (nvs_get_u8(handle, kLightKeyDigitalG, &value) == ESP_OK) {
        out->g = value;
        found = true;
    }
    if (nvs_get_u8(handle, kLightKeyDigitalB, &value) == ESP_OK) {
        out->b = value;
        found = true;
    }
    uint16_t count = 0;
    if (nvs_get_u16(handle, kLightKeyDigitalCount, &count) == ESP_OK) {
        out->count = count;
        found = true;
    }
    nvs_close(handle);
    return found;
}

static bool light_migrate_digital_effect_defaults(LightDigitalStateSnapshot *snap) {
    if (!snap) return false;
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLightNamespace, NVS_READWRITE, &handle);
    if (err != ESP_OK) {
        return false;
    }
    uint8_t migrated_flag = 0;
    if (nvs_get_u8(handle, kLightKeyDigitalEffectDefaultsV2, &migrated_flag) != ESP_OK) {
        migrated_flag = 0;
    }
    bool defaults_applied = false;
    bool migrated = false;
    if (snap->effect_mode[0] == '\0') {
        strncpy(snap->effect_mode, "loop", sizeof(snap->effect_mode) - 1);
        nvs_set_str(handle, kLightKeyDigitalEffectMode, "loop");
        defaults_applied = true;
    }
    if (snap->effect_dir[0] == '\0') {
        strncpy(snap->effect_dir, "pingpong", sizeof(snap->effect_dir) - 1);
        nvs_set_str(handle, kLightKeyDigitalEffectDir, "pingpong");
        defaults_applied = true;
    }
    std::string mode = normalize_effect_mode(snap->effect_mode);
    DigitalEffectDirection dir = parse_effect_direction(snap->effect_dir);
    if (mode == "once" && dir == DigitalEffectDirection::Forward) {
        strncpy(snap->effect_mode, "loop", sizeof(snap->effect_mode) - 1);
        strncpy(snap->effect_dir, "pingpong", sizeof(snap->effect_dir) - 1);
        nvs_set_str(handle, kLightKeyDigitalEffectMode, "loop");
        nvs_set_str(handle, kLightKeyDigitalEffectDir, "pingpong");
        migrated = true;
        defaults_applied = true;
    }
    if (!migrated_flag) {
        nvs_set_u8(handle, kLightKeyDigitalEffectDefaultsV2, 1);
    }
    if (defaults_applied || !migrated_flag) {
        nvs_commit(handle);
    }
    nvs_close(handle);
    if (migrated) {
        ESP_LOGI(TAG, "Digital effect defaults migrated to loop/pingpong");
    }
    return migrated || defaults_applied;
}

static void light_digital_persist_timer_cb(void *arg) {
    (void)arg;
    if (s_light_digital_restore) return;
    int64_t now_us = esp_timer_get_time();
    if (s_light_digital_persist_last_schedule_us > 0) {
        int64_t elapsed_ms = (now_us - s_light_digital_persist_last_schedule_us) / 1000;
        ESP_LOGI(TAG, "Digital state persist fired after %lldms", elapsed_ms);
    }
    LightDigitalStateSnapshot snap;
    portENTER_CRITICAL(&s_light_persist_mux);
    light_capture_digital_state_snapshot(&snap);
    portEXIT_CRITICAL(&s_light_persist_mux);
    light_digital_state_to_nvs(snap);
}

static void light_schedule_digital_state_persist() {
    if (s_light_digital_restore) return;
    const int64_t delay_us = 2000 * 1000;
    if (!s_light_digital_persist_timer) {
        esp_timer_create_args_t args = {};
        args.callback = &light_digital_persist_timer_cb;
        args.name = "light_d_persist";
        if (esp_timer_create(&args, &s_light_digital_persist_timer) != ESP_OK) {
            ESP_LOGW(TAG, "Failed to create digital persist timer");
            return;
        }
    }
    esp_err_t stop_err = esp_timer_stop(s_light_digital_persist_timer);
    if (stop_err != ESP_OK && stop_err != ESP_ERR_INVALID_STATE) {
        ESP_LOGW(TAG, "Digital persist timer stop failed: %s", esp_err_to_name(stop_err));
    }
    s_light_digital_persist_last_schedule_us = esp_timer_get_time();
    esp_err_t start_err = esp_timer_start_once(s_light_digital_persist_timer, delay_us);
    if (start_err != ESP_OK) {
        ESP_LOGW(TAG, "Digital persist timer start failed: %s", esp_err_to_name(start_err));
    } else {
        ESP_LOGI(TAG, "Digital state persist scheduled in %lldms", delay_us / 1000);
    }
}

static std::string light_preset_key(int slot) {
    char key[16];
    snprintf(key, sizeof(key), "%s%d", kLightKeyPresetPrefix, slot);
    return std::string(key);
}

static bool light_preset_from_nvs(int slot, LightRgbPreset *out) {
    if (!out || slot < 1 || slot > kLightPresetCount) return false;
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLightNamespace, NVS_READONLY, &handle);
    if (err != ESP_OK) {
        return false;
    }
    size_t size = sizeof(LightRgbPreset);
    std::string key = light_preset_key(slot);
    err = nvs_get_blob(handle, key.c_str(), out, &size);
    nvs_close(handle);
    return (err == ESP_OK && size == sizeof(LightRgbPreset));
}

static bool light_preset_to_nvs(int slot, const LightRgbPreset &preset) {
    if (slot < 1 || slot > kLightPresetCount) return false;
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLightNamespace, NVS_READWRITE, &handle);
    if (err != ESP_OK) {
        ESP_LOGW(TAG, "NVS open failed for light preset: %s", esp_err_to_name(err));
        return false;
    }
    std::string key = light_preset_key(slot);
    err = nvs_set_blob(handle, key.c_str(), &preset, sizeof(preset));
    if (err == ESP_OK) {
        nvs_commit(handle);
    }
    nvs_close(handle);
    return (err == ESP_OK);
}

static bool light_preset_clear(int slot) {
    if (slot < 1 || slot > kLightPresetCount) return false;
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLightNamespace, NVS_READWRITE, &handle);
    if (err != ESP_OK) {
        ESP_LOGW(TAG, "NVS open failed for light preset clear: %s", esp_err_to_name(err));
        return false;
    }
    std::string key = light_preset_key(slot);
    err = nvs_erase_key(handle, key.c_str());
    if (err == ESP_OK) {
        nvs_commit(handle);
    }
    nvs_close(handle);
    return (err == ESP_OK);
}

static bool light_digital_preset_from_nvs(int slot, LightRgbPreset *out) {
    if (!out || slot < 1 || slot > kLightPresetCount) return false;
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLightDigitalPresetNamespace, NVS_READONLY, &handle);
    if (err != ESP_OK) {
        return false;
    }
    size_t size = sizeof(LightRgbPreset);
    std::string key = light_preset_key(slot);
    err = nvs_get_blob(handle, key.c_str(), out, &size);
    nvs_close(handle);
    return (err == ESP_OK && size == sizeof(LightRgbPreset));
}

static bool light_digital_preset_to_nvs(int slot, const LightRgbPreset &preset) {
    if (slot < 1 || slot > kLightPresetCount) return false;
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLightDigitalPresetNamespace, NVS_READWRITE, &handle);
    if (err != ESP_OK) {
        ESP_LOGW(TAG, "NVS open failed for digital preset: %s", esp_err_to_name(err));
        return false;
    }
    std::string key = light_preset_key(slot);
    err = nvs_set_blob(handle, key.c_str(), &preset, sizeof(preset));
    if (err == ESP_OK) {
        nvs_commit(handle);
    }
    nvs_close(handle);
    return (err == ESP_OK);
}

static bool light_digital_preset_clear(int slot) {
    if (slot < 1 || slot > kLightPresetCount) return false;
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLightDigitalPresetNamespace, NVS_READWRITE, &handle);
    if (err != ESP_OK) {
        ESP_LOGW(TAG, "NVS open failed for digital preset clear: %s", esp_err_to_name(err));
        return false;
    }
    std::string key = light_preset_key(slot);
    err = nvs_erase_key(handle, key.c_str());
    if (err == ESP_OK) {
        nvs_commit(handle);
    }
    nvs_close(handle);
    return (err == ESP_OK);
}

static bool light_preset_is_blank(const LightRgbPreset &preset) {
    return preset.r == 0 && preset.g == 0 && preset.b == 0 && preset.brightness == 0;
}

struct DigitalPresetScene {
    std::string mode;
    std::string palette;
    std::string pattern_style;
    std::string effect;
    std::string effect_mode;
    DigitalEffectDirection direction = DigitalEffectDirection::PingPong;
    uint16_t count = 0;
    uint16_t steps = 0;
    uint16_t delay_ms = 0;
    uint8_t r = 0;
    uint8_t g = 0;
    uint8_t b = 0;
    uint8_t brightness = 0;
};

static std::string normalize_scene_mode(const char *mode) {
    if (!mode || mode[0] == '\0') return "solid";
    std::string value = mode;
    std::transform(value.begin(), value.end(), value.begin(), ::tolower);
    if (value == "palette") return "pattern";
    if (value == "pattern") return "pattern";
    if (value == "gradient") return "gradient";
    if (value == "scroll") return "scroll";
    if (value == "morph") return "morph";
    if (value == "sweep") return "sweep";
    if (value == "effect") return "effect";
    return "solid";
}

static bool is_valid_effect_name(const std::string &name) {
    return name == "chase" || name == "wipe" || name == "pulse" || name == "rainbow" ||
           name == "palette";
}

static void light_digital_scene_defaults(int slot, DigitalPresetScene *scene) {
    if (!scene || slot < 1 || slot > kLightPresetCount) return;
    scene->mode = "solid";
    scene->palette.clear();
    scene->pattern_style = "stripes";
    scene->effect.clear();
    scene->effect_mode = "loop";
    scene->direction = DigitalEffectDirection::PingPong;
    scene->count = 0;
    scene->steps = 0;
    scene->delay_ms = 30;
    scene->r = 0;
    scene->g = 0;
    scene->b = 0;
    scene->brightness = 70;
    switch (slot) {
        case 1:
            scene->mode = "solid";
            scene->r = 100;
            scene->g = 0;
            scene->b = 0;
            break;
        case 2:
            scene->mode = "solid";
            scene->r = 0;
            scene->g = 100;
            scene->b = 0;
            break;
        case 3:
            scene->mode = "pattern";
            scene->palette = "Sunset";
            break;
        case 4:
            scene->mode = "pattern";
            scene->palette = "Ocean";
            break;
        case 5:
            scene->mode = "effect";
            scene->effect = "chase";
            scene->r = 100;
            scene->g = 0;
            scene->b = 0;
            break;
        case 6:
            scene->mode = "effect";
            scene->effect = "rainbow";
            break;
        default: {
            LightRgbPreset preset = kLightRgbDefaultPresets[slot - 1];
            scene->mode = "solid";
            scene->r = preset.r;
            scene->g = preset.g;
            scene->b = preset.b;
            scene->brightness = preset.brightness;
            break;
        }
    }
}

static void light_digital_scene_from_legacy(const LightRgbPreset &preset, DigitalPresetScene *scene) {
    if (!scene) return;
    scene->mode = "solid";
    scene->palette.clear();
    scene->pattern_style = "stripes";
    scene->effect.clear();
    scene->effect_mode = "loop";
    scene->direction = DigitalEffectDirection::PingPong;
    scene->count = 0;
    scene->steps = 0;
    scene->delay_ms = 30;
    scene->r = preset.r;
    scene->g = preset.g;
    scene->b = preset.b;
    scene->brightness = preset.brightness;
}

static bool light_digital_scene_to_nvs(int slot, const DigitalPresetScene &scene) {
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLightDigitalPresetNamespace, NVS_READWRITE, &handle);
    if (err != ESP_OK) {
        ESP_LOGW(TAG, "NVS open failed for digital preset: %s", esp_err_to_name(err));
        return false;
    }
    std::string key = light_preset_key(slot);
    cJSON *root = cJSON_CreateObject();
    cJSON_AddStringToObject(root, "mode", scene.mode.c_str());
    cJSON_AddNumberToObject(root, "r", scene.r);
    cJSON_AddNumberToObject(root, "g", scene.g);
    cJSON_AddNumberToObject(root, "b", scene.b);
    cJSON_AddNumberToObject(root, "brightness", scene.brightness);
    if (!scene.palette.empty()) {
        cJSON_AddStringToObject(root, "palette", scene.palette.c_str());
    }
    if (!scene.pattern_style.empty()) {
        cJSON_AddStringToObject(root, "pattern_style", scene.pattern_style.c_str());
    }
    if (!scene.effect.empty()) {
        cJSON_AddStringToObject(root, "effect", scene.effect.c_str());
    }
    cJSON_AddStringToObject(root, "effect_mode", scene.effect_mode.c_str());
    cJSON_AddStringToObject(root, "effect_direction", digital_direction_str(scene.direction));
    if (scene.count > 0) cJSON_AddNumberToObject(root, "count", scene.count);
    if (scene.steps > 0) cJSON_AddNumberToObject(root, "steps", scene.steps);
    if (scene.delay_ms > 0) cJSON_AddNumberToObject(root, "delay_ms", scene.delay_ms);
    char *jsonStr = cJSON_PrintUnformatted(root);
    cJSON_Delete(root);
    if (!jsonStr) {
        nvs_close(handle);
        return false;
    }
    err = nvs_set_str(handle, key.c_str(), jsonStr);
    free(jsonStr);
    if (err == ESP_OK) {
        nvs_commit(handle);
    }
    nvs_close(handle);
    return err == ESP_OK;
}

static bool light_digital_scene_from_nvs(int slot, DigitalPresetScene *scene, bool *sanitized_out = nullptr) {
    if (!scene) return false;
    if (sanitized_out) *sanitized_out = false;
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLightDigitalPresetNamespace, NVS_READONLY, &handle);
    if (err != ESP_OK) {
        return false;
    }
    std::string key = light_preset_key(slot);
    size_t required = 0;
    err = nvs_get_str(handle, key.c_str(), nullptr, &required);
    if (err == ESP_OK && required > 0 && required < 1024) {
        std::string value(required, '\0');
        err = nvs_get_str(handle, key.c_str(), value.data(), &required);
        nvs_close(handle);
        if (err != ESP_OK) {
            return false;
        }
        if (!value.empty() && value.back() == '\0') {
            value.pop_back();
        }
        cJSON *root = cJSON_Parse(value.c_str());
        if (!root || !cJSON_IsObject(root)) {
            if (root) cJSON_Delete(root);
            return false;
        }
        cJSON *modeItem = cJSON_GetObjectItem(root, "mode");
        cJSON *paletteItem = cJSON_GetObjectItem(root, "palette");
        cJSON *patternItem = cJSON_GetObjectItem(root, "pattern_style");
        cJSON *effectItem = cJSON_GetObjectItem(root, "effect");
        cJSON *effectModeItem = cJSON_GetObjectItem(root, "effect_mode");
        cJSON *effectDirItem = cJSON_GetObjectItem(root, "effect_direction");
        cJSON *rItem = cJSON_GetObjectItem(root, "r");
        cJSON *gItem = cJSON_GetObjectItem(root, "g");
        cJSON *bItem = cJSON_GetObjectItem(root, "b");
        cJSON *brightItem = cJSON_GetObjectItem(root, "brightness");
        cJSON *countItem = cJSON_GetObjectItem(root, "count");
        cJSON *stepsItem = cJSON_GetObjectItem(root, "steps");
        cJSON *delayItem = cJSON_GetObjectItem(root, "delay_ms");
        scene->mode = normalize_scene_mode(cJSON_IsString(modeItem) ? modeItem->valuestring : "");
        scene->palette = (cJSON_IsString(paletteItem) && paletteItem->valuestring) ? paletteItem->valuestring : "";
        scene->palette = sanitize_palette_name(scene->palette.c_str());
        scene->pattern_style = normalize_pattern_style(cJSON_IsString(patternItem) ? patternItem->valuestring : "");
        scene->effect = (cJSON_IsString(effectItem) && effectItem->valuestring) ? effectItem->valuestring : "";
        std::transform(scene->effect.begin(), scene->effect.end(), scene->effect.begin(), ::tolower);
        scene->effect_mode = normalize_effect_mode(cJSON_IsString(effectModeItem) ? effectModeItem->valuestring : "");
        scene->direction = parse_effect_direction(cJSON_IsString(effectDirItem) ? effectDirItem->valuestring : "");
        int r = cJSON_IsNumber(rItem) ? rItem->valueint : 0;
        int g = cJSON_IsNumber(gItem) ? gItem->valueint : 0;
        int b = cJSON_IsNumber(bItem) ? bItem->valueint : 0;
        int bright = cJSON_IsNumber(brightItem) ? brightItem->valueint : 0;
        int count = cJSON_IsNumber(countItem) ? countItem->valueint : 0;
        int steps = cJSON_IsNumber(stepsItem) ? stepsItem->valueint : 0;
        int delay_ms = cJSON_IsNumber(delayItem) ? delayItem->valueint : 0;
        if (r < 0 || r > 100 || g < 0 || g > 100 || b < 0 || b > 100 || bright < 0 || bright > 100) {
            cJSON_Delete(root);
            return false;
        }
        if (count < 0 || count > 600 || steps < 0 || steps > 600 || delay_ms < 0 || delay_ms > 1000) {
            cJSON_Delete(root);
            return false;
        }
        scene->r = static_cast<uint8_t>(r);
        scene->g = static_cast<uint8_t>(g);
        scene->b = static_cast<uint8_t>(b);
        scene->brightness = static_cast<uint8_t>(bright);
        scene->count = static_cast<uint16_t>(count);
        scene->steps = static_cast<uint16_t>(steps);
        scene->delay_ms = static_cast<uint16_t>(delay_ms);
        if (scene->mode == "pattern" && scene->palette.empty()) {
            scene->mode = "solid";
            if (sanitized_out) *sanitized_out = true;
        }
        if ((scene->mode == "gradient" || scene->mode == "scroll" || scene->mode == "morph" || scene->mode == "sweep") &&
            scene->palette.empty()) {
            scene->mode = "solid";
            if (sanitized_out) *sanitized_out = true;
        }
        if (scene->mode == "effect" && !is_valid_effect_name(scene->effect)) {
            scene->mode = "solid";
            scene->effect.clear();
            if (sanitized_out) *sanitized_out = true;
        }
        if (scene->mode == "effect" && scene->effect == "palette" && scene->palette.empty()) {
            scene->mode = "solid";
            scene->effect.clear();
            if (sanitized_out) *sanitized_out = true;
        }
        cJSON_Delete(root);
        return true;
    }
    if (err == ESP_ERR_NVS_TYPE_MISMATCH) {
        LightRgbPreset legacy = {};
        size_t legacy_size = sizeof(legacy);
        esp_err_t legacy_err = nvs_get_blob(handle, key.c_str(), &legacy, &legacy_size);
        nvs_close(handle);
        if (legacy_err == ESP_OK && legacy_size == sizeof(legacy)) {
            light_digital_scene_from_legacy(legacy, scene);
            if (sanitized_out) *sanitized_out = true;
            light_digital_scene_to_nvs(slot, *scene);
            return true;
        }
        return false;
    }
    nvs_close(handle);
    return false;
}

static void light_digital_scene_add_json(cJSON *obj, int slot, const DigitalPresetScene &scene, bool set) {
    cJSON_AddNumberToObject(obj, "slot", slot);
    cJSON_AddBoolToObject(obj, "set", set);
    if (!set) return;
    cJSON_AddStringToObject(obj, "mode", scene.mode.c_str());
    cJSON_AddNumberToObject(obj, "r", scene.r);
    cJSON_AddNumberToObject(obj, "g", scene.g);
    cJSON_AddNumberToObject(obj, "b", scene.b);
    cJSON_AddNumberToObject(obj, "brightness", scene.brightness);
    if (!scene.palette.empty()) {
        cJSON_AddStringToObject(obj, "palette", scene.palette.c_str());
    }
    if (scene.mode == "pattern" && !scene.pattern_style.empty()) {
        cJSON_AddStringToObject(obj, "pattern_style", scene.pattern_style.c_str());
    }
    if (!scene.effect.empty()) {
        cJSON_AddStringToObject(obj, "effect", scene.effect.c_str());
        cJSON_AddStringToObject(obj, "effect_mode", scene.effect_mode.c_str());
        cJSON_AddStringToObject(obj, "effect_direction", digital_direction_str(scene.direction));
        if (scene.delay_ms > 0) cJSON_AddNumberToObject(obj, "delay_ms", scene.delay_ms);
        if (scene.steps > 0) cJSON_AddNumberToObject(obj, "steps", scene.steps);
        if (scene.count > 0) cJSON_AddNumberToObject(obj, "count", scene.count);
    } else if (scene.mode == "scroll" || scene.mode == "morph" || scene.mode == "sweep") {
        cJSON_AddStringToObject(obj, "effect_mode", scene.effect_mode.c_str());
        cJSON_AddStringToObject(obj, "effect_direction", digital_direction_str(scene.direction));
        if (scene.delay_ms > 0) cJSON_AddNumberToObject(obj, "delay_ms", scene.delay_ms);
        if (scene.steps > 0) cJSON_AddNumberToObject(obj, "steps", scene.steps);
        if (scene.count > 0) cJSON_AddNumberToObject(obj, "count", scene.count);
    } else if (scene.count > 0) {
        cJSON_AddNumberToObject(obj, "count", scene.count);
    }
}

static bool light_apply_digital_scene(const DigitalPresetScene &scene, std::string *error_out = nullptr) {
    if (!stop_digital_effect_task()) {
        if (error_out) *error_out = "Digital effect busy";
        return false;
    }
    s_digital_effect_name.clear();
    s_digital_palette_name.clear();
    addressable_led_set_effect_active(false);
    s_light_rgb[0] = scene.r;
    s_light_rgb[1] = scene.g;
    s_light_rgb[2] = scene.b;
    s_light_brightness = scene.brightness;
    s_light_state = (s_light_brightness > 0);
    if (scene.mode == "solid") {
        s_light_state = s_light_state && (s_light_rgb[0] || s_light_rgb[1] || s_light_rgb[2]);
    }

    uint16_t count = scene.count ? scene.count : (s_light_digital_count ? s_light_digital_count : 90);
    if (count == 0 || count > 600) count = 90;
    s_light_digital_count = count;

    if (scene.mode == "solid") {
        s_digital_output_mode = DigitalOutputMode::Solid;
        s_digital_palette_name.clear();
        light_rgb_apply_outputs();
        light_schedule_digital_state_persist();
        return true;
    }
    if (scene.mode == "pattern" || scene.mode == "gradient") {
        std::vector<PaletteItem> palettes;
        if (!light_palette_list_from_nvs(palettes, nullptr)) {
            light_palette_defaults(palettes);
        }
        const PaletteItem *match = nullptr;
        for (const auto &palette : palettes) {
            if (palette.name == scene.palette) {
                match = &palette;
                break;
            }
        }
        if (!match || match->colors.size() < 6) {
            if (error_out) *error_out = "Palette not found";
            return false;
        }
        s_digital_palette_name = scene.palette;
        if (scene.mode == "pattern") {
            s_digital_output_mode = DigitalOutputMode::Pattern;
            s_digital_pattern_style = normalize_pattern_style(scene.pattern_style.c_str());
        } else {
            s_digital_output_mode = DigitalOutputMode::Gradient;
            s_digital_pattern_style = "stripes";
        }
        uint8_t brightness = light_prepare_digital_effect();
        std::vector<uint8_t> colors = match->colors;
        if (scene.mode == "pattern") {
            colors = build_pattern_palette(colors, s_digital_pattern_style, count);
        }
        for (size_t i = 0; i + 2 < colors.size(); i += 3) {
            colors[i] = light_scale_level(colors[i], brightness);
            colors[i + 1] = light_scale_level(colors[i + 1], brightness);
            colors[i + 2] = light_scale_level(colors[i + 2], brightness);
        }
        size_t color_count = colors.size() / 3;
        bool ok = false;
        if (scene.mode == "gradient") {
            ok = addressable_led_fill_gradient(colors.data(), color_count, count);
        } else {
            ok = addressable_led_fill_palette(colors.data(), color_count, count);
        }
        if (!ok) {
            if (error_out) *error_out = "Digital palette failed";
            return false;
        }
        light_schedule_digital_state_persist();
        return true;
    }
    if (scene.mode == "scroll" || scene.mode == "morph" || scene.mode == "sweep") {
        std::vector<PaletteItem> palettes;
        if (!light_palette_list_from_nvs(palettes, nullptr)) {
            light_palette_defaults(palettes);
        }
        const PaletteItem *match = nullptr;
        for (const auto &palette : palettes) {
            if (palette.name == scene.palette) {
                match = &palette;
                break;
            }
        }
        if (!match || match->colors.size() < 6) {
            if (error_out) *error_out = "Palette not found";
            return false;
        }
        s_digital_palette_name = scene.palette;
        s_digital_output_mode = (scene.mode == "scroll") ? DigitalOutputMode::Scroll :
            (scene.mode == "morph") ? DigitalOutputMode::Morph : DigitalOutputMode::Sweep;
        uint16_t steps = scene.steps ? scene.steps : count;
        if (steps == 0 || steps > 600) steps = count;
        uint16_t delay_ms = scene.delay_ms ? scene.delay_ms : 30;
        if (delay_ms > 1000) delay_ms = 30;
        uint8_t brightness = light_prepare_digital_effect();
        DigitalEffectConfig cfg = {};
        cfg.type = (scene.mode == "scroll") ? DigitalEffectType::Scroll :
            (scene.mode == "morph") ? DigitalEffectType::Morph : DigitalEffectType::Sweep;
        cfg.direction = scene.direction;
        cfg.loop = (scene.effect_mode == "loop");
        cfg.count = count;
        cfg.steps = steps;
        cfg.delay_ms = delay_ms;
        cfg.brightness = brightness;
        set_digital_palette_effect_colors(match->colors);
        update_digital_effect_cfg(cfg);
        if (cfg.loop) {
            if (!start_digital_effect_task(cfg)) {
                if (error_out) *error_out = "Digital effect loop failed";
                return false;
            }
            light_schedule_digital_state_persist();
            return true;
        }
        bool reverse = (scene.direction == DigitalEffectDirection::Reverse);
        addressable_led_set_effect_active(true);
        bool ok = run_digital_effect_once(cfg, reverse);
        addressable_led_set_effect_active(false);
        if (!ok) {
            if (error_out) *error_out = "Digital effect failed";
            return false;
        }
        light_schedule_digital_state_persist();
        return true;
    }
    if (scene.mode == "effect" && is_valid_effect_name(scene.effect)) {
        uint16_t steps = scene.steps ? scene.steps : count;
        if (steps == 0 || steps > 600) steps = count;
        uint16_t delay_ms = scene.delay_ms ? scene.delay_ms : 30;
        if (delay_ms > 1000) delay_ms = 30;
        uint8_t brightness = light_prepare_digital_effect();
        DigitalEffectConfig cfg = {};
        cfg.direction = scene.direction;
        cfg.loop = (scene.effect_mode == "loop");
        cfg.count = count;
        cfg.steps = steps;
        cfg.delay_ms = delay_ms;
        cfg.brightness = brightness;
        if (scene.effect == "palette") {
            std::vector<PaletteItem> palettes;
            if (!light_palette_list_from_nvs(palettes, nullptr)) {
                light_palette_defaults(palettes);
            }
            const PaletteItem *match = nullptr;
            for (const auto &palette : palettes) {
                if (palette.name == scene.palette) {
                    match = &palette;
                    break;
                }
            }
            if (!match || match->colors.size() < 6) {
                if (error_out) *error_out = "Palette not found";
                return false;
            }
            cfg.type = DigitalEffectType::Palette;
            s_digital_palette_name = scene.palette;
            set_digital_palette_effect_colors(match->colors);
        } else if (scene.effect == "chase") {
            cfg.type = DigitalEffectType::Chase;
        } else if (scene.effect == "wipe") {
            cfg.type = DigitalEffectType::Wipe;
        } else if (scene.effect == "pulse") {
            cfg.type = DigitalEffectType::Pulse;
        } else if (scene.effect == "rainbow") {
            cfg.type = DigitalEffectType::Rainbow;
        }
        cfg.r = light_scale_level(light_percent_to_u8(scene.r), brightness);
        cfg.g = light_scale_level(light_percent_to_u8(scene.g), brightness);
        cfg.b = light_scale_level(light_percent_to_u8(scene.b), brightness);
        update_digital_effect_cfg(cfg);
        if (cfg.loop) {
            if (!start_digital_effect_task(cfg)) {
                if (error_out) *error_out = "Digital effect loop failed";
                return false;
            }
            s_digital_output_mode = DigitalOutputMode::Effect;
            s_digital_effect_name = scene.effect;
            light_schedule_digital_state_persist();
            return true;
        }
        bool reverse = (scene.direction == DigitalEffectDirection::Reverse);
        addressable_led_set_effect_active(true);
        bool ok = run_digital_effect_once(cfg, reverse);
        addressable_led_set_effect_active(false);
        if (!ok) {
            if (error_out) *error_out = "Digital effect failed";
            return false;
        }
        s_digital_output_mode = DigitalOutputMode::Effect;
        s_digital_effect_name = scene.effect;
        light_schedule_digital_state_persist();
        return true;
    }
    if (error_out) *error_out = "Bad preset mode";
    return false;
}

static bool light_restore_digital_state() {
    if (!light_is_digital_mode()) return false;
    LightDigitalStateSnapshot snap = {};
    if (!light_digital_state_from_nvs(&snap)) {
        s_light_digital_state_cached = false;
        return false;
    }
    s_light_digital_state_cache = snap;
    s_light_digital_state_cached = true;
    ESP_LOGI(TAG, "Digital state loaded mode=%s effect=%s palette=%s rgb=%u,%u,%u count=%u",
             snap.mode[0] ? snap.mode : "-",
             snap.effect[0] ? snap.effect : "-",
             snap.palette[0] ? snap.palette : "-",
             snap.r, snap.g, snap.b, snap.count);
    s_light_digital_restore = true;
    DigitalOutputMode mode = parse_digital_output_mode(snap.mode);
    if (snap.count > 0) {
        s_light_digital_count = snap.count;
    }
    s_light_rgb[0] = snap.r;
    s_light_rgb[1] = snap.g;
    s_light_rgb[2] = snap.b;
    s_digital_output_mode = mode;
    s_digital_effect_name = snap.effect;
    s_digital_palette_name = snap.palette;
    s_digital_pattern_style = normalize_pattern_style(snap.pattern_style[0] ? snap.pattern_style : "stripes");
    if (snap.effect_mode[0] != '\0') {
        s_digital_effect_cfg.loop = (normalize_effect_mode(snap.effect_mode) == "loop");
    }
    if (snap.effect_dir[0] != '\0') {
        s_digital_effect_cfg.direction = parse_effect_direction(snap.effect_dir);
    }
    if (s_light_state) {
        DigitalPresetScene scene = {};
        scene.mode = digital_output_mode_str(mode);
        scene.palette = snap.palette;
        scene.pattern_style = s_digital_pattern_style;
        scene.effect = snap.effect;
        scene.effect_mode = snap.effect_mode[0] ? normalize_effect_mode(snap.effect_mode) : "loop";
        scene.direction = s_digital_effect_cfg.direction;
        scene.count = snap.count;
        scene.steps = 0;
        scene.delay_ms = 30;
        scene.r = snap.r;
        scene.g = snap.g;
        scene.b = snap.b;
        scene.brightness = s_light_brightness;
        light_apply_digital_scene(scene);
    }
    s_light_digital_restore = false;
    return s_light_state;
}

static void light_refresh_wiring_preset() {
    if (s_light_wiring_preset) return;
    bool configured = false;
    std::string type = light_wiring_type_from_nvs(&configured);
    const LightWiringPreset *preset = light_find_wiring_preset(type.c_str());
    if (!preset) {
        preset = light_find_wiring_preset(kLightWiringDefaultType);
    }
    s_light_wiring_preset = preset;
    s_light_wiring_configured = configured;
}

static bool light_is_digital_mode() {
    light_refresh_wiring_preset();
    return s_light_wiring_preset && strcmp(s_light_wiring_preset->ui_mode, "digital") == 0;
}

static bool light_is_pwm_rgb_mode() {
    light_refresh_wiring_preset();
    return s_light_wiring_preset && strcmp(s_light_wiring_preset->ui_mode, "rgb") == 0;
}

static bool light_use_rgb_controls() {
    light_refresh_wiring_preset();
    return s_light_wiring_preset &&
           (strcmp(s_light_wiring_preset->ui_mode, "rgb") == 0 ||
            strcmp(s_light_wiring_preset->ui_mode, "digital") == 0);
}

static uint8_t light_scale_level(uint8_t value, uint8_t brightness) {
    return static_cast<uint8_t>((static_cast<uint32_t>(value) * brightness + 50) / 100);
}

static uint8_t light_percent_to_u8(uint8_t percent) {
    return static_cast<uint8_t>((static_cast<uint32_t>(percent) * 255 + 50) / 100);
}

static void light_add_rgb_json(cJSON *res) {
    if (!light_use_rgb_controls() || !res) return;
    cJSON_AddNumberToObject(res, "r", s_light_rgb[0]);
    cJSON_AddNumberToObject(res, "g", s_light_rgb[1]);
    cJSON_AddNumberToObject(res, "b", s_light_rgb[2]);
}

static void light_set_brightness(uint8_t percent, bool persist) {
    if (light_use_rgb_controls()) {
        if (percent > 100) percent = 100;
        if (light_is_pwm_rgb_mode() && light_rgb_init() != ESP_OK) return;
        s_light_brightness = percent;
        s_light_state = (percent > 0);
        if (s_light_brightness > 0 && s_light_rgb[0] == 0 && s_light_rgb[1] == 0 && s_light_rgb[2] == 0) {
            s_light_rgb[0] = 100;
            s_light_rgb[1] = 100;
            s_light_rgb[2] = 100;
        }
        light_rgb_apply_outputs();
        if (persist) {
            light_state_to_nvs(s_light_state);
            light_brightness_to_nvs(s_light_brightness);
            if (s_light_brightness > 0) {
                light_last_on_to_nvs(s_light_brightness);
            }
        }
        return;
    }
    if (!s_light_initialized) return;
    if (percent > 100) percent = 100;
    s_light.setBrightness(percent);
    s_light_brightness = s_light.getBrightness();
    s_light_state = s_light.getState();
    if (persist) {
        light_state_to_nvs(s_light_state);
        light_brightness_to_nvs(s_light_brightness);
        if (s_light_brightness > 0) {
            light_last_on_to_nvs(s_light_brightness);
        }
    }
}

static esp_err_t light_rgb_init() {
    if (s_light_rgb_initialized) return ESP_OK;
    for (int i = 0; i < 3; ++i) {
        if (kLightRgbChannels[i] <= LEDC_CHANNEL_2) {
            ESP_LOGW(TAG, "Light RGB channel %d overlaps status LED channels (0-2)", kLightRgbChannels[i]);
        }
    }
    ledc_timer_config_t timer_cfg = {};
    timer_cfg.speed_mode = kLightRgbSpeedMode;
    timer_cfg.timer_num = kLightRgbTimer;
    timer_cfg.duty_resolution = kLightRgbDutyResolution;
    timer_cfg.freq_hz = kLightRgbFreqHz;
    timer_cfg.clk_cfg = LEDC_AUTO_CLK;
    esp_err_t err = ledc_timer_config(&timer_cfg);
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "light_rgb timer config failed: %s", esp_err_to_name(err));
        return err;
    }

    for (int i = 0; i < 3; ++i) {
        ledc_channel_config_t cfg = {};
        cfg.speed_mode = kLightRgbSpeedMode;
        cfg.channel = kLightRgbChannels[i];
        cfg.timer_sel = kLightRgbTimer;
        cfg.intr_type = LEDC_INTR_DISABLE;
        cfg.gpio_num = kLightRgbPins[i];
        cfg.duty = 0;
        cfg.hpoint = 0;
        err = ledc_channel_config(&cfg);
        if (err != ESP_OK) {
            ESP_LOGE(TAG, "light_rgb channel %d config failed: %s", i, esp_err_to_name(err));
            return err;
        }
    }

    s_light_rgb_initialized = true;
    s_light_rgb[0] = s_light_rgb[1] = s_light_rgb[2] = 0;
    ESP_LOGI(TAG, "Light RGB test initialized on GPIOs R=%d G=%d B=%d",
             kLightRgbPins[0], kLightRgbPins[1], kLightRgbPins[2]);
    return ESP_OK;
}

static void light_rgb_set_channel(int channel, uint8_t percent) {
    if (channel < 0 || channel >= 3) return;
    if (!s_light_rgb_initialized) return;
    if (percent > 100) percent = 100;
    uint8_t gamma_percent = light_gamma_percent(percent);
    uint32_t max_duty = (1u << kLightRgbDutyResolution) - 1;
    uint32_t duty = (max_duty * gamma_percent) / 100;
    ledc_set_duty(kLightRgbSpeedMode, kLightRgbChannels[channel], duty);
    ledc_update_duty(kLightRgbSpeedMode, kLightRgbChannels[channel]);
}

static void light_rgb_apply_outputs() {
    uint8_t scale = s_light_state ? s_light_brightness : 0;
    if (light_is_digital_mode()) {
        if (s_digital_output_mode != DigitalOutputMode::Solid) {
            return;
        }
        scale = light_gamma_percent(scale);
        uint8_t r = light_scale_level(light_percent_to_u8(s_light_rgb[0]), scale);
        uint8_t g = light_scale_level(light_percent_to_u8(s_light_rgb[1]), scale);
        uint8_t b = light_scale_level(light_percent_to_u8(s_light_rgb[2]), scale);
        uint16_t count = s_light_digital_count ? s_light_digital_count : 90;
        addressable_led_fill_strip(r, g, b, count);
        return;
    }
    if (!s_light_rgb_initialized) return;
    for (int i = 0; i < 3; ++i) {
        uint32_t level = (static_cast<uint32_t>(s_light_rgb[i]) * scale) / 100;
        light_rgb_set_channel(i, static_cast<uint8_t>(level));
    }
}

static void light_rgb_set_base(int channel, uint8_t percent) {
    if (channel < 0 || channel >= 3) return;
    if (percent > 100) percent = 100;
    s_light_rgb[channel] = percent;
    light_rgb_apply_outputs();
}

static uint8_t light_prepare_digital_effect() {
    if (s_light_brightness == 0) {
        s_light_state = false;
        return 0;
    }
    s_light_state = true;
    return light_gamma_percent(s_light_brightness);
}

static void light_palette_defaults(std::vector<PaletteItem> &out) {
    out.clear();
    out.push_back({"Sunset", {249, 115, 22, 236, 72, 153, 124, 58, 237, 251, 191, 36}});
    out.push_back({"Ocean", {34, 211, 238, 59, 130, 246, 30, 58, 138, 15, 23, 42}});
    out.push_back({"Forest", {6, 95, 70, 22, 163, 74, 132, 204, 22, 250, 204, 21}});
    out.push_back({"Ember", {220, 38, 38, 249, 115, 22, 251, 146, 60, 254, 215, 170}});
    out.push_back({"Rainbow", {239, 68, 68, 249, 115, 22, 250, 204, 21, 34, 197, 94}});
    out.push_back({"Dusk", {15, 23, 42, 49, 46, 129, 139, 92, 246, 217, 70, 239}});
    out.push_back({"Fire", {239, 68, 68, 249, 115, 22, 250, 204, 21, 254, 215, 170}});
    out.push_back({"Ice", {56, 189, 248, 125, 211, 252, 224, 242, 254, 186, 230, 253}});
}

static std::vector<uint8_t> build_pattern_palette(const std::vector<uint8_t> &colors,
                                                  const std::string &style,
                                                  uint16_t count) {
    size_t color_count = colors.size() / 3;
    if (color_count == 0) return {};
    if (style == "mirror" && color_count > 1) {
        std::vector<uint8_t> expanded = colors;
        for (size_t idx = color_count - 2; idx > 0; --idx) {
            size_t src = idx * 3;
            expanded.push_back(colors[src]);
            expanded.push_back(colors[src + 1]);
            expanded.push_back(colors[src + 2]);
        }
        return expanded;
    }
    if (style == "blocks") {
        uint16_t block_size = count > 0 ? static_cast<uint16_t>(count / color_count) : 1;
        if (block_size == 0) block_size = 1;
        std::vector<uint8_t> expanded;
        expanded.reserve(color_count * block_size * 3);
        for (size_t idx = 0; idx < color_count; ++idx) {
            size_t src = idx * 3;
            for (uint16_t rep = 0; rep < block_size; ++rep) {
                expanded.push_back(colors[src]);
                expanded.push_back(colors[src + 1]);
                expanded.push_back(colors[src + 2]);
            }
        }
        return expanded;
    }
    return colors;
}

static std::vector<uint8_t> build_gradient_strip(const std::vector<uint8_t> &colors, uint16_t count) {
    size_t color_count = colors.size() / 3;
    if (color_count < 2 || count == 0) return {};
    std::vector<uint8_t> out;
    out.resize(static_cast<size_t>(count) * 3);
    uint32_t segments = static_cast<uint32_t>(color_count - 1);
    for (uint16_t i = 0; i < count; ++i) {
        uint32_t pos = (count > 1)
            ? (static_cast<uint32_t>(i) * segments * 256) / (count - 1)
            : 0;
        size_t idx = static_cast<size_t>(pos >> 8);
        uint32_t t = pos & 0xFF;
        if (idx >= color_count - 1) {
            idx = color_count - 2;
            t = 255;
        }
        size_t base = idx * 3;
        size_t next = (idx + 1) * 3;
        size_t dst = static_cast<size_t>(i) * 3;
        out[dst] = static_cast<uint8_t>((colors[base] * (256 - t) + colors[next] * t) >> 8);
        out[dst + 1] = static_cast<uint8_t>((colors[base + 1] * (256 - t) + colors[next + 1] * t) >> 8);
        out[dst + 2] = static_cast<uint8_t>((colors[base + 2] * (256 - t) + colors[next + 2] * t) >> 8);
    }
    return out;
}

struct HsvColor {
    float h;
    float s;
    float v;
};

static float normalize_hue(float h) {
    while (h < 0.0f) h += 360.0f;
    while (h >= 360.0f) h -= 360.0f;
    return h;
}

static float hue_lerp(float a, float b, float t) {
    float delta = b - a;
    if (delta > 180.0f) delta -= 360.0f;
    if (delta < -180.0f) delta += 360.0f;
    return normalize_hue(a + delta * t);
}

static HsvColor rgb_to_hsv(uint8_t r, uint8_t g, uint8_t b) {
    float fr = r / 255.0f;
    float fg = g / 255.0f;
    float fb = b / 255.0f;
    float maxv = std::max(fr, std::max(fg, fb));
    float minv = std::min(fr, std::min(fg, fb));
    float delta = maxv - minv;
    HsvColor out = {0.0f, 0.0f, maxv};
    if (delta < 0.0001f) {
        out.h = 0.0f;
        out.s = 0.0f;
        return out;
    }
    out.s = (maxv > 0.0f) ? (delta / maxv) : 0.0f;
    if (maxv == fr) {
        out.h = 60.0f * std::fmod(((fg - fb) / delta), 6.0f);
    } else if (maxv == fg) {
        out.h = 60.0f * (((fb - fr) / delta) + 2.0f);
    } else {
        out.h = 60.0f * (((fr - fg) / delta) + 4.0f);
    }
    out.h = normalize_hue(out.h);
    return out;
}

static void hsv_to_rgb(float h, float s, float v, uint8_t *r, uint8_t *g, uint8_t *b) {
    float c = v * s;
    float hh = normalize_hue(h) / 60.0f;
    float x = c * (1.0f - std::fabs(std::fmod(hh, 2.0f) - 1.0f));
    float m = v - c;
    float r1 = 0.0f;
    float g1 = 0.0f;
    float b1 = 0.0f;
    if (hh < 1.0f) {
        r1 = c; g1 = x; b1 = 0.0f;
    } else if (hh < 2.0f) {
        r1 = x; g1 = c; b1 = 0.0f;
    } else if (hh < 3.0f) {
        r1 = 0.0f; g1 = c; b1 = x;
    } else if (hh < 4.0f) {
        r1 = 0.0f; g1 = x; b1 = c;
    } else if (hh < 5.0f) {
        r1 = x; g1 = 0.0f; b1 = c;
    } else {
        r1 = c; g1 = 0.0f; b1 = x;
    }
    *r = static_cast<uint8_t>(std::round((r1 + m) * 255.0f));
    *g = static_cast<uint8_t>(std::round((g1 + m) * 255.0f));
    *b = static_cast<uint8_t>(std::round((b1 + m) * 255.0f));
}

static void hue_rotate_inplace(std::vector<uint8_t> &colors, float hue_offset) {
    if (colors.empty()) return;
    for (size_t idx = 0; idx + 2 < colors.size(); idx += 3) {
        HsvColor hsv = rgb_to_hsv(colors[idx], colors[idx + 1], colors[idx + 2]);
        uint8_t r = 0, g = 0, b = 0;
        hsv_to_rgb(hsv.h + hue_offset, hsv.s, hsv.v, &r, &g, &b);
        colors[idx] = r;
        colors[idx + 1] = g;
        colors[idx + 2] = b;
    }
}

static std::vector<HsvColor> build_palette_hues(const std::vector<uint8_t> &colors) {
    std::vector<HsvColor> out;
    size_t color_count = colors.size() / 3;
    out.reserve(color_count);
    for (size_t i = 0; i < color_count; ++i) {
        size_t idx = i * 3;
        out.push_back(rgb_to_hsv(colors[idx], colors[idx + 1], colors[idx + 2]));
    }
    return out;
}

static std::vector<uint8_t> build_hue_gradient_strip(const std::vector<HsvColor> &hues,
                                                     uint16_t count,
                                                     float hue_offset,
                                                     float brightness_scale) {
    size_t color_count = hues.size();
    if (color_count < 2 || count == 0) return {};
    std::vector<uint8_t> out;
    out.resize(static_cast<size_t>(count) * 3);
    uint32_t segments = static_cast<uint32_t>(color_count - 1);
    for (uint16_t i = 0; i < count; ++i) {
        uint32_t pos = (count > 1)
            ? (static_cast<uint32_t>(i) * segments * 256) / (count - 1)
            : 0;
        size_t idx = static_cast<size_t>(pos >> 8);
        uint32_t t = pos & 0xFF;
        if (idx >= color_count - 1) {
            idx = color_count - 2;
            t = 255;
        }
        float frac = static_cast<float>(t) / 255.0f;
        const HsvColor &a = hues[idx];
        const HsvColor &b = hues[idx + 1];
        float h = hue_lerp(a.h, b.h, frac);
        float s = a.s + (b.s - a.s) * frac;
        float v = a.v + (b.v - a.v) * frac;
        uint8_t r = 0, g = 0, bch = 0;
        hsv_to_rgb(h + hue_offset, s, v * brightness_scale, &r, &g, &bch);
        size_t dst = static_cast<size_t>(i) * 3;
        out[dst] = r;
        out[dst + 1] = g;
        out[dst + 2] = bch;
    }
    return out;
}

static std::vector<HsvColor> build_hue_gradient_hues(const std::vector<HsvColor> &hues,
                                                     uint16_t count,
                                                     float hue_offset) {
    size_t color_count = hues.size();
    if (color_count < 2 || count == 0) return {};
    std::vector<HsvColor> out;
    out.resize(static_cast<size_t>(count));
    uint32_t segments = static_cast<uint32_t>(color_count - 1);
    for (uint16_t i = 0; i < count; ++i) {
        uint32_t pos = (count > 1)
            ? (static_cast<uint32_t>(i) * segments * 256) / (count - 1)
            : 0;
        size_t idx = static_cast<size_t>(pos >> 8);
        uint32_t t = pos & 0xFF;
        if (idx >= color_count - 1) {
            idx = color_count - 2;
            t = 255;
        }
        float frac = static_cast<float>(t) / 255.0f;
        const HsvColor &a = hues[idx];
        const HsvColor &b = hues[idx + 1];
        HsvColor outc = {};
        outc.h = normalize_hue(hue_lerp(a.h, b.h, frac) + hue_offset);
        outc.s = a.s + (b.s - a.s) * frac;
        outc.v = a.v + (b.v - a.v) * frac;
        out[i] = outc;
    }
    return out;
}

static void apply_brightness(std::vector<uint8_t> &colors, uint8_t brightness) {
    if (brightness > 100) brightness = 100;
    for (size_t i = 0; i + 2 < colors.size(); i += 3) {
        colors[i] = light_scale_level(colors[i], brightness);
        colors[i + 1] = light_scale_level(colors[i + 1], brightness);
        colors[i + 2] = light_scale_level(colors[i + 2], brightness);
    }
}

static bool light_palette_list_from_nvs(std::vector<PaletteItem> &out, bool *sanitized_out = nullptr) {
    out.clear();
    if (sanitized_out) {
        *sanitized_out = false;
    }
    nvs_handle_t handle;
    if (nvs_open(kLightPaletteNamespace, NVS_READONLY, &handle) != ESP_OK) {
        return false;
    }
    size_t required = 0;
    esp_err_t err = nvs_get_str(handle, kLightPaletteKeyList, nullptr, &required);
    if (err != ESP_OK || required == 0 || required > 4096) {
        nvs_close(handle);
        return false;
    }
    std::string value(required, '\0');
    err = nvs_get_str(handle, kLightPaletteKeyList, value.data(), &required);
    nvs_close(handle);
    if (err != ESP_OK) {
        return false;
    }
    if (!value.empty() && value.back() == '\0') {
        value.pop_back();
    }
    cJSON *root = cJSON_Parse(value.c_str());
    if (!root || !cJSON_IsArray(root)) {
        if (root) cJSON_Delete(root);
        return false;
    }
    cJSON *item = nullptr;
    const size_t kMaxPaletteCount = 8;
    cJSON_ArrayForEach(item, root) {
        if (out.size() >= kMaxPaletteCount) {
            if (sanitized_out) *sanitized_out = true;
            break;
        }
        if (!cJSON_IsObject(item)) continue;
        cJSON *nameItem = cJSON_GetObjectItem(item, "name");
        cJSON *colorsItem = cJSON_GetObjectItem(item, "colors");
        if (!cJSON_IsString(nameItem) || !nameItem->valuestring || !cJSON_IsArray(colorsItem)) continue;
        PaletteItem palette;
        palette.name = sanitize_palette_name(nameItem->valuestring);
        if (palette.name.empty()) {
            if (sanitized_out) *sanitized_out = true;
            continue;
        }
        cJSON *colorItem = nullptr;
        cJSON_ArrayForEach(colorItem, colorsItem) {
            if (!cJSON_IsObject(colorItem)) continue;
            cJSON *rItem = cJSON_GetObjectItem(colorItem, "r");
            cJSON *gItem = cJSON_GetObjectItem(colorItem, "g");
            cJSON *bItem = cJSON_GetObjectItem(colorItem, "b");
            if (!cJSON_IsNumber(rItem) || !cJSON_IsNumber(gItem) || !cJSON_IsNumber(bItem)) continue;
            int r = rItem->valueint;
            int g = gItem->valueint;
            int b = bItem->valueint;
            if (r < 0 || r > 255 || g < 0 || g > 255 || b < 0 || b > 255) continue;
            palette.colors.push_back(static_cast<uint8_t>(r));
            palette.colors.push_back(static_cast<uint8_t>(g));
            palette.colors.push_back(static_cast<uint8_t>(b));
        }
        if (!is_default_palette_name(palette.name)) {
            if (sanitized_out) *sanitized_out = true;
            continue;
        }
        if (palette.colors.size() >= 6) {
            out.push_back(std::move(palette));
            if (sanitized_out && palette.name != nameItem->valuestring) {
                *sanitized_out = true;
            }
        } else if (sanitized_out) {
            *sanitized_out = true;
        }
    }
    bool incomplete = out.size() < kMaxPaletteCount;
    cJSON_Delete(root);
    if (incomplete) {
        std::vector<PaletteItem> defaults;
        light_palette_defaults(defaults);
        for (const auto &palette : defaults) {
            if (out.size() >= kMaxPaletteCount) break;
            bool found = false;
            for (const auto &existing : out) {
                if (existing.name == palette.name) {
                    found = true;
                    break;
                }
            }
            if (!found) {
                out.push_back(palette);
            }
        }
        if (sanitized_out) *sanitized_out = true;
    }
    return !out.empty();
}

static bool light_palette_list_to_nvs(const std::vector<PaletteItem> &palettes) {
    cJSON *root = cJSON_CreateArray();
    for (const auto &palette : palettes) {
        if (palette.name.empty() || palette.colors.size() < 6) continue;
        cJSON *item = cJSON_CreateObject();
        cJSON_AddStringToObject(item, "name", palette.name.c_str());
        cJSON *colors = cJSON_AddArrayToObject(item, "colors");
        for (size_t i = 0; i + 2 < palette.colors.size(); i += 3) {
            cJSON *color = cJSON_CreateObject();
            cJSON_AddNumberToObject(color, "r", palette.colors[i]);
            cJSON_AddNumberToObject(color, "g", palette.colors[i + 1]);
            cJSON_AddNumberToObject(color, "b", palette.colors[i + 2]);
            cJSON_AddItemToArray(colors, color);
        }
        cJSON_AddItemToArray(root, item);
    }
    char *jsonStr = cJSON_PrintUnformatted(root);
    cJSON_Delete(root);
    if (!jsonStr) return false;
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLightPaletteNamespace, NVS_READWRITE, &handle);
    if (err != ESP_OK) {
        free(jsonStr);
        return false;
    }
    err = nvs_set_str(handle, kLightPaletteKeyList, jsonStr);
    if (err == ESP_OK) {
        nvs_commit(handle);
    }
    nvs_close(handle);
    free(jsonStr);
    return err == ESP_OK;
}

static std::string normalize_effect_mode(const char *mode) {
    if (!mode || mode[0] == '\0') return "loop";
    std::string value = mode;
    std::transform(value.begin(), value.end(), value.begin(), ::tolower);
    if (value == "loop") return "loop";
    return "once";
}

static std::string normalize_pattern_style(const char *style) {
    if (!style || style[0] == '\0') return "stripes";
    std::string value = style;
    std::transform(value.begin(), value.end(), value.begin(), ::tolower);
    if (value == "blocks") return "blocks";
    if (value == "mirror") return "mirror";
    return "stripes";
}

static DigitalEffectDirection parse_effect_direction(const char *direction) {
    if (!direction || direction[0] == '\0') return DigitalEffectDirection::PingPong;
    std::string value = direction;
    std::transform(value.begin(), value.end(), value.begin(), ::tolower);
    if (value == "pingpong" || value == "ping-pong") return DigitalEffectDirection::PingPong;
    if (value == "reverse") return DigitalEffectDirection::Reverse;
    return DigitalEffectDirection::Forward;
}

static const char *digital_output_mode_str(DigitalOutputMode mode) {
    switch (mode) {
    case DigitalOutputMode::Solid:
        return "solid";
    case DigitalOutputMode::Gradient:
        return "gradient";
    case DigitalOutputMode::Pattern:
        return "pattern";
    case DigitalOutputMode::Scroll:
        return "scroll";
    case DigitalOutputMode::Morph:
        return "morph";
    case DigitalOutputMode::Sweep:
        return "sweep";
    case DigitalOutputMode::Effect:
        return "effect";
    default:
        break;
    }
    return "solid";
}

static DigitalOutputMode parse_digital_output_mode(const char *mode) {
    if (!mode) return DigitalOutputMode::Solid;
    std::string value = normalize_scene_mode(mode);
    if (value == "gradient") return DigitalOutputMode::Gradient;
    if (value == "pattern" || value == "palette") return DigitalOutputMode::Pattern;
    if (value == "scroll") return DigitalOutputMode::Scroll;
    if (value == "morph") return DigitalOutputMode::Morph;
    if (value == "sweep") return DigitalOutputMode::Sweep;
    if (value == "effect") return DigitalOutputMode::Effect;
    return DigitalOutputMode::Solid;
}

static const char *digital_direction_str(DigitalEffectDirection direction) {
    switch (direction) {
    case DigitalEffectDirection::PingPong:
        return "pingpong";
    case DigitalEffectDirection::Reverse:
        return "reverse";
    case DigitalEffectDirection::Forward:
    default:
        break;
    }
    return "forward";
}

static void log_digital_request(httpd_req_t *req, const char *name, const char *source) {
    if (!req || !name) return;
    char ua[96] = {0};
    char ip[48] = {0};
    if (httpd_req_get_hdr_value_str(req, "User-Agent", ua, sizeof(ua)) != ESP_OK) {
        ua[0] = '\0';
    }
    int sock = httpd_req_to_sockfd(req);
    if (sock >= 0) {
        struct sockaddr_storage addr;
        socklen_t addr_len = sizeof(addr);
        if (getpeername(sock, (struct sockaddr *)&addr, &addr_len) == 0) {
            if (addr.ss_family == AF_INET) {
                struct sockaddr_in *a4 = (struct sockaddr_in *)&addr;
                inet_ntop(AF_INET, &a4->sin_addr, ip, sizeof(ip));
            } else if (addr.ss_family == AF_INET6) {
                struct sockaddr_in6 *a6 = (struct sockaddr_in6 *)&addr;
                inet_ntop(AF_INET6, &a6->sin6_addr, ip, sizeof(ip));
            }
        }
    }
    if (source && source[0] && ua[0] && ip[0]) {
        ESP_LOGI(TAG, "Digital %s request (src=%s ua=%s ip=%s)", name, source, ua, ip);
    } else if (source && source[0] && ip[0]) {
        ESP_LOGI(TAG, "Digital %s request (src=%s ip=%s)", name, source, ip);
    } else if (source && source[0] && ua[0]) {
        ESP_LOGI(TAG, "Digital %s request (src=%s ua=%s)", name, source, ua);
    } else if (source && source[0]) {
        ESP_LOGI(TAG, "Digital %s request (src=%s)", name, source);
    } else if (ua[0] && ip[0]) {
        ESP_LOGI(TAG, "Digital %s request (ua=%s ip=%s)", name, ua, ip);
    } else if (ua[0]) {
        ESP_LOGI(TAG, "Digital %s request (ua=%s)", name, ua);
    } else if (ip[0]) {
        ESP_LOGI(TAG, "Digital %s request (ip=%s)", name, ip);
    } else {
        ESP_LOGI(TAG, "Digital %s request", name);
    }
}

static void log_light_request(httpd_req_t *req, const char *name, const char *source) {
    char ua[96] = {0};
    char ip[48] = {0};
    if (httpd_req_get_hdr_value_str(req, "User-Agent", ua, sizeof(ua)) != ESP_OK) {
        ua[0] = '\0';
    }
    int sock = httpd_req_to_sockfd(req);
    if (sock >= 0) {
        struct sockaddr_storage addr;
        socklen_t addr_len = sizeof(addr);
        if (getpeername(sock, (struct sockaddr *)&addr, &addr_len) == 0) {
            if (addr.ss_family == AF_INET) {
                struct sockaddr_in *a4 = (struct sockaddr_in *)&addr;
                inet_ntop(AF_INET, &a4->sin_addr, ip, sizeof(ip));
            } else if (addr.ss_family == AF_INET6) {
                struct sockaddr_in6 *a6 = (struct sockaddr_in6 *)&addr;
                inet_ntop(AF_INET6, &a6->sin6_addr, ip, sizeof(ip));
            }
        }
    }
    if (source && source[0] && ua[0] && ip[0]) {
        ESP_LOGI(TAG, "Light %s request (src=%s ua=%s ip=%s)", name, source, ua, ip);
    } else if (source && source[0] && ip[0]) {
        ESP_LOGI(TAG, "Light %s request (src=%s ip=%s)", name, source, ip);
    } else if (source && source[0] && ua[0]) {
        ESP_LOGI(TAG, "Light %s request (src=%s ua=%s)", name, source, ua);
    } else if (source && source[0]) {
        ESP_LOGI(TAG, "Light %s request (src=%s)", name, source);
    } else if (ua[0] && ip[0]) {
        ESP_LOGI(TAG, "Light %s request (ua=%s ip=%s)", name, ua, ip);
    } else if (ua[0]) {
        ESP_LOGI(TAG, "Light %s request (ua=%s)", name, ua);
    } else if (ip[0]) {
        ESP_LOGI(TAG, "Light %s request (ip=%s)", name, ip);
    } else {
        ESP_LOGI(TAG, "Light %s request", name);
    }
}

static DigitalEffectConfig copy_digital_effect_cfg() {
    DigitalEffectConfig cfg;
    portENTER_CRITICAL(&s_digital_effect_mux);
    cfg = s_digital_effect_cfg;
    portEXIT_CRITICAL(&s_digital_effect_mux);
    return cfg;
}

static void update_digital_effect_cfg(const DigitalEffectConfig &cfg) {
    portENTER_CRITICAL(&s_digital_effect_mux);
    s_digital_effect_cfg = cfg;
    portEXIT_CRITICAL(&s_digital_effect_mux);
}

static void set_digital_palette_effect_colors(const std::vector<uint8_t> &colors) {
    portENTER_CRITICAL(&s_digital_effect_mux);
    s_digital_palette_effect_colors = colors;
    portEXIT_CRITICAL(&s_digital_effect_mux);
    if (!s_digital_palette_name.empty()) {
        size_t color_count = colors.size() / 3;
        ESP_LOGI(TAG, "Digital palette colors set name=%s colors=%u",
                 s_digital_palette_name.c_str(), static_cast<unsigned>(color_count));
    }
}

static std::vector<uint8_t> copy_digital_palette_effect_colors(uint8_t brightness) {
    std::vector<uint8_t> colors;
    portENTER_CRITICAL(&s_digital_effect_mux);
    colors = s_digital_palette_effect_colors;
    portEXIT_CRITICAL(&s_digital_effect_mux);
    apply_brightness(colors, brightness);
    return colors;
}

static std::vector<uint8_t> copy_digital_palette_effect_colors_raw() {
    std::vector<uint8_t> colors;
    portENTER_CRITICAL(&s_digital_effect_mux);
    colors = s_digital_palette_effect_colors;
    portEXIT_CRITICAL(&s_digital_effect_mux);
    return colors;
}

static bool stop_digital_effect_task() {
    if (!s_digital_effect_task) {
        addressable_led_set_effect_active(false);
        return true;
    }
    addressable_led_set_abort(true);
    addressable_led_bump_epoch();
    s_digital_effect_stop = true;
    uint32_t spins = 0;
    while (s_digital_effect_task && spins < 50) {
        vTaskDelay(pdMS_TO_TICKS(20));
        spins++;
    }
    if (s_digital_effect_task) {
        ESP_LOGW(TAG, "Digital effect task did not stop in time");
        return false;
    }
    addressable_led_set_abort(false);
    addressable_led_set_effect_active(false);
    return true;
}


// Added "SweepState* sweep_state = nullptr" so it's optional for other effects
static bool run_digital_effect_once(const DigitalEffectConfig& cfg, bool reverse, SweepState* sweep_state) {
    switch (cfg.type) {
    case DigitalEffectType::Chase:
        return addressable_led_chase_dir(cfg.r, cfg.g, cfg.b, cfg.count, cfg.steps, cfg.delay_ms, reverse);
    case DigitalEffectType::Wipe:
        return addressable_led_wipe_dir(cfg.r, cfg.g, cfg.b, cfg.count, cfg.delay_ms, reverse);
    case DigitalEffectType::Pulse:
        return addressable_led_pulse(cfg.r, cfg.g, cfg.b, cfg.count, cfg.steps, cfg.delay_ms);
    case DigitalEffectType::Rainbow:
        return addressable_led_rainbow_dir(cfg.count, cfg.steps, cfg.delay_ms, cfg.brightness, reverse);
    case DigitalEffectType::Palette: {
        std::vector<uint8_t> base = copy_digital_palette_effect_colors(cfg.brightness);
        size_t color_count = base.size() / 3;
        if (color_count < 2) return false;
        uint16_t steps = cfg.steps ? cfg.steps : cfg.count;
        if (steps == 0 || steps > 600) steps = cfg.count;
        std::vector<uint8_t> colors;
        colors.resize(base.size());
        TickType_t last_wake = xTaskGetTickCount();
        for (uint16_t step = 0; step < steps && !s_digital_effect_stop; ++step) {
            size_t shift = (color_count > 0) ? (step % color_count) : 0;
            if (reverse && shift) {
                shift = color_count - shift;
            }
            for (size_t i = 0; i < color_count; ++i) {
                size_t src = (i + shift) % color_count;
                size_t src_idx = src * 3;
                size_t dst_idx = i * 3;
                colors[dst_idx] = base[src_idx];
                colors[dst_idx + 1] = base[src_idx + 1];
                colors[dst_idx + 2] = base[src_idx + 2];
            }
            if (!addressable_led_fill_palette(colors.data(), color_count, cfg.count)) {
                return false;
            }
            if (cfg.delay_ms > 0) {
                vTaskDelayUntil(&last_wake, pdMS_TO_TICKS(cfg.delay_ms));
            }
        }
        return !s_digital_effect_stop;
    }
    case DigitalEffectType::Scroll: {
        std::vector<uint8_t> base = copy_digital_palette_effect_colors_raw();
        size_t color_count = base.size() / 3;
        if (color_count < 2) return false;
        if (cfg.count == 0) return false;
        std::vector<HsvColor> hues = build_palette_hues(base);
        float brightness_scale = (cfg.brightness > 100 ? 100.0f : static_cast<float>(cfg.brightness)) / 100.0f;
        std::vector<uint8_t> gradient = build_hue_gradient_strip(hues, cfg.count, 0.0f, brightness_scale);
        if (gradient.size() < static_cast<size_t>(cfg.count) * 3) return false;
        std::vector<uint8_t> frame;
        frame.resize(gradient.size());
        uint16_t steps = cfg.steps ? cfg.steps : cfg.count;
        if (steps == 0 || steps > 600) steps = cfg.count;
        TickType_t last_wake = xTaskGetTickCount();
        for (uint16_t step = 0; step < steps && !s_digital_effect_stop; ++step) {
            uint16_t offset = (cfg.count > 0) ? (step % cfg.count) : 0;
            if (reverse && offset) {
                offset = cfg.count - offset;
            }
            for (uint16_t i = 0; i < cfg.count; ++i) {
                uint16_t src = static_cast<uint16_t>((i + offset) % cfg.count);
                size_t src_idx = static_cast<size_t>(src) * 3;
                size_t dst_idx = static_cast<size_t>(i) * 3;
                frame[dst_idx] = gradient[src_idx];
                frame[dst_idx + 1] = gradient[src_idx + 1];
                frame[dst_idx + 2] = gradient[src_idx + 2];
            }
            if (!addressable_led_fill_palette(frame.data(), cfg.count, cfg.count)) {
                return false;
            }
            if (cfg.delay_ms > 0) {
                vTaskDelayUntil(&last_wake, pdMS_TO_TICKS(cfg.delay_ms));
            }
        }
        return !s_digital_effect_stop;
    }
    case DigitalEffectType::Morph: {
        std::vector<uint8_t> base = copy_digital_palette_effect_colors_raw();
        size_t color_count = base.size() / 3;
        if (color_count < 2) return false;
        std::vector<HsvColor> hues = build_palette_hues(base);
        float brightness_scale = (cfg.brightness > 100 ? 100.0f : static_cast<float>(cfg.brightness)) / 100.0f;
        uint16_t steps = cfg.steps ? cfg.steps : 60;
        if (steps == 0 || steps > 600) steps = 60;
        uint16_t total_steps = static_cast<uint16_t>(steps * color_count);
        TickType_t last_wake = xTaskGetTickCount();
        for (uint16_t step = 0; step < total_steps && !s_digital_effect_stop; ++step) {
            size_t seg = step / steps;
            uint16_t seg_step = step % steps;
            if (reverse) {
                seg = (color_count - 1) - (seg % color_count);
            }
            size_t next = (seg + 1) % color_count;
            float frac = (steps > 1) ? (static_cast<float>(seg_step) / static_cast<float>(steps - 1)) : 1.0f;
            const HsvColor &a = hues[seg];
            const HsvColor &b = hues[next];
            float h = hue_lerp(a.h, b.h, frac);
            float s = a.s + (b.s - a.s) * frac;
            float v = (a.v + (b.v - a.v) * frac) * brightness_scale;
            uint8_t r = 0, g = 0, bch = 0;
            hsv_to_rgb(h, s, v, &r, &g, &bch);
            if (!addressable_led_fill_strip(r, g, bch, cfg.count)) {
                return false;
            }
            if (cfg.delay_ms > 0) {
                vTaskDelayUntil(&last_wake, pdMS_TO_TICKS(cfg.delay_ms));
            }
        }
        return !s_digital_effect_stop;
    }    
    
    case DigitalEffectType::Sweep: {
        if (!sweep_state) return false;

        auto& colors = sweep_state->colors;
        auto& master_colors = sweep_state->master_colors;
        auto& frame_colors = sweep_state->frame_colors; // <--- Use persistent buffer
        auto& last_base = sweep_state->last_base;
        auto& last_cfg = sweep_state->last_cfg;
        auto& current_rotation_angle = sweep_state->current_rotation_angle;
        bool& initialized = sweep_state->initialized;

        // 1. CONFIG & REBUILD LOGIC
        std::vector<uint8_t> base = copy_digital_palette_effect_colors_raw();
        
        bool heavy_change = !initialized || 
                            (base != last_base) || 
                            (cfg.count != last_cfg.count) || 
                            (cfg.steps != last_cfg.steps);
        
        bool light_change = (cfg.brightness != last_cfg.brightness);

        if (heavy_change) {
            size_t color_count = base.size() / 3;
            if (color_count < 2) return false;
            if (cfg.count == 0) return false;

            std::vector<HsvColor> hues = build_palette_hues(base);
            master_colors = build_hue_gradient_strip(hues, cfg.count, 0.0f, 1.0f);
            
            if (master_colors.size() < static_cast<size_t>(cfg.count) * 3) return false;
            
            // Pre-allocate the frame buffer ONCE to avoid malloc in the loop
            frame_colors.resize(master_colors.size()); 
            
            last_base = base;
        }

        if (heavy_change || light_change) {
            colors = master_colors;
            if (cfg.brightness < 100) {
                uint32_t b_scale = (cfg.brightness * 255) / 100;
                for (auto& c : colors) c = (c * b_scale) >> 8; 
            }
            last_cfg = cfg;
            initialized = true;
        }

        // 2. TIME-BASED ANIMATION
        uint16_t total_steps = cfg.steps ? cfg.steps : cfg.count;
        if (total_steps == 0) total_steps = cfg.count;
        
        float duration_ms = (float)total_steps * (float)cfg.delay_ms;
        if (duration_ms == 0) duration_ms = 1000.0f;
        float degrees_per_ms = 360.0f / duration_ms;

        int64_t last_time_us = esp_timer_get_time();
        
        for (uint16_t step = 0; step < total_steps && !s_digital_effect_stop; ++step) {
            
            if (frame_colors.size() != colors.size()) frame_colors.resize(colors.size());
            // raw copy (bytes)
            memcpy(frame_colors.data(), colors.data(), colors.size());

            
            if (current_rotation_angle != 0.0f) {
                 hue_rotate_inplace(frame_colors, current_rotation_angle);
            }
            
            if (!addressable_led_fill_palette(frame_colors.data(), cfg.count, cfg.count)) {
                return false;
            }

            // B. Wait
            if (cfg.delay_ms > 0) {
                vTaskDelay(pdMS_TO_TICKS(cfg.delay_ms));
            }

            // C. Delta Time Logic
            int64_t now_us = esp_timer_get_time();
            float elapsed_ms = (float)(now_us - last_time_us) / 1000.0f;
            last_time_us = now_us;

            float move_amount = degrees_per_ms * elapsed_ms;

            if (!reverse) current_rotation_angle += move_amount;
            else current_rotation_angle -= move_amount;

            while (current_rotation_angle >= 360.0f) current_rotation_angle -= 360.0f;
            while (current_rotation_angle < 0.0f) current_rotation_angle += 360.0f;
        }
        
        return !s_digital_effect_stop;
    }
    

    default:
        break;
    }
    return false;
}

static void digital_effect_task(void *pv) {
    DigitalEffectDirection lastDirection = DigitalEffectDirection::Forward;
    bool reverse = false;

    SweepState sweep_state;
    while (!s_digital_effect_stop) {
        DigitalEffectConfig cfg = copy_digital_effect_cfg();
        if (cfg.direction != lastDirection) {
            lastDirection = cfg.direction;
            reverse = (lastDirection == DigitalEffectDirection::Reverse);
        }
        bool pingpong = (lastDirection == DigitalEffectDirection::PingPong);
        run_digital_effect_once(cfg, reverse, &sweep_state);
        if (!cfg.loop || s_digital_effect_stop) break;
        if (pingpong) {
            reverse = !reverse;
        }
    }
    s_digital_effect_task = nullptr;
    vTaskDelete(nullptr);
}

static bool start_digital_effect_task(const DigitalEffectConfig &cfg) {
    addressable_led_set_abort(false);
    addressable_led_set_effect_active(true);
    update_digital_effect_cfg(cfg);
    s_digital_effect_stop = false;

// --- CHANGE IS HERE ---
    // 1. Stack: Increased to 8192 (Safety for vectors/math)
    // 2. Priority: Increased from 4 to 15 (Beats HTTP/Logging tasks)
    // 3. Core: Kept at 1 (App Core)
    BaseType_t ok = xTaskCreatePinnedToCore(digital_effect_task, "digital_fx", 8192, nullptr, 15, &s_digital_effect_task, 1);
    // ----------------------
    return ok == pdPASS;
}

static const LightWiringPreset kLightWiringPresets[] = {
    { "2wire-dim", "2-wire Dimmable (single)", "V+ / CH1", 1, "single" },
    { "2wire-cct-tied", "2-wire CCT (tied warm/cool)", "V+ / CH1 (CW+WW)", 1, "single" },
    { "3wire-cct", "3-wire CCT (warm + cool)", "V+ / CH1 (CW) / CH2 (WW)", 2, "cct" },
    { "4wire-rgb", "4-wire RGB", "V+ / CH1 (R) / CH2 (G) / CH3 (B)", 3, "rgb" },
    { "5wire-rgbw", "5-wire RGBW", "V+ / CH1 (R) / CH2 (G) / CH3 (B) / CH4 (W)", 4, "rgbw" },
    { "6wire-rgbcw", "6-wire RGB + CW + WW", "V+ / CH1 (R) / CH2 (G) / CH3 (B) / CH4 (CW) / CH5 (WW)", 5, "rgbcw" },
    { "digital-strip", "Digital Addressable Strip", "5V / DATA / GND", 1, "digital" },
    { "generic-6ch", "Generic multi-channel (5 outputs)", "V+ / CH1 / CH2 / CH3 / CH4 / CH5", 5, "multi-channel" }
};
static const LightWiringPreset *light_find_wiring_preset(const char *type) {
    if (!type || type[0] == '\0') return nullptr;
    for (const auto &preset : kLightWiringPresets) {
        if (strcmp(preset.type, type) == 0) {
            return &preset;
        }
    }
    return nullptr;
}

static std::string light_wiring_type_from_nvs(bool *configured_out = nullptr) {
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLightWiringNamespace, NVS_READONLY, &handle);
    if (err != ESP_OK) {
        if (configured_out) *configured_out = false;
        return "";
    }
    size_t required_size = 0;
    err = nvs_get_str(handle, kLightWiringKeyType, nullptr, &required_size);
    if (err != ESP_OK || required_size == 0 || required_size > 64) {
        nvs_close(handle);
        if (configured_out) *configured_out = false;
        return "";
    }
    std::string value(required_size, '\0');
    err = nvs_get_str(handle, kLightWiringKeyType, value.data(), &required_size);
    nvs_close(handle);
    if (err != ESP_OK) {
        if (configured_out) *configured_out = false;
        return "";
    }
    if (!value.empty() && value.back() == '\0') {
        value.pop_back();
    }
    if (value.empty()) {
        if (configured_out) *configured_out = false;
        return "";
    }
    if (configured_out) *configured_out = true;
    return value;
}

static void light_wiring_type_to_nvs(const char *type) {
    if (!type || type[0] == '\0') return;
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLightWiringNamespace, NVS_READWRITE, &handle);
    if (err != ESP_OK) {
        ESP_LOGW(TAG, "NVS open failed for light wiring: %s", esp_err_to_name(err));
        return;
    }
    err = nvs_set_str(handle, kLightWiringKeyType, type);
    if (err == ESP_OK) {
        nvs_commit(handle);
    }
    nvs_close(handle);
}

static std::string light_wiring_order_from_nvs(bool *configured_out = nullptr) {
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLightWiringNamespace, NVS_READONLY, &handle);
    if (err != ESP_OK) {
        if (configured_out) *configured_out = false;
        return "";
    }
    size_t required_size = 0;
    err = nvs_get_str(handle, kLightWiringKeyOrder, nullptr, &required_size);
    if (err != ESP_OK || required_size == 0 || required_size > 16) {
        nvs_close(handle);
        if (configured_out) *configured_out = false;
        return "";
    }
    std::string value(required_size, '\0');
    err = nvs_get_str(handle, kLightWiringKeyOrder, value.data(), &required_size);
    nvs_close(handle);
    if (err != ESP_OK) {
        if (configured_out) *configured_out = false;
        return "";
    }
    if (!value.empty() && value.back() == '\0') {
        value.pop_back();
    }
    if (value.empty()) {
        if (configured_out) *configured_out = false;
        return "";
    }
    if (configured_out) *configured_out = true;
    return value;
}

static void light_wiring_order_to_nvs(const char *order) {
    if (!order || order[0] == '\0') return;
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLightWiringNamespace, NVS_READWRITE, &handle);
    if (err != ESP_OK) {
        ESP_LOGW(TAG, "NVS open failed for light wiring order: %s", esp_err_to_name(err));
        return;
    }
    err = nvs_set_str(handle, kLightWiringKeyOrder, order);
    if (err == ESP_OK) {
        nvs_commit(handle);
    }
    nvs_close(handle);
}

static uint16_t light_wiring_count_from_nvs(bool *configured_out = nullptr) {
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLightWiringNamespace, NVS_READONLY, &handle);
    if (err != ESP_OK) {
        if (configured_out) *configured_out = false;
        return 0;
    }
    uint16_t count = 0;
    err = nvs_get_u16(handle, kLightWiringKeyCount, &count);
    nvs_close(handle);
    if (err != ESP_OK || count == 0) {
        if (configured_out) *configured_out = false;
        return 0;
    }
    if (configured_out) *configured_out = true;
    return count;
}

static void light_wiring_count_to_nvs(uint16_t count) {
    if (count == 0) return;
    nvs_handle_t handle;
    esp_err_t err = nvs_open(kLightWiringNamespace, NVS_READWRITE, &handle);
    if (err != ESP_OK) {
        ESP_LOGW(TAG, "NVS open failed for light wiring count: %s", esp_err_to_name(err));
        return;
    }
    err = nvs_set_u16(handle, kLightWiringKeyCount, count);
    if (err == ESP_OK) {
        nvs_commit(handle);
    }
    nvs_close(handle);
}

static std::string normalize_wiring_order(const char *order) {
    if (!order || order[0] == '\0') return "";
    std::string value = order;
    std::transform(value.begin(), value.end(), value.begin(), ::toupper);
    if (value == "RGB" || value == "GRB") {
        return value;
    }
    return "";
}

// Static URI handler definitions (must outlive httpd_start)
static const httpd_uri_t URI_IDX    = { .uri = "/",            .method = HTTP_GET,  .handler = file_server_handler, .user_ctx = NULL };
static const httpd_uri_t URI_INDEX  = { .uri = "/index.html",  .method = HTTP_GET,  .handler = file_server_handler, .user_ctx = NULL };
static const httpd_uri_t URI_APP    = { .uri = "/app",         .method = HTTP_GET,  .handler = file_server_handler, .user_ctx = NULL };
static const httpd_uri_t URI_STYLE  = { .uri = "/style.css",   .method = HTTP_GET,  .handler = file_server_handler, .user_ctx = NULL };
static const httpd_uri_t URI_JS     = { .uri = "/app.js",      .method = HTTP_GET,  .handler = file_server_handler, .user_ctx = NULL };
static const httpd_uri_t URI_VIS    = { .uri = "/bed-visualizer.js", .method = HTTP_GET, .handler = file_server_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LOOKS  = { .uri = "/bed-looks.js", .method = HTTP_GET, .handler = file_server_handler, .user_ctx = NULL };
static const httpd_uri_t URI_ICON   = { .uri = "/favicon.png", .method = HTTP_GET,  .handler = file_server_handler, .user_ctx = NULL };
static const httpd_uri_t URI_FAVICO = { .uri = "/favicon.ico", .method = HTTP_GET,  .handler = file_server_handler, .user_ctx = NULL };
static const httpd_uri_t URI_SW     = { .uri = "/sw.js", .method = HTTP_GET, .handler = file_server_handler, .user_ctx = NULL };
static const httpd_uri_t URI_BRAND  = { .uri = "/branding.json", .method = HTTP_GET, .handler = file_server_handler, .user_ctx = NULL };
static const httpd_uri_t URI_CMD    = { .uri = "/rpc/Bed.Command", .method = HTTP_POST, .handler = rpc_command_handler, .user_ctx = NULL };
static const httpd_uri_t URI_STATUS = { .uri = "/rpc/Bed.Status",  .method = HTTP_POST, .handler = rpc_status_handler,  .user_ctx = NULL };
static const httpd_uri_t URI_EVENTS = { .uri = "/rpc/Events", .method = HTTP_GET, .handler = rpc_events_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_CMD = { .uri = "/rpc/Light.Command", .method = HTTP_POST, .handler = light_command_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_STATUS = { .uri = "/rpc/Light.Status", .method = HTTP_POST, .handler = light_status_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_MIGRATE = { .uri = "/rpc/Light.Migrate", .method = HTTP_POST, .handler = light_migrate_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_BRIGHTNESS_GET = { .uri = "/rpc/Light.Brightness", .method = HTTP_GET, .handler = light_brightness_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_BRIGHTNESS_SET = { .uri = "/rpc/Light.Brightness", .method = HTTP_POST, .handler = light_brightness_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_WIRING_GET = { .uri = "/rpc/Light.Wiring", .method = HTTP_GET, .handler = light_wiring_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_WIRING_SET = { .uri = "/rpc/Light.Wiring", .method = HTTP_POST, .handler = light_wiring_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_RGB = { .uri = "/rpc/Light.Rgb", .method = HTTP_POST, .handler = light_rgb_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_RGB_TEST = { .uri = "/rpc/Light.RgbTest", .method = HTTP_POST, .handler = light_rgb_test_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_DIGITAL_TEST = { .uri = "/rpc/Light.DigitalTest", .method = HTTP_POST, .handler = light_digital_test_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_DIGITAL_CHASE = { .uri = "/rpc/Light.DigitalChase", .method = HTTP_POST, .handler = light_digital_chase_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_DIGITAL_WIPE = { .uri = "/rpc/Light.DigitalWipe", .method = HTTP_POST, .handler = light_digital_wipe_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_DIGITAL_PULSE = { .uri = "/rpc/Light.DigitalPulse", .method = HTTP_POST, .handler = light_digital_pulse_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_DIGITAL_RAINBOW = { .uri = "/rpc/Light.DigitalRainbow", .method = HTTP_POST, .handler = light_digital_rainbow_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_DIGITAL_STOP = { .uri = "/rpc/Light.DigitalStop", .method = HTTP_POST, .handler = light_digital_stop_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_DIGITAL_PALETTE_GET = { .uri = "/rpc/Light.DigitalPalette", .method = HTTP_GET, .handler = light_digital_palette_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_DIGITAL_PALETTE_SET = { .uri = "/rpc/Light.DigitalPalette", .method = HTTP_POST, .handler = light_digital_palette_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_DIGITAL_PALETTE_EFFECT = { .uri = "/rpc/Light.DigitalPaletteEffect", .method = HTTP_POST, .handler = light_digital_palette_effect_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_DIGITAL_GRADIENT = { .uri = "/rpc/Light.DigitalGradient", .method = HTTP_POST, .handler = light_digital_gradient_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_DIGITAL_SCROLL = { .uri = "/rpc/Light.DigitalScroll", .method = HTTP_POST, .handler = light_digital_scroll_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_DIGITAL_MORPH = { .uri = "/rpc/Light.DigitalMorph", .method = HTTP_POST, .handler = light_digital_morph_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_DIGITAL_SWEEP = { .uri = "/rpc/Light.DigitalSweep", .method = HTTP_POST, .handler = light_digital_sweep_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_DIGITAL_PRESET_GET = { .uri = "/rpc/Light.DigitalPreset", .method = HTTP_GET, .handler = light_digital_preset_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_DIGITAL_PRESET_SET = { .uri = "/rpc/Light.DigitalPreset", .method = HTTP_POST, .handler = light_digital_preset_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_PRESET_GET = { .uri = "/rpc/Light.Preset", .method = HTTP_GET, .handler = light_preset_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LIGHT_PRESET_SET = { .uri = "/rpc/Light.Preset", .method = HTTP_POST, .handler = light_preset_handler, .user_ctx = NULL };
static const httpd_uri_t URI_BED_STATUS_DISABLED = { .uri = "/rpc/Bed.Status", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"bed" };
static const httpd_uri_t URI_BED_CMD_DISABLED = { .uri = "/rpc/Bed.Command", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"bed" };
static const httpd_uri_t URI_LIGHT_STATUS_DISABLED = { .uri = "/rpc/Light.Status", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_CMD_DISABLED = { .uri = "/rpc/Light.Command", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_MIGRATE_DISABLED = { .uri = "/rpc/Light.Migrate", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_BRIGHTNESS_DISABLED = { .uri = "/rpc/Light.Brightness", .method = HTTP_GET, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_BRIGHTNESS_DISABLED_POST = { .uri = "/rpc/Light.Brightness", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_WIRING_DISABLED = { .uri = "/rpc/Light.Wiring", .method = HTTP_GET, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_WIRING_DISABLED_POST = { .uri = "/rpc/Light.Wiring", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_RGB_DISABLED = { .uri = "/rpc/Light.Rgb", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_RGB_TEST_DISABLED = { .uri = "/rpc/Light.RgbTest", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_DIGITAL_TEST_DISABLED = { .uri = "/rpc/Light.DigitalTest", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_DIGITAL_CHASE_DISABLED = { .uri = "/rpc/Light.DigitalChase", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_DIGITAL_WIPE_DISABLED = { .uri = "/rpc/Light.DigitalWipe", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_DIGITAL_PULSE_DISABLED = { .uri = "/rpc/Light.DigitalPulse", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_DIGITAL_RAINBOW_DISABLED = { .uri = "/rpc/Light.DigitalRainbow", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_DIGITAL_STOP_DISABLED = { .uri = "/rpc/Light.DigitalStop", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_DIGITAL_PALETTE_DISABLED_GET = { .uri = "/rpc/Light.DigitalPalette", .method = HTTP_GET, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_DIGITAL_PALETTE_DISABLED = { .uri = "/rpc/Light.DigitalPalette", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_DIGITAL_PALETTE_EFFECT_DISABLED = { .uri = "/rpc/Light.DigitalPaletteEffect", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_DIGITAL_GRADIENT_DISABLED = { .uri = "/rpc/Light.DigitalGradient", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_DIGITAL_SCROLL_DISABLED = { .uri = "/rpc/Light.DigitalScroll", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_DIGITAL_MORPH_DISABLED = { .uri = "/rpc/Light.DigitalMorph", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_DIGITAL_SWEEP_DISABLED = { .uri = "/rpc/Light.DigitalSweep", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_DIGITAL_PRESET_DISABLED_GET = { .uri = "/rpc/Light.DigitalPreset", .method = HTTP_GET, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_DIGITAL_PRESET_DISABLED = { .uri = "/rpc/Light.DigitalPreset", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_PRESET_DISABLED = { .uri = "/rpc/Light.Preset", .method = HTTP_GET, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_LIGHT_PRESET_DISABLED_POST = { .uri = "/rpc/Light.Preset", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"light" };
static const httpd_uri_t URI_TRAY_STATUS_DISABLED = { .uri = "/rpc/Tray.Status", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"tray" };
static const httpd_uri_t URI_CURTAIN_STATUS_DISABLED = { .uri = "/rpc/Curtains.Status", .method = HTTP_POST, .handler = role_disabled_handler, .user_ctx = (void*)"curtains" };
static const httpd_uri_t URI_LEGACY_STATUS = { .uri = "/status", .method = HTTP_GET, .handler = legacy_status_handler, .user_ctx = NULL };
static const httpd_uri_t URI_CLOSE_AP = { .uri = "/close_ap", .method = HTTP_POST, .handler = close_ap_handler, .user_ctx = NULL };
#ifdef CONFIG_APP_ROLE_WATERING
static esp_err_t watering_handler(httpd_req_t *req) {
    add_cors(req);
    httpd_resp_set_hdr(req, "Cache-Control", "no-store");
    watering::Status state;
    if (req->method == HTTP_POST) {
        char body[64];
        if (req->content_len == 0 || req->content_len >= sizeof(body))
            return httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Expected on or off command");
        size_t used = 0;
        while (used < req->content_len) {
            int n = httpd_req_recv(req, body + used, req->content_len - used);
            if (n <= 0) return ESP_FAIL;
            used += n;
        }
        body[used] = 0;
        cJSON *json = cJSON_ParseWithOpts(body, nullptr, true);
        const cJSON *cmd = cJSON_GetObjectItemCaseSensitive(json, "cmd");
        bool on = cJSON_IsString(cmd) && strcmp(cmd->valuestring, "on") == 0;
        bool off = cJSON_IsString(cmd) && strcmp(cmd->valuestring, "off") == 0;
        cJSON_Delete(json);
        if (!on && !off) return httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Unknown pump command");
        state = watering::command(on);
    } else {
        state = watering::status();
    }
    char response[112];
    snprintf(response, sizeof(response),
             "{\"running\":%s,\"elapsed_s\":%u,\"max_run_s\":%u,\"simulated\":true}",
             state.running ? "true" : "false", state.elapsedSeconds, watering::maxRunSeconds);
    httpd_resp_set_type(req, "application/json");
    return httpd_resp_sendstr(req, response);
}
static const httpd_uri_t URI_PUMP_STATUS = { .uri = "/rpc/Watering.Status", .method = HTTP_GET, .handler = watering_handler };
static const httpd_uri_t URI_PUMP_COMMAND = { .uri = "/rpc/Watering.Command", .method = HTTP_POST, .handler = watering_handler };
#endif
static const httpd_uri_t URI_OTA = { .uri = "/rpc/Bed.OTA", .method = HTTP_POST, .handler = ota_upload_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LOG = { .uri = "/rpc/Bed.Log", .method = HTTP_POST, .handler = log_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LOG_SETTINGS = { .uri = "/rpc/Log.Settings", .method = HTTP_POST, .handler = log_settings_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LOG_GET = { .uri = "/rpc/Log.Get", .method = HTTP_GET, .handler = log_get_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LOG_CLEANUP = { .uri = "/rpc/Log.Cleanup", .method = HTTP_POST, .handler = log_cleanup_handler, .user_ctx = NULL };
static const httpd_uri_t URI_LOG_STATS = { .uri = "/rpc/Log.Stats", .method = HTTP_GET, .handler = log_stats_handler, .user_ctx = NULL };
static const httpd_uri_t URI_PEER_DISCOVER = { .uri = "/rpc/Peer.Discover", .method = HTTP_GET, .handler = peer_discover_handler, .user_ctx = NULL };
static const httpd_uri_t URI_PEER_LOOKUP = { .uri = "/rpc/Peer.Lookup", .method = HTTP_GET, .handler = peer_lookup_handler, .user_ctx = NULL };
static const httpd_uri_t URI_DEVICE_INFO = { .uri = "/rpc/Device.Info", .method = HTTP_GET, .handler = device_info_handler, .user_ctx = NULL };
static const httpd_uri_t URI_SYSTEM_ROLE = { .uri = "/rpc/System.Role", .method = HTTP_GET, .handler = system_role_handler, .user_ctx = NULL };
static const httpd_uri_t URI_SYSTEM_LABELS_GET = { .uri = "/rpc/System.Labels", .method = HTTP_GET, .handler = system_labels_handler, .user_ctx = NULL };
static const httpd_uri_t URI_SYSTEM_LABELS_SET = { .uri = "/rpc/System.Labels", .method = HTTP_POST, .handler = system_labels_handler, .user_ctx = NULL };
static const httpd_uri_t URI_OPTIONS_ALL = { .uri = "/*", .method = HTTP_OPTIONS, .handler = options_cors_handler, .user_ctx = NULL };
static const httpd_uri_t URI_OPTIONS_BED_CMD = { .uri = "/rpc/Bed.Command", .method = HTTP_OPTIONS, .handler = options_cors_handler, .user_ctx = NULL };
static const httpd_uri_t URI_OPTIONS_BED_STATUS = { .uri = "/rpc/Bed.Status", .method = HTTP_OPTIONS, .handler = options_cors_handler, .user_ctx = NULL };
static const httpd_uri_t URI_OPTIONS_LIGHT_CMD = { .uri = "/rpc/Light.Command", .method = HTTP_OPTIONS, .handler = options_cors_handler, .user_ctx = NULL };
static const httpd_uri_t URI_OPTIONS_LIGHT_STATUS = { .uri = "/rpc/Light.Status", .method = HTTP_OPTIONS, .handler = options_cors_handler, .user_ctx = NULL };
static const httpd_uri_t URI_OPTIONS_LIGHT_MIGRATE = { .uri = "/rpc/Light.Migrate", .method = HTTP_OPTIONS, .handler = options_cors_handler, .user_ctx = NULL };
static const httpd_uri_t URI_OPTIONS_LIGHT_RGB = { .uri = "/rpc/Light.Rgb", .method = HTTP_OPTIONS, .handler = options_cors_handler, .user_ctx = NULL };
static const httpd_uri_t URI_OPTIONS_LIGHT_RGB_TEST = { .uri = "/rpc/Light.RgbTest", .method = HTTP_OPTIONS, .handler = options_cors_handler, .user_ctx = NULL };
static const httpd_uri_t URI_OPTIONS_LIGHT_DIGITAL_TEST = { .uri = "/rpc/Light.DigitalTest", .method = HTTP_OPTIONS, .handler = options_cors_handler, .user_ctx = NULL };
static const httpd_uri_t URI_OPTIONS_LIGHT_DIGITAL_CHASE = { .uri = "/rpc/Light.DigitalChase", .method = HTTP_OPTIONS, .handler = options_cors_handler, .user_ctx = NULL };
static const httpd_uri_t URI_OPTIONS_LIGHT_DIGITAL_WIPE = { .uri = "/rpc/Light.DigitalWipe", .method = HTTP_OPTIONS, .handler = options_cors_handler, .user_ctx = NULL };
static const httpd_uri_t URI_OPTIONS_LIGHT_DIGITAL_PULSE = { .uri = "/rpc/Light.DigitalPulse", .method = HTTP_OPTIONS, .handler = options_cors_handler, .user_ctx = NULL };
static const httpd_uri_t URI_OPTIONS_LIGHT_DIGITAL_RAINBOW = { .uri = "/rpc/Light.DigitalRainbow", .method = HTTP_OPTIONS, .handler = options_cors_handler, .user_ctx = NULL };
static const httpd_uri_t URI_OPTIONS_LIGHT_DIGITAL_STOP = { .uri = "/rpc/Light.DigitalStop", .method = HTTP_OPTIONS, .handler = options_cors_handler, .user_ctx = NULL };
static const httpd_uri_t URI_OPTIONS_LIGHT_DIGITAL_PALETTE = { .uri = "/rpc/Light.DigitalPalette", .method = HTTP_OPTIONS, .handler = options_cors_handler, .user_ctx = NULL };
static const httpd_uri_t URI_OPTIONS_LIGHT_DIGITAL_PALETTE_EFFECT = { .uri = "/rpc/Light.DigitalPaletteEffect", .method = HTTP_OPTIONS, .handler = options_cors_handler, .user_ctx = NULL };
static const httpd_uri_t URI_OPTIONS_LIGHT_DIGITAL_GRADIENT = { .uri = "/rpc/Light.DigitalGradient", .method = HTTP_OPTIONS, .handler = options_cors_handler, .user_ctx = NULL };
static const httpd_uri_t URI_OPTIONS_LIGHT_DIGITAL_SWEEP = { .uri = "/rpc/Light.DigitalSweep", .method = HTTP_OPTIONS, .handler = options_cors_handler, .user_ctx = NULL };
static const httpd_uri_t URI_OPTIONS_LIGHT_DIGITAL_PRESET = { .uri = "/rpc/Light.DigitalPreset", .method = HTTP_OPTIONS, .handler = options_cors_handler, .user_ctx = NULL };
static const httpd_uri_t URI_OPTIONS_LIGHT_PRESET = { .uri = "/rpc/Light.Preset", .method = HTTP_OPTIONS, .handler = options_cors_handler, .user_ctx = NULL };

// A new firmware is on trial until it has joined Wi-Fi and its web page is up.
static bool update_on_trial() {
    esp_ota_img_states_t state;
    return esp_ota_get_state_partition(esp_ota_get_running_partition(), &state) == ESP_OK &&
           (state == ESP_OTA_IMG_NEW || state == ESP_OTA_IMG_PENDING_VERIFY);
}

static void onProvisioned(const char* sta_ip) {
    ESP_LOGI(TAG, "Provisioning complete. STA IP: %s", sta_ip ? sta_ip : "unknown");
    if (s_instance) {
        ESP_LOGI(TAG, "Client connected via STA, starting main services");
#if APP_ROLE_LIGHT
        uint8_t last_on = 0;
        bool has_last_on = light_last_on_from_nvs(&last_on);
        uint8_t saved_brightness = light_brightness_from_nvs();
        bool saved_state = light_state_from_nvs();
        ESP_LOGI(TAG, "Light NVS (online) last_on=%s %u brightness=%u", has_last_on ? "yes" : "no", last_on, saved_brightness);
        if (s_light_initialized) {
            uint8_t restore = has_last_on ? last_on : saved_brightness;
            if (saved_state && restore > 0) {
                light_set_brightness(restore, false);
            }
        }
        if (light_is_digital_mode()) {
            light_restore_digital_state();
        }
#endif
        s_instance->startSntp();
        s_instance->startMdns();
        if (s_instance->startWebServer() && update_on_trial()) {
            ESP_LOGI(TAG, "The new firmware works. Keeping it.");
            esp_ota_mark_app_valid_cancel_rollback();
        }
        homeapi::startSharing();
    }
}

// Forward declarations for HTTP handlers
static esp_err_t file_server_handler(httpd_req_t *req) {
    add_cors(req);
    char path[64];
    const char *uri = req->uri;
    const char *q = strchr(uri, '?');
    size_t plen = q ? (size_t)(q - uri) : strlen(uri);
    if (plen >= sizeof(path)) plen = sizeof(path) - 1;
    memcpy(path, uri, plen);
    path[plen] = '\0';
    struct EmbeddedAsset {
        const char* path;
        const unsigned char* start;
        const unsigned char* end;
        const char* ctype;
    };
    static const EmbeddedAsset assets[] = {
        { "/", _binary_index_html_gz_start, _binary_index_html_gz_end, "text/html" },
        { "/index.html", _binary_index_html_gz_start, _binary_index_html_gz_end, "text/html" },
        { "/app", _binary_index_html_gz_start, _binary_index_html_gz_end, "text/html" },
        { "/style.css", _binary_style_css_gz_start, _binary_style_css_gz_end, "text/css" },
        { "/app.js", _binary_app_js_gz_start, _binary_app_js_gz_end, "application/javascript" },
        { "/bed-visualizer.js", _binary_bed_visualizer_js_gz_start, _binary_bed_visualizer_js_gz_end, "application/javascript" },
        { "/bed-looks.js", _binary_bed_looks_js_gz_start, _binary_bed_looks_js_gz_end, "application/javascript" },
        { "/favicon.png", _binary_favicon_png_gz_start, _binary_favicon_png_gz_end, "image/png" },
        { "/favicon.ico", _binary_favicon_png_gz_start, _binary_favicon_png_gz_end, "image/png" },
        { "/sw.js", _binary_sw_js_gz_start, _binary_sw_js_gz_end, "application/javascript" },
        { "/branding.json", _binary_branding_json_gz_start, _binary_branding_json_gz_end, "application/json" },
    };

    const EmbeddedAsset* found = nullptr;
    for (auto &a : assets) {
        if (strcmp(path, a.path) == 0) { found = &a; break; }
    }
    if (!found) {
        httpd_resp_send_404(req);
        return ESP_FAIL;
    }

    httpd_resp_set_type(req, found->ctype);
    httpd_resp_set_hdr(req, "Content-Encoding", "gzip");
    httpd_resp_set_hdr(req, "Cache-Control", "no-cache, no-store, must-revalidate");

    size_t len = found->end - found->start;
    return httpd_resp_send(req, (const char*)found->start, len);
}

// Light control
static void light_apply_state(bool on) {
    if (light_use_rgb_controls()) {
        uint8_t prev_brightness = s_light_brightness;
        if (light_is_pwm_rgb_mode() && light_rgb_init() != ESP_OK) return;
        if (light_is_digital_mode()) {
            stop_digital_effect_task();
            s_digital_effect_name.clear();
            s_digital_palette_name.clear();
            addressable_led_set_effect_active(false);
        }
        if (on) {
            if (prev_brightness == 0) {
                uint8_t last_on = 0;
                if (light_last_on_from_nvs(&last_on)) {
                    s_light_brightness = last_on;
                } else {
                    s_light_brightness = 100;
                }
            }
            s_light_state = true;
            if (light_is_digital_mode() && light_restore_digital_state()) {
                light_state_to_nvs(s_light_state);
                light_brightness_to_nvs(s_light_brightness);
                if (s_light_brightness > 0) {
                    light_last_on_to_nvs(s_light_brightness);
                }
                return;
            }
            s_digital_output_mode = DigitalOutputMode::Solid;
            if (s_light_rgb[0] == 0 && s_light_rgb[1] == 0 && s_light_rgb[2] == 0) {
                s_light_rgb[0] = 100;
                s_light_rgb[1] = 100;
                s_light_rgb[2] = 100;
            }
        } else {
            s_light_state = false;
            if (light_is_digital_mode()) {
                s_digital_output_mode = DigitalOutputMode::Solid;
                s_light_rgb[0] = 0;
                s_light_rgb[1] = 0;
                s_light_rgb[2] = 0;
            }
        }
        light_rgb_apply_outputs();
        light_state_to_nvs(s_light_state);
        light_brightness_to_nvs(s_light_brightness);
        if (s_light_state && s_light_brightness > 0) {
            light_last_on_to_nvs(s_light_brightness);
        } else if (!s_light_state && prev_brightness > 0) {
            light_last_on_to_nvs(prev_brightness);
        }
        return;
    }
    if (!s_light_initialized) return;
    uint8_t prev_brightness = s_light.getBrightness();
    if (on && prev_brightness == 0) {
        uint8_t last_on = 0;
        if (light_last_on_from_nvs(&last_on)) {
            s_light.setLastNonzeroBrightness(last_on);
        }
    }
    s_light.setState(on);
    s_light_state = s_light.getState();
    s_light_brightness = s_light.getBrightness();
    light_state_to_nvs(s_light_state);
    light_brightness_to_nvs(s_light_brightness);
    if (s_light_state && s_light_brightness > 0) {
        light_last_on_to_nvs(s_light_brightness);
    } else if (!s_light_state && prev_brightness > 0) {
        light_last_on_to_nvs(prev_brightness);
        s_light.setLastNonzeroBrightness(prev_brightness);
    }
}

static void light_status_add_json(cJSON *res) {
    cJSON_AddNumberToObject(res, "light_status_version", 2);
    cJSON_AddStringToObject(res, "state", s_light_state ? "on" : "off");
    cJSON_AddNumberToObject(res, "gpio", light_use_rgb_controls() ? -1 : LIGHT_GPIO);
    cJSON_AddNumberToObject(res, "brightness", s_light_brightness);
    light_add_rgb_json(res);

    LightDigitalStateSnapshot snap = {};
    bool has_saved = s_light_digital_state_cached;
    if (has_saved) {
        snap = s_light_digital_state_cache;
    } else if (light_digital_state_from_nvs(&snap)) {
        s_light_digital_state_cache = snap;
        s_light_digital_state_cached = true;
        has_saved = true;
    }
    cJSON_AddBoolToObject(res, "digital_state_saved", has_saved);
    if (s_light_digital_state_saved_ms > 0) {
        cJSON_AddNumberToObject(res, "digital_state_saved_ms", s_light_digital_state_saved_ms);
    }
    if (has_saved) {
        cJSON *state = cJSON_CreateObject();
        cJSON_AddStringToObject(state, "mode", snap.mode);
        if (snap.effect[0]) {
            cJSON_AddStringToObject(state, "effect", snap.effect);
        }
        if (snap.palette[0]) {
            cJSON_AddStringToObject(state, "palette", snap.palette);
        }
        if (snap.pattern_style[0]) {
            cJSON_AddStringToObject(state, "pattern_style", snap.pattern_style);
        }
        if (snap.effect_mode[0]) {
            cJSON_AddStringToObject(state, "effect_mode", snap.effect_mode);
        }
        if (snap.effect_dir[0]) {
            cJSON_AddStringToObject(state, "effect_direction", snap.effect_dir);
        }
        cJSON_AddNumberToObject(state, "r", snap.r);
        cJSON_AddNumberToObject(state, "g", snap.g);
        cJSON_AddNumberToObject(state, "b", snap.b);
        cJSON_AddNumberToObject(state, "brightness", s_light_brightness);
        if (snap.count > 0) {
            cJSON_AddNumberToObject(state, "count", snap.count);
        }
        cJSON_AddItemToObject(res, "digital_state", state);
    }

    if (light_is_digital_mode()) {
        cJSON_AddStringToObject(res, "digital_mode", digital_output_mode_str(s_digital_output_mode));
        if (s_digital_output_mode == DigitalOutputMode::Effect && !s_digital_effect_name.empty()) {
            cJSON_AddStringToObject(res, "effect", s_digital_effect_name.c_str());
            cJSON_AddStringToObject(res, "effect_mode", s_digital_effect_cfg.loop ? "loop" : "once");
            cJSON_AddStringToObject(res, "effect_direction", digital_direction_str(s_digital_effect_cfg.direction));
        }
        if ((s_digital_output_mode == DigitalOutputMode::Pattern ||
             s_digital_output_mode == DigitalOutputMode::Gradient ||
             s_digital_output_mode == DigitalOutputMode::Scroll ||
             s_digital_output_mode == DigitalOutputMode::Morph ||
             s_digital_output_mode == DigitalOutputMode::Sweep ||
             (s_digital_output_mode == DigitalOutputMode::Effect && s_digital_effect_name == "palette")) &&
            !s_digital_palette_name.empty()) {
            cJSON_AddStringToObject(res, "palette", s_digital_palette_name.c_str());
        }
        if (s_digital_output_mode == DigitalOutputMode::Pattern && !s_digital_pattern_style.empty()) {
            cJSON_AddStringToObject(res, "pattern_style", s_digital_pattern_style.c_str());
        }
    }
}

static esp_err_t light_command_handler(httpd_req_t *req) {
    add_cors(req);
#if !APP_ROLE_LIGHT
    return role_disabled_handler(req);
#else
    char buf[128] = {0};
    int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
    if (ret > 0) buf[ret] = '\0';
    cJSON *root = cJSON_Parse(buf);
    if (!root) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad JSON");
        return ESP_FAIL;
    }
    cJSON *sourceItem = cJSON_GetObjectItem(root, "source");
    std::string sourceValue = (cJSON_IsString(sourceItem) && sourceItem->valuestring) ? sourceItem->valuestring : "";
    const char *sourceStr = sourceValue.empty() ? "unknown" : sourceValue.c_str();
    log_light_request(req, "Command", sourceStr);
    cJSON *cmd = cJSON_GetObjectItem(root, "cmd");
    if (cJSON_IsString(cmd) && cmd->valuestring) {
        std::string s = cmd->valuestring;
        std::transform(s.begin(), s.end(), s.begin(), ::toupper);
        if (s == "ON") {
            light_apply_state(true);
            status_led_override(0, 140, 0, 180); // green
        } else if (s == "OFF") {
            light_apply_state(false);
            status_led_override(140, 0, 0, 180); // red
        } else if (s == "TOGGLE") {
            light_apply_state(!s_light_state);
            if (s_light_state) {
                status_led_override(0, 140, 0, 180);
            } else {
                status_led_override(140, 0, 0, 180);
            }
        }
    }
    cJSON_Delete(root);

    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", "ok");
    light_status_add_json(res);
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
#endif
}

static esp_err_t light_status_handler(httpd_req_t *req) {
    add_cors(req);
#if !APP_ROLE_LIGHT
    return role_disabled_handler(req);
#else
    char buf[128] = {0};
    int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
    if (ret > 0) buf[ret] = '\0';
    std::string sourceValue;
    if (ret > 0) {
        cJSON *root = cJSON_Parse(buf);
        if (root) {
            cJSON *sourceItem = cJSON_GetObjectItem(root, "source");
            if (cJSON_IsString(sourceItem) && sourceItem->valuestring) {
                sourceValue = sourceItem->valuestring;
            }
            cJSON_Delete(root);
        }
    }
    const char *sourceStr = sourceValue.empty() ? "unknown" : sourceValue.c_str();
    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", "ok");
    light_status_add_json(res);
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
#endif
}

static esp_err_t light_migrate_handler(httpd_req_t *req) {
    add_cors(req);
#if !APP_ROLE_LIGHT
    return role_disabled_handler(req);
#else
    std::string sourceValue;
    if (req->content_len > 0) {
        char buf[128] = {0};
        int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
        if (ret > 0) {
            buf[ret] = '\0';
            cJSON *root = cJSON_Parse(buf);
            if (root) {
                cJSON *sourceItem = cJSON_GetObjectItem(root, "source");
                if (cJSON_IsString(sourceItem) && sourceItem->valuestring) {
                    sourceValue = sourceItem->valuestring;
                }
                cJSON_Delete(root);
            }
        }
    }
    const char *sourceStr = sourceValue.empty() ? "unknown" : sourceValue.c_str();
    log_light_request(req, "Migrate", sourceStr);
    LightDigitalStateSnapshot snap = {};
    bool found = light_digital_state_from_nvs(&snap);
    bool migrated = false;
    if (found) {
        migrated = light_migrate_digital_effect_defaults(&snap);
    }
    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", "ok");
    cJSON_AddBoolToObject(res, "digital_state_found", found);
    cJSON_AddBoolToObject(res, "digital_state_migrated", migrated);
    if (found) {
        cJSON_AddStringToObject(res, "effect_mode", snap.effect_mode[0] ? snap.effect_mode : "");
        cJSON_AddStringToObject(res, "effect_direction", snap.effect_dir[0] ? snap.effect_dir : "");
    }
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
#endif
}

static esp_err_t light_brightness_handler(httpd_req_t *req) {
    add_cors(req);
#if !APP_ROLE_LIGHT
    return role_disabled_handler(req);
#else
    if (req->method == HTTP_POST) {
        char buf[128] = {0};
        int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
        if (ret > 0) buf[ret] = '\0';
        cJSON *root = cJSON_Parse(buf);
        if (!root) {
            httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad JSON");
            return ESP_FAIL;
        }
        cJSON *sourceItem = cJSON_GetObjectItem(root, "source");
        std::string sourceValue = (cJSON_IsString(sourceItem) && sourceItem->valuestring) ? sourceItem->valuestring : "";
        const char *sourceStr = sourceValue.empty() ? "unknown" : sourceValue.c_str();
        log_light_request(req, "Brightness", sourceStr);
        cJSON *val = cJSON_GetObjectItem(root, "brightness");
        if (cJSON_IsNumber(val)) {
            int level = val->valueint;
            if (level < 0) level = 0;
            if (level > 100) level = 100;
            uint8_t prev = s_light_brightness;
            light_set_brightness((uint8_t)level, true);
            if (light_is_digital_mode() && s_digital_effect_task &&
                s_digital_output_mode == DigitalOutputMode::Effect) {
                DigitalEffectConfig cfg = copy_digital_effect_cfg();
                cfg.brightness = light_gamma_percent(s_light_brightness);
                update_digital_effect_cfg(cfg);
            }
            if (!light_is_digital_mode()) {
                if (s_light_brightness > prev) {
                    status_led_override(150, 120, 0, 140); // yellow (warmer)
                } else if (s_light_brightness < prev) {
                    status_led_override(0, 120, 140, 140); // cyan (cooler)
                }
            }
        }
        cJSON_Delete(root);
    } else {
        log_light_request(req, "Brightness", "unknown");
    }

    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", "ok");
    cJSON_AddStringToObject(res, "state", s_light_state ? "on" : "off");
    cJSON_AddNumberToObject(res, "brightness", s_light_brightness);
    cJSON_AddNumberToObject(res, "gpio", light_use_rgb_controls() ? -1 : LIGHT_GPIO);
    light_add_rgb_json(res);
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
#endif
}

static esp_err_t light_rgb_handler(httpd_req_t *req) {
    add_cors(req);
#if !APP_ROLE_LIGHT
    return role_disabled_handler(req);
#else
    if (!light_use_rgb_controls()) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "RGB mode not active");
        return ESP_FAIL;
    }
    char buf[192] = {0};
    int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
    if (ret > 0) buf[ret] = '\0';
    ESP_LOGI(TAG, "Light.Rgb body: %s", ret > 0 ? buf : "(empty)");
    cJSON *root = cJSON_Parse(buf);
    if (!root) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad JSON");
        return ESP_FAIL;
    }
    cJSON *sourceItem = cJSON_GetObjectItem(root, "source");
    std::string sourceValue = (cJSON_IsString(sourceItem) && sourceItem->valuestring) ? sourceItem->valuestring : "";
    const char *sourceStr = sourceValue.empty() ? "unknown" : sourceValue.c_str();
    log_light_request(req, "Rgb", sourceStr);
    if (light_is_pwm_rgb_mode() && light_rgb_init() != ESP_OK) {
        cJSON_Delete(root);
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "RGB init failed");
        return ESP_FAIL;
    }
    if (light_is_digital_mode()) {
        s_digital_output_mode = DigitalOutputMode::Solid;
        stop_digital_effect_task();
        s_digital_effect_name.clear();
        addressable_led_set_effect_active(false);
    }
    bool updated = false;
    cJSON *rItem = cJSON_GetObjectItem(root, "r");
    cJSON *gItem = cJSON_GetObjectItem(root, "g");
    cJSON *bItem = cJSON_GetObjectItem(root, "b");
    cJSON *countItem = cJSON_GetObjectItem(root, "count");
    if (light_is_digital_mode() && cJSON_IsNumber(countItem)) {
        int count = countItem->valueint;
        if (count > 0 && count <= 600) {
            s_light_digital_count = static_cast<uint16_t>(count);
        }
    }
    if (cJSON_IsNumber(rItem)) { light_rgb_set_base(0, (uint8_t)rItem->valueint); updated = true; }
    if (cJSON_IsNumber(gItem)) { light_rgb_set_base(1, (uint8_t)gItem->valueint); updated = true; }
    if (cJSON_IsNumber(bItem)) { light_rgb_set_base(2, (uint8_t)bItem->valueint); updated = true; }
    cJSON_Delete(root);

    if (updated) {
        if (s_light_brightness == 0 && (s_light_rgb[0] || s_light_rgb[1] || s_light_rgb[2])) {
            s_light_brightness = 100;
        }
        s_light_state = (s_light_brightness > 0) && (s_light_rgb[0] || s_light_rgb[1] || s_light_rgb[2]);
        light_rgb_apply_outputs();
        light_state_to_nvs(s_light_state);
        light_brightness_to_nvs(s_light_brightness);
        if (s_light_state && s_light_brightness > 0) {
            light_last_on_to_nvs(s_light_brightness);
        }
        if (light_is_digital_mode()) {
            light_schedule_digital_state_persist();
        }
    }

    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", "ok");
    cJSON_AddStringToObject(res, "state", s_light_state ? "on" : "off");
    cJSON_AddNumberToObject(res, "brightness", s_light_brightness);
    light_add_rgb_json(res);
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
#endif
}

static esp_err_t light_rgb_test_handler(httpd_req_t *req) {
    add_cors(req);
#if !APP_ROLE_LIGHT
    return role_disabled_handler(req);
#else
    if (!light_is_pwm_rgb_mode()) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "RGB test not supported");
        return ESP_FAIL;
    }
    char buf[160] = {0};
    int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
    if (ret > 0) buf[ret] = '\0';
    cJSON *root = cJSON_Parse(buf);
    if (!root) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad JSON");
        return ESP_FAIL;
    }
    cJSON *sourceItem = cJSON_GetObjectItem(root, "source");
    std::string sourceValue = (cJSON_IsString(sourceItem) && sourceItem->valuestring) ? sourceItem->valuestring : "";
    const char *sourceStr = sourceValue.empty() ? "unknown" : sourceValue.c_str();
    log_light_request(req, "RgbTest", sourceStr);
    int channel = -1;
    cJSON *chItem = cJSON_GetObjectItem(root, "channel");
    cJSON *colorItem = cJSON_GetObjectItem(root, "color");
    if (cJSON_IsNumber(chItem)) {
        channel = chItem->valueint;
    } else if (cJSON_IsString(colorItem) && colorItem->valuestring) {
        std::string c = colorItem->valuestring;
        std::transform(c.begin(), c.end(), c.begin(), ::tolower);
        if (c == "r" || c == "red") channel = 0;
        else if (c == "g" || c == "green") channel = 1;
        else if (c == "b" || c == "blue") channel = 2;
    }
    cJSON *valItem = cJSON_GetObjectItem(root, "brightness");
    int level = cJSON_IsNumber(valItem) ? valItem->valueint : -1;
    cJSON_Delete(root);

    if (channel < 0 || channel > 2) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad channel");
        return ESP_FAIL;
    }
    if (level < 0 || level > 100) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad brightness");
        return ESP_FAIL;
    }
    esp_err_t err = light_rgb_init();
    if (err != ESP_OK) {
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "RGB init failed");
        return ESP_FAIL;
    }
    light_rgb_set_base(channel, (uint8_t)level);
    if (level > 0 && s_light_brightness == 0) {
        s_light_brightness = 100;
    }
    s_light_state = (s_light_brightness > 0) && (s_light_rgb[0] || s_light_rgb[1] || s_light_rgb[2]);
    light_rgb_apply_outputs();

    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", "ok");
    cJSON_AddNumberToObject(res, "channel", channel);
    cJSON_AddNumberToObject(res, "brightness", level);
    light_add_rgb_json(res);
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
#endif
}

static esp_err_t httpd_send_json_error(httpd_req_t *req, const char *status_line, const char *message) {
    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", "error");
    cJSON_AddStringToObject(res, "message", message ? message : "Error");
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_status(req, status_line);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_FAIL;
}

static esp_err_t light_digital_test_handler(httpd_req_t *req) {
    add_cors(req);
#if !APP_ROLE_LIGHT
    return role_disabled_handler(req);
#else
    s_digital_output_mode = DigitalOutputMode::Solid;
    if (!stop_digital_effect_task()) {
        return httpd_send_json_error(req, "500 Internal Server Error", "Digital effect busy");
    }
    s_digital_effect_name.clear();
    addressable_led_set_effect_active(false);
    char buf[160] = {0};
    int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
    if (ret > 0) buf[ret] = '\0';
    cJSON *root = cJSON_Parse(buf);
    if (!root) {
        return httpd_send_json_error(req, "400 Bad Request", "Bad JSON");
    }
    cJSON *sourceItem = cJSON_GetObjectItem(root, "source");
    cJSON *rItem = cJSON_GetObjectItem(root, "r");
    cJSON *gItem = cJSON_GetObjectItem(root, "g");
    cJSON *bItem = cJSON_GetObjectItem(root, "b");
    cJSON *countItem = cJSON_GetObjectItem(root, "count");
    std::string sourceValue = (cJSON_IsString(sourceItem) && sourceItem->valuestring) ? sourceItem->valuestring : "";
    int r = cJSON_IsNumber(rItem) ? rItem->valueint : 0;
    int g = cJSON_IsNumber(gItem) ? gItem->valueint : 0;
    int b = cJSON_IsNumber(bItem) ? bItem->valueint : 0;
    int count = cJSON_IsNumber(countItem) ? countItem->valueint : 90;
    const char *sourceStr = sourceValue.empty() ? "unknown" : sourceValue.c_str();
    log_digital_request(req, "test", sourceStr);
    cJSON_Delete(root);

    if (r < 0 || r > 255 || g < 0 || g > 255 || b < 0 || b > 255) {
        return httpd_send_json_error(req, "400 Bad Request", "Bad color");
    }
    if (count <= 0 || count > 600) {
        return httpd_send_json_error(req, "400 Bad Request", "Bad count");
    }
    s_light_digital_count = static_cast<uint16_t>(count);
    auto to_percent = [](int value) -> uint8_t {
        if (value < 0) value = 0;
        if (value > 255) value = 255;
        return static_cast<uint8_t>((value * 100 + 127) / 255);
    };
    s_light_rgb[0] = to_percent(r);
    s_light_rgb[1] = to_percent(g);
    s_light_rgb[2] = to_percent(b);
    if (s_light_brightness == 0 && (s_light_rgb[0] || s_light_rgb[1] || s_light_rgb[2])) {
        s_light_brightness = 100;
    }
    s_light_state = (s_light_brightness > 0) && (s_light_rgb[0] || s_light_rgb[1] || s_light_rgb[2]);
    uint8_t brightness = light_prepare_digital_effect();
    uint8_t sr = light_scale_level(static_cast<uint8_t>(r), brightness);
    uint8_t sg = light_scale_level(static_cast<uint8_t>(g), brightness);
    uint8_t sb = light_scale_level(static_cast<uint8_t>(b), brightness);
    if (!addressable_led_fill_strip(sr, sg, sb, static_cast<uint16_t>(count))) {
        return httpd_send_json_error(req, "500 Internal Server Error", "Digital test failed");
    }
    light_state_to_nvs(s_light_state);
    light_brightness_to_nvs(s_light_brightness);
    if (s_light_state && s_light_brightness > 0) {
        light_last_on_to_nvs(s_light_brightness);
    }
    light_schedule_digital_state_persist();

    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", "ok");
    cJSON_AddNumberToObject(res, "count", count);
    cJSON_AddNumberToObject(res, "r", r);
    cJSON_AddNumberToObject(res, "g", g);
    cJSON_AddNumberToObject(res, "b", b);
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
#endif
}

static esp_err_t light_digital_chase_handler(httpd_req_t *req) {
    add_cors(req);
#if !APP_ROLE_LIGHT
    return role_disabled_handler(req);
#else
    char buf[192] = {0};
    int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
    if (ret > 0) buf[ret] = '\0';
    s_digital_output_mode = DigitalOutputMode::Effect;
    s_digital_effect_name = "chase";
    ESP_LOGI(TAG, "Digital chase body: %s", ret > 0 ? buf : "(empty)");
    cJSON *root = cJSON_Parse(buf);
    if (!root) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad JSON");
        return ESP_FAIL;
    }
    cJSON *sourceItem = cJSON_GetObjectItem(root, "source");
    cJSON *rItem = cJSON_GetObjectItem(root, "r");
    cJSON *gItem = cJSON_GetObjectItem(root, "g");
    cJSON *bItem = cJSON_GetObjectItem(root, "b");
    cJSON *countItem = cJSON_GetObjectItem(root, "count");
    cJSON *stepsItem = cJSON_GetObjectItem(root, "steps");
    cJSON *delayItem = cJSON_GetObjectItem(root, "delay_ms");
    cJSON *modeItem = cJSON_GetObjectItem(root, "mode");
    cJSON *dirItem = cJSON_GetObjectItem(root, "direction");
    std::string sourceValue = (cJSON_IsString(sourceItem) && sourceItem->valuestring) ? sourceItem->valuestring : "";
    int r = cJSON_IsNumber(rItem) ? rItem->valueint : 0;
    int g = cJSON_IsNumber(gItem) ? gItem->valueint : 0;
    int b = cJSON_IsNumber(bItem) ? bItem->valueint : 0;
    int count = cJSON_IsNumber(countItem) ? countItem->valueint : 90;
    int steps = cJSON_IsNumber(stepsItem) ? stepsItem->valueint : count;
    int delay_ms = cJSON_IsNumber(delayItem) ? delayItem->valueint : 30;
    std::string modeValue = (cJSON_IsString(modeItem) && modeItem->valuestring) ? modeItem->valuestring : "";
    std::string dirValue = (cJSON_IsString(dirItem) && dirItem->valuestring) ? dirItem->valuestring : "";
    const char *sourceStr = sourceValue.empty() ? "unknown" : sourceValue.c_str();
    log_digital_request(req, "chase", sourceStr);
    cJSON_Delete(root);

    if (r < 0 || r > 255 || g < 0 || g > 255 || b < 0 || b > 255) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad color");
        return ESP_FAIL;
    }
    if (count <= 0 || count > 600) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad count");
        return ESP_FAIL;
    }
    if (steps <= 0 || steps > 600) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad steps");
        return ESP_FAIL;
    }
    if (delay_ms < 0 || delay_ms > 1000) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad delay");
        return ESP_FAIL;
    }
    s_light_digital_count = static_cast<uint16_t>(count);
    uint8_t brightness = light_prepare_digital_effect();
    uint8_t sr = light_scale_level(static_cast<uint8_t>(r), brightness);
    uint8_t sg = light_scale_level(static_cast<uint8_t>(g), brightness);
    uint8_t sb = light_scale_level(static_cast<uint8_t>(b), brightness);
    std::string mode = normalize_effect_mode(modeValue.c_str());
    DigitalEffectDirection direction = parse_effect_direction(dirValue.c_str());
    DigitalEffectConfig cfg = {};
    cfg.type = DigitalEffectType::Chase;
    cfg.direction = direction;
    cfg.loop = (mode == "loop");
    cfg.count = static_cast<uint16_t>(count);
    cfg.steps = static_cast<uint16_t>(steps);
    cfg.delay_ms = static_cast<uint16_t>(delay_ms);
    cfg.r = sr;
    cfg.g = sg;
    cfg.b = sb;
    ESP_LOGI(TAG, "Digital chase mode=%s dir=%s", mode.c_str(),
             direction == DigitalEffectDirection::PingPong ? "pingpong" :
             direction == DigitalEffectDirection::Reverse ? "reverse" : "forward");
    DigitalEffectConfig current = copy_digital_effect_cfg();
    bool hot_swap = (mode == "loop" && s_digital_effect_task && current.loop);
    if (hot_swap) {
        addressable_led_bump_epoch();
        update_digital_effect_cfg(cfg);
        cJSON *res = cJSON_CreateObject();
        cJSON_AddStringToObject(res, "status", "ok");
        cJSON_AddNumberToObject(res, "count", count);
        cJSON_AddNumberToObject(res, "steps", steps);
        cJSON_AddNumberToObject(res, "delay_ms", delay_ms);
        cJSON_AddNumberToObject(res, "r", r);
        cJSON_AddNumberToObject(res, "g", g);
        cJSON_AddNumberToObject(res, "b", b);
        cJSON_AddStringToObject(res, "mode", mode.c_str());
        cJSON_AddStringToObject(res, "direction", digital_direction_str(direction));
        char *jsonStr = cJSON_PrintUnformatted(res);
        httpd_resp_set_type(req, "application/json");
        httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
        free(jsonStr);
        cJSON_Delete(res);
        light_schedule_digital_state_persist();
        return ESP_OK;
    }
    if (!stop_digital_effect_task()) {
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital effect busy");
        return ESP_FAIL;
    }
    update_digital_effect_cfg(cfg);
    if (mode == "loop") {
        if (!start_digital_effect_task(cfg)) {
            httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital chase loop failed");
            return ESP_FAIL;
        }
        ESP_LOGI(TAG, "Digital chase loop started");
    } else {
        bool reverse = (direction == DigitalEffectDirection::Reverse);
        addressable_led_set_effect_active(true);
        bool ok = addressable_led_chase_dir(sr,
                                            sg,
                                            sb,
                                            static_cast<uint16_t>(count),
                                            static_cast<uint16_t>(steps),
                                            static_cast<uint16_t>(delay_ms),
                                            reverse);
        if (ok && direction == DigitalEffectDirection::PingPong) {
            ok = addressable_led_chase_dir(sr,
                                           sg,
                                           sb,
                                           static_cast<uint16_t>(count),
                                           static_cast<uint16_t>(steps),
                                           static_cast<uint16_t>(delay_ms),
                                           true);
        }
        addressable_led_set_effect_active(false);
        if (!ok) {
            httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital chase failed");
            return ESP_FAIL;
        }
    }
    light_schedule_digital_state_persist();

    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", "ok");
    cJSON_AddNumberToObject(res, "count", count);
    cJSON_AddNumberToObject(res, "steps", steps);
    cJSON_AddNumberToObject(res, "delay_ms", delay_ms);
    cJSON_AddNumberToObject(res, "r", r);
    cJSON_AddNumberToObject(res, "g", g);
    cJSON_AddNumberToObject(res, "b", b);
    cJSON_AddStringToObject(res, "mode", mode.c_str());
    cJSON_AddStringToObject(res, "direction", (direction == DigitalEffectDirection::PingPong) ? "pingpong" :
                                    (direction == DigitalEffectDirection::Reverse) ? "reverse" : "forward");
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
#endif
}

static esp_err_t light_digital_wipe_handler(httpd_req_t *req) {
    add_cors(req);
#if !APP_ROLE_LIGHT
    return role_disabled_handler(req);
#else
    char buf[192] = {0};
    int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
    if (ret > 0) buf[ret] = '\0';
    s_digital_output_mode = DigitalOutputMode::Effect;
    s_digital_effect_name = "wipe";
    ESP_LOGI(TAG, "Digital wipe body: %s", ret > 0 ? buf : "(empty)");
    cJSON *root = cJSON_Parse(buf);
    if (!root) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad JSON");
        return ESP_FAIL;
    }
    cJSON *sourceItem = cJSON_GetObjectItem(root, "source");
    cJSON *rItem = cJSON_GetObjectItem(root, "r");
    cJSON *gItem = cJSON_GetObjectItem(root, "g");
    cJSON *bItem = cJSON_GetObjectItem(root, "b");
    cJSON *countItem = cJSON_GetObjectItem(root, "count");
    cJSON *delayItem = cJSON_GetObjectItem(root, "delay_ms");
    cJSON *modeItem = cJSON_GetObjectItem(root, "mode");
    cJSON *dirItem = cJSON_GetObjectItem(root, "direction");
    std::string sourceValue = (cJSON_IsString(sourceItem) && sourceItem->valuestring) ? sourceItem->valuestring : "";
    int r = cJSON_IsNumber(rItem) ? rItem->valueint : 0;
    int g = cJSON_IsNumber(gItem) ? gItem->valueint : 0;
    int b = cJSON_IsNumber(bItem) ? bItem->valueint : 0;
    int count = cJSON_IsNumber(countItem) ? countItem->valueint : 90;
    int delay_ms = cJSON_IsNumber(delayItem) ? delayItem->valueint : 20;
    std::string modeValue = (cJSON_IsString(modeItem) && modeItem->valuestring) ? modeItem->valuestring : "";
    std::string dirValue = (cJSON_IsString(dirItem) && dirItem->valuestring) ? dirItem->valuestring : "";
    const char *sourceStr = sourceValue.empty() ? "unknown" : sourceValue.c_str();
    log_digital_request(req, "wipe", sourceStr);
    cJSON_Delete(root);

    if (r < 0 || r > 255 || g < 0 || g > 255 || b < 0 || b > 255) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad color");
        return ESP_FAIL;
    }
    if (count <= 0 || count > 600) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad count");
        return ESP_FAIL;
    }
    if (delay_ms < 0 || delay_ms > 1000) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad delay");
        return ESP_FAIL;
    }
    s_light_digital_count = static_cast<uint16_t>(count);
    uint8_t brightness = light_prepare_digital_effect();
    uint8_t sr = light_scale_level(static_cast<uint8_t>(r), brightness);
    uint8_t sg = light_scale_level(static_cast<uint8_t>(g), brightness);
    uint8_t sb = light_scale_level(static_cast<uint8_t>(b), brightness);
    std::string mode = normalize_effect_mode(modeValue.c_str());
    DigitalEffectDirection direction = parse_effect_direction(dirValue.c_str());
    DigitalEffectConfig cfg = {};
    cfg.type = DigitalEffectType::Wipe;
    cfg.direction = direction;
    cfg.loop = (mode == "loop");
    cfg.count = static_cast<uint16_t>(count);
    cfg.steps = static_cast<uint16_t>(count);
    cfg.delay_ms = static_cast<uint16_t>(delay_ms);
    cfg.r = sr;
    cfg.g = sg;
    cfg.b = sb;
    ESP_LOGI(TAG, "Digital wipe mode=%s dir=%s", mode.c_str(),
             direction == DigitalEffectDirection::PingPong ? "pingpong" :
             direction == DigitalEffectDirection::Reverse ? "reverse" : "forward");
    DigitalEffectConfig current = copy_digital_effect_cfg();
    bool hot_swap = (mode == "loop" && s_digital_effect_task && current.loop);
    if (hot_swap) {
        addressable_led_bump_epoch();
        update_digital_effect_cfg(cfg);
        cJSON *res = cJSON_CreateObject();
        cJSON_AddStringToObject(res, "status", "ok");
        cJSON_AddNumberToObject(res, "count", count);
        cJSON_AddNumberToObject(res, "delay_ms", delay_ms);
        cJSON_AddNumberToObject(res, "r", r);
        cJSON_AddNumberToObject(res, "g", g);
        cJSON_AddNumberToObject(res, "b", b);
        cJSON_AddStringToObject(res, "mode", mode.c_str());
        cJSON_AddStringToObject(res, "direction", digital_direction_str(direction));
        char *jsonStr = cJSON_PrintUnformatted(res);
        httpd_resp_set_type(req, "application/json");
        httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
        free(jsonStr);
        cJSON_Delete(res);
        light_schedule_digital_state_persist();
        return ESP_OK;
    }
    if (!stop_digital_effect_task()) {
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital effect busy");
        return ESP_FAIL;
    }
    update_digital_effect_cfg(cfg);
    if (mode == "loop") {
        if (!start_digital_effect_task(cfg)) {
            httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital wipe loop failed");
            return ESP_FAIL;
        }
        ESP_LOGI(TAG, "Digital wipe loop started");
    } else {
        bool reverse = (direction == DigitalEffectDirection::Reverse);
        addressable_led_set_effect_active(true);
        bool ok = addressable_led_wipe_dir(sr, sg, sb, static_cast<uint16_t>(count), static_cast<uint16_t>(delay_ms), reverse);
        if (ok && direction == DigitalEffectDirection::PingPong) {
            ok = addressable_led_wipe_dir(sr, sg, sb, static_cast<uint16_t>(count), static_cast<uint16_t>(delay_ms), true);
        }
        addressable_led_set_effect_active(false);
        if (!ok) {
            httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital wipe failed");
            return ESP_FAIL;
        }
    }
    light_schedule_digital_state_persist();

    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", "ok");
    cJSON_AddNumberToObject(res, "count", count);
    cJSON_AddNumberToObject(res, "delay_ms", delay_ms);
    cJSON_AddNumberToObject(res, "r", r);
    cJSON_AddNumberToObject(res, "g", g);
    cJSON_AddNumberToObject(res, "b", b);
    cJSON_AddStringToObject(res, "mode", mode.c_str());
    cJSON_AddStringToObject(res, "direction", (direction == DigitalEffectDirection::PingPong) ? "pingpong" :
                                    (direction == DigitalEffectDirection::Reverse) ? "reverse" : "forward");
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
#endif
}

static esp_err_t light_digital_pulse_handler(httpd_req_t *req) {
    add_cors(req);
#if !APP_ROLE_LIGHT
    return role_disabled_handler(req);
#else
    char buf[192] = {0};
    int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
    if (ret > 0) buf[ret] = '\0';
    s_digital_output_mode = DigitalOutputMode::Effect;
    s_digital_effect_name = "pulse";
    ESP_LOGI(TAG, "Digital pulse body: %s", ret > 0 ? buf : "(empty)");
    cJSON *root = cJSON_Parse(buf);
    if (!root) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad JSON");
        return ESP_FAIL;
    }
    cJSON *sourceItem = cJSON_GetObjectItem(root, "source");
    cJSON *rItem = cJSON_GetObjectItem(root, "r");
    cJSON *gItem = cJSON_GetObjectItem(root, "g");
    cJSON *bItem = cJSON_GetObjectItem(root, "b");
    cJSON *countItem = cJSON_GetObjectItem(root, "count");
    cJSON *stepsItem = cJSON_GetObjectItem(root, "steps");
    cJSON *delayItem = cJSON_GetObjectItem(root, "delay_ms");
    cJSON *modeItem = cJSON_GetObjectItem(root, "mode");
    cJSON *dirItem = cJSON_GetObjectItem(root, "direction");
    std::string sourceValue = (cJSON_IsString(sourceItem) && sourceItem->valuestring) ? sourceItem->valuestring : "";
    int r = cJSON_IsNumber(rItem) ? rItem->valueint : 0;
    int g = cJSON_IsNumber(gItem) ? gItem->valueint : 0;
    int b = cJSON_IsNumber(bItem) ? bItem->valueint : 0;
    int count = cJSON_IsNumber(countItem) ? countItem->valueint : 90;
    int steps = cJSON_IsNumber(stepsItem) ? stepsItem->valueint : 60;
    int delay_ms = cJSON_IsNumber(delayItem) ? delayItem->valueint : 20;
    std::string modeValue = (cJSON_IsString(modeItem) && modeItem->valuestring) ? modeItem->valuestring : "";
    std::string dirValue = (cJSON_IsString(dirItem) && dirItem->valuestring) ? dirItem->valuestring : "";
    const char *sourceStr = sourceValue.empty() ? "unknown" : sourceValue.c_str();
    log_digital_request(req, "pulse", sourceStr);
    cJSON_Delete(root);

    if (r < 0 || r > 255 || g < 0 || g > 255 || b < 0 || b > 255) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad color");
        return ESP_FAIL;
    }
    if (count <= 0 || count > 600) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad count");
        return ESP_FAIL;
    }
    if (steps <= 0 || steps > 600) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad steps");
        return ESP_FAIL;
    }
    if (delay_ms < 0 || delay_ms > 1000) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad delay");
        return ESP_FAIL;
    }
    s_light_digital_count = static_cast<uint16_t>(count);
    uint8_t brightness = light_prepare_digital_effect();
    uint8_t sr = light_scale_level(static_cast<uint8_t>(r), brightness);
    uint8_t sg = light_scale_level(static_cast<uint8_t>(g), brightness);
    uint8_t sb = light_scale_level(static_cast<uint8_t>(b), brightness);
    std::string mode = normalize_effect_mode(modeValue.c_str());
    DigitalEffectDirection direction = parse_effect_direction(dirValue.c_str());
    DigitalEffectConfig cfg = {};
    cfg.type = DigitalEffectType::Pulse;
    cfg.direction = direction;
    cfg.loop = (mode == "loop");
    cfg.count = static_cast<uint16_t>(count);
    cfg.steps = static_cast<uint16_t>(steps);
    cfg.delay_ms = static_cast<uint16_t>(delay_ms);
    cfg.r = sr;
    cfg.g = sg;
    cfg.b = sb;
    ESP_LOGI(TAG, "Digital pulse mode=%s dir=%s", mode.c_str(),
             direction == DigitalEffectDirection::PingPong ? "pingpong" :
             direction == DigitalEffectDirection::Reverse ? "reverse" : "forward");
    DigitalEffectConfig current = copy_digital_effect_cfg();
    bool hot_swap = (mode == "loop" && s_digital_effect_task && current.loop);
    if (hot_swap) {
        addressable_led_bump_epoch();
        update_digital_effect_cfg(cfg);
        cJSON *res = cJSON_CreateObject();
        cJSON_AddStringToObject(res, "status", "ok");
        cJSON_AddNumberToObject(res, "count", count);
        cJSON_AddNumberToObject(res, "steps", steps);
        cJSON_AddNumberToObject(res, "delay_ms", delay_ms);
        cJSON_AddNumberToObject(res, "r", r);
        cJSON_AddNumberToObject(res, "g", g);
        cJSON_AddNumberToObject(res, "b", b);
        cJSON_AddStringToObject(res, "mode", mode.c_str());
        cJSON_AddStringToObject(res, "direction", digital_direction_str(direction));
        char *jsonStr = cJSON_PrintUnformatted(res);
        httpd_resp_set_type(req, "application/json");
        httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
        free(jsonStr);
        cJSON_Delete(res);
        light_schedule_digital_state_persist();
        return ESP_OK;
    }
    if (!stop_digital_effect_task()) {
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital effect busy");
        return ESP_FAIL;
    }
    update_digital_effect_cfg(cfg);
    if (mode == "loop") {
        if (!start_digital_effect_task(cfg)) {
            httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital pulse loop failed");
            return ESP_FAIL;
        }
        ESP_LOGI(TAG, "Digital pulse loop started");
    } else {
        addressable_led_set_effect_active(true);
        bool ok = addressable_led_pulse(sr,
                                        sg,
                                        sb,
                                        static_cast<uint16_t>(count),
                                        static_cast<uint16_t>(steps),
                                        static_cast<uint16_t>(delay_ms));
        addressable_led_set_effect_active(false);
        if (!ok) {
            httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital pulse failed");
            return ESP_FAIL;
        }
    }
    light_schedule_digital_state_persist();

    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", "ok");
    cJSON_AddNumberToObject(res, "count", count);
    cJSON_AddNumberToObject(res, "steps", steps);
    cJSON_AddNumberToObject(res, "delay_ms", delay_ms);
    cJSON_AddNumberToObject(res, "r", r);
    cJSON_AddNumberToObject(res, "g", g);
    cJSON_AddNumberToObject(res, "b", b);
    cJSON_AddStringToObject(res, "mode", mode.c_str());
    cJSON_AddStringToObject(res, "direction", (direction == DigitalEffectDirection::PingPong) ? "pingpong" :
                                    (direction == DigitalEffectDirection::Reverse) ? "reverse" : "forward");
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
#endif
}

static esp_err_t light_digital_rainbow_handler(httpd_req_t *req) {
    add_cors(req);
#if !APP_ROLE_LIGHT
    return role_disabled_handler(req);
#else
    char buf[192] = {0};
    int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
    if (ret > 0) buf[ret] = '\0';
    s_digital_output_mode = DigitalOutputMode::Effect;
    s_digital_effect_name = "rainbow";
    ESP_LOGI(TAG, "Digital rainbow body: %s", ret > 0 ? buf : "(empty)");
    cJSON *root = cJSON_Parse(buf);
    if (!root) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad JSON");
        return ESP_FAIL;
    }
    cJSON *sourceItem = cJSON_GetObjectItem(root, "source");
    cJSON *countItem = cJSON_GetObjectItem(root, "count");
    cJSON *stepsItem = cJSON_GetObjectItem(root, "steps");
    cJSON *delayItem = cJSON_GetObjectItem(root, "delay_ms");
    cJSON *modeItem = cJSON_GetObjectItem(root, "mode");
    cJSON *dirItem = cJSON_GetObjectItem(root, "direction");
    std::string sourceValue = (cJSON_IsString(sourceItem) && sourceItem->valuestring) ? sourceItem->valuestring : "";
    int count = cJSON_IsNumber(countItem) ? countItem->valueint : 90;
    int steps = cJSON_IsNumber(stepsItem) ? stepsItem->valueint : 90;
    int delay_ms = cJSON_IsNumber(delayItem) ? delayItem->valueint : 20;
    std::string modeValue = (cJSON_IsString(modeItem) && modeItem->valuestring) ? modeItem->valuestring : "";
    std::string dirValue = (cJSON_IsString(dirItem) && dirItem->valuestring) ? dirItem->valuestring : "";
    const char *sourceStr = sourceValue.empty() ? "unknown" : sourceValue.c_str();
    log_digital_request(req, "rainbow", sourceStr);
    cJSON_Delete(root);

    if (count <= 0 || count > 600) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad count");
        return ESP_FAIL;
    }
    if (steps <= 0 || steps > 1200) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad steps");
        return ESP_FAIL;
    }
    if (delay_ms < 0 || delay_ms > 1000) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad delay");
        return ESP_FAIL;
    }
    int max_steps = (count * 80) / 100;
    if (max_steps < 1) max_steps = 1;
    if (steps > max_steps) steps = max_steps;
    s_light_digital_count = static_cast<uint16_t>(count);
    uint8_t brightness = light_prepare_digital_effect();
    std::string mode = normalize_effect_mode(modeValue.c_str());
    DigitalEffectDirection direction = parse_effect_direction(dirValue.c_str());
    DigitalEffectConfig cfg = {};
    cfg.type = DigitalEffectType::Rainbow;
    cfg.direction = direction;
    cfg.loop = (mode == "loop");
    cfg.count = static_cast<uint16_t>(count);
    cfg.steps = static_cast<uint16_t>(steps);
    cfg.delay_ms = static_cast<uint16_t>(delay_ms);
    cfg.brightness = brightness;
    ESP_LOGI(TAG, "Digital rainbow mode=%s dir=%s", mode.c_str(),
             direction == DigitalEffectDirection::PingPong ? "pingpong" :
             direction == DigitalEffectDirection::Reverse ? "reverse" : "forward");
    DigitalEffectConfig current = copy_digital_effect_cfg();
    bool hot_swap = (mode == "loop" && s_digital_effect_task && current.loop);
    if (hot_swap) {
        addressable_led_bump_epoch();
        update_digital_effect_cfg(cfg);
        cJSON *res = cJSON_CreateObject();
        cJSON_AddStringToObject(res, "status", "ok");
        cJSON_AddNumberToObject(res, "count", count);
        cJSON_AddNumberToObject(res, "steps", steps);
        cJSON_AddNumberToObject(res, "delay_ms", delay_ms);
        cJSON_AddStringToObject(res, "mode", mode.c_str());
        cJSON_AddStringToObject(res, "direction", digital_direction_str(direction));
        char *jsonStr = cJSON_PrintUnformatted(res);
        httpd_resp_set_type(req, "application/json");
        httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
        free(jsonStr);
        cJSON_Delete(res);
        light_schedule_digital_state_persist();
        return ESP_OK;
    }
    if (!stop_digital_effect_task()) {
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital effect busy");
        return ESP_FAIL;
    }
    update_digital_effect_cfg(cfg);
    if (mode == "loop") {
        if (!start_digital_effect_task(cfg)) {
            httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital rainbow loop failed");
            return ESP_FAIL;
        }
        ESP_LOGI(TAG, "Digital rainbow loop started");
    } else {
        bool reverse = (direction == DigitalEffectDirection::Reverse);
        addressable_led_set_effect_active(true);
        bool ok = addressable_led_rainbow_dir(static_cast<uint16_t>(count),
                                              static_cast<uint16_t>(steps),
                                              static_cast<uint16_t>(delay_ms),
                                              brightness,
                                              reverse);
        if (ok && direction == DigitalEffectDirection::PingPong) {
            ok = addressable_led_rainbow_dir(static_cast<uint16_t>(count),
                                             static_cast<uint16_t>(steps),
                                             static_cast<uint16_t>(delay_ms),
                                             brightness,
                                             true);
        }
        addressable_led_set_effect_active(false);
        if (!ok) {
            httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital rainbow failed");
            return ESP_FAIL;
        }
    }
    light_schedule_digital_state_persist();

    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", "ok");
    cJSON_AddNumberToObject(res, "count", count);
    cJSON_AddNumberToObject(res, "steps", steps);
    cJSON_AddNumberToObject(res, "delay_ms", delay_ms);
    cJSON_AddStringToObject(res, "mode", mode.c_str());
    cJSON_AddStringToObject(res, "direction", (direction == DigitalEffectDirection::PingPong) ? "pingpong" :
                                    (direction == DigitalEffectDirection::Reverse) ? "reverse" : "forward");
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
#endif
}

static esp_err_t light_digital_stop_handler(httpd_req_t *req) {
    add_cors(req);
#if !APP_ROLE_LIGHT
    return role_disabled_handler(req);
#else
    char buf[128] = {0};
    int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
    std::string sourceValue;
    if (ret > 0) {
        buf[ret] = '\0';
        cJSON *root = cJSON_Parse(buf);
        if (root) {
            cJSON *sourceItem = cJSON_GetObjectItem(root, "source");
            if (cJSON_IsString(sourceItem) && sourceItem->valuestring) {
                sourceValue = sourceItem->valuestring;
            }
            cJSON_Delete(root);
        }
    }
    const char *sourceStr = sourceValue.empty() ? "unknown" : sourceValue.c_str();
    log_digital_request(req, "stop", sourceStr);
    s_digital_output_mode = DigitalOutputMode::Solid;
    stop_digital_effect_task();
    s_digital_effect_name.clear();
    addressable_led_set_effect_active(false);
    light_rgb_apply_outputs();
    light_schedule_digital_state_persist();
    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", "ok");
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
#endif
}

static esp_err_t light_digital_palette_handler(httpd_req_t *req) {
    add_cors(req);
#if !APP_ROLE_LIGHT
    return role_disabled_handler(req);
#else
    if (req->method == HTTP_GET) {
        std::vector<PaletteItem> palettes;
        bool sanitized = false;
        if (!light_palette_list_from_nvs(palettes, &sanitized)) {
            light_palette_defaults(palettes);
            light_palette_list_to_nvs(palettes);
        } else if (sanitized) {
            light_palette_list_to_nvs(palettes);
        }
        cJSON *res = cJSON_CreateObject();
        cJSON_AddStringToObject(res, "status", "ok");
        cJSON *arr = cJSON_AddArrayToObject(res, "palettes");
        for (const auto &palette : palettes) {
            cJSON *item = cJSON_CreateObject();
            cJSON_AddStringToObject(item, "name", palette.name.c_str());
            cJSON *colors = cJSON_AddArrayToObject(item, "colors");
            for (size_t i = 0; i + 2 < palette.colors.size(); i += 3) {
                cJSON *color = cJSON_CreateObject();
                cJSON_AddNumberToObject(color, "r", palette.colors[i]);
                cJSON_AddNumberToObject(color, "g", palette.colors[i + 1]);
                cJSON_AddNumberToObject(color, "b", palette.colors[i + 2]);
                cJSON_AddItemToArray(colors, color);
            }
            cJSON_AddItemToArray(arr, item);
        }
        char *jsonStr = cJSON_PrintUnformatted(res);
        httpd_resp_set_type(req, "application/json");
        httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
        free(jsonStr);
        cJSON_Delete(res);
        return ESP_OK;
    }
    if (!stop_digital_effect_task()) {
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital effect busy");
        return ESP_FAIL;
    }
    s_digital_output_mode = DigitalOutputMode::Pattern;
    s_digital_effect_name.clear();
    addressable_led_set_effect_active(false);
    char buf[256] = {0};
    int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
    if (ret > 0) buf[ret] = '\0';
    cJSON *root = cJSON_Parse(buf);
    if (!root) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad JSON");
        return ESP_FAIL;
    }
    cJSON *sourceItem = cJSON_GetObjectItem(root, "source");
    cJSON *nameItem = cJSON_GetObjectItem(root, "name");
    cJSON *colorsItem = cJSON_GetObjectItem(root, "colors");
    cJSON *patternItem = cJSON_GetObjectItem(root, "pattern_style");
    cJSON *countItem = cJSON_GetObjectItem(root, "count");
    int count = cJSON_IsNumber(countItem) ? countItem->valueint : 90;
    std::string nameStr = (cJSON_IsString(nameItem) && nameItem->valuestring) ? nameItem->valuestring : "";
    nameStr = sanitize_palette_name(nameStr.c_str());
    std::string sourceValue = (cJSON_IsString(sourceItem) && sourceItem->valuestring) ? sourceItem->valuestring : "";
    std::string patternStyle = normalize_pattern_style(cJSON_IsString(patternItem) ? patternItem->valuestring : "");
    if (!cJSON_IsArray(colorsItem)) {
        cJSON_Delete(root);
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Missing colors");
        return ESP_FAIL;
    }
    if (count <= 0 || count > 600) {
        cJSON_Delete(root);
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad count");
        return ESP_FAIL;
    }
    std::vector<uint8_t> colors;
    colors.reserve(cJSON_GetArraySize(colorsItem) * 3);
    cJSON *colorItem = nullptr;
    cJSON_ArrayForEach(colorItem, colorsItem) {
        if (!cJSON_IsObject(colorItem)) continue;
        cJSON *rItem = cJSON_GetObjectItem(colorItem, "r");
        cJSON *gItem = cJSON_GetObjectItem(colorItem, "g");
        cJSON *bItem = cJSON_GetObjectItem(colorItem, "b");
        if (!cJSON_IsNumber(rItem) || !cJSON_IsNumber(gItem) || !cJSON_IsNumber(bItem)) continue;
        int r = rItem->valueint;
        int g = gItem->valueint;
        int b = bItem->valueint;
        if (r < 0 || r > 255 || g < 0 || g > 255 || b < 0 || b > 255) continue;
        colors.push_back(static_cast<uint8_t>(r));
        colors.push_back(static_cast<uint8_t>(g));
        colors.push_back(static_cast<uint8_t>(b));
    }
    const char *sourceStr = sourceValue.empty() ? "unknown" : sourceValue.c_str();
    log_digital_request(req, "palette", sourceStr);
    cJSON_Delete(root);
    if (colors.size() < 6) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "No valid colors");
        return ESP_FAIL;
    }
    if (!nameStr.empty()) {
        std::vector<PaletteItem> palettes;
        if (!light_palette_list_from_nvs(palettes)) {
            light_palette_defaults(palettes);
        }
        bool updated = false;
        for (auto &palette : palettes) {
            if (palette.name == nameStr) {
                palette.colors = colors;
                updated = true;
                break;
            }
        }
        if (!updated) {
            PaletteItem palette;
            palette.name = nameStr;
            palette.colors = colors;
            palettes.push_back(std::move(palette));
        }
        light_palette_list_to_nvs(palettes);
        s_digital_palette_name = nameStr;
    } else {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad palette name");
        return ESP_FAIL;
    }
    s_light_digital_count = static_cast<uint16_t>(count);
    s_digital_pattern_style = patternStyle;
    uint8_t brightness = light_prepare_digital_effect();
    colors = build_pattern_palette(colors, s_digital_pattern_style, static_cast<uint16_t>(count));
    for (size_t i = 0; i + 2 < colors.size(); i += 3) {
        colors[i] = light_scale_level(colors[i], brightness);
        colors[i + 1] = light_scale_level(colors[i + 1], brightness);
        colors[i + 2] = light_scale_level(colors[i + 2], brightness);
    }
    size_t color_count = colors.size() / 3;
    if (!addressable_led_fill_palette(colors.data(), color_count, static_cast<uint16_t>(count))) {
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital palette failed");
        return ESP_FAIL;
    }
    light_schedule_digital_state_persist();

    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", "ok");
    cJSON_AddNumberToObject(res, "count", count);
    cJSON_AddNumberToObject(res, "colors", static_cast<double>(color_count));
    if (nameStr[0] != '\0') {
        cJSON_AddStringToObject(res, "name", nameStr.c_str());
    }
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
#endif
}

static esp_err_t light_digital_palette_effect_handler(httpd_req_t *req) {
    add_cors(req);
#if !APP_ROLE_LIGHT
    return role_disabled_handler(req);
#else
    if (!stop_digital_effect_task()) {
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital effect busy");
        return ESP_FAIL;
    }
    s_digital_output_mode = DigitalOutputMode::Effect;
    s_digital_effect_name = "palette";
    addressable_led_set_effect_active(false);
    char buf[256] = {0};
    int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
    if (ret > 0) buf[ret] = '\0';
    cJSON *root = cJSON_Parse(buf);
    if (!root) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad JSON");
        return ESP_FAIL;
    }
    cJSON *sourceItem = cJSON_GetObjectItem(root, "source");
    cJSON *nameItem = cJSON_GetObjectItem(root, "name");
    cJSON *colorsItem = cJSON_GetObjectItem(root, "colors");
    cJSON *countItem = cJSON_GetObjectItem(root, "count");
    cJSON *stepsItem = cJSON_GetObjectItem(root, "steps");
    cJSON *delayItem = cJSON_GetObjectItem(root, "delay_ms");
    cJSON *modeItem = cJSON_GetObjectItem(root, "mode");
    cJSON *dirItem = cJSON_GetObjectItem(root, "direction");
    int count = cJSON_IsNumber(countItem) ? countItem->valueint : 90;
    int steps = cJSON_IsNumber(stepsItem) ? stepsItem->valueint : count;
    int delay_ms = cJSON_IsNumber(delayItem) ? delayItem->valueint : 30;
    std::string modeValue = (cJSON_IsString(modeItem) && modeItem->valuestring) ? modeItem->valuestring : "";
    std::string dirValue = (cJSON_IsString(dirItem) && dirItem->valuestring) ? dirItem->valuestring : "";
    std::string nameStr = (cJSON_IsString(nameItem) && nameItem->valuestring) ? nameItem->valuestring : "";
    nameStr = sanitize_palette_name(nameStr.c_str());
    std::string sourceValue = (cJSON_IsString(sourceItem) && sourceItem->valuestring) ? sourceItem->valuestring : "";
    if (!cJSON_IsArray(colorsItem)) {
        cJSON_Delete(root);
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Missing colors");
        return ESP_FAIL;
    }
    if (count <= 0 || count > 600 || steps <= 0 || steps > 600 || delay_ms < 0 || delay_ms > 1000) {
        cJSON_Delete(root);
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad values");
        return ESP_FAIL;
    }
    std::vector<uint8_t> colors;
    colors.reserve(cJSON_GetArraySize(colorsItem) * 3);
    cJSON *colorItem = nullptr;
    cJSON_ArrayForEach(colorItem, colorsItem) {
        if (!cJSON_IsObject(colorItem)) continue;
        cJSON *rItem = cJSON_GetObjectItem(colorItem, "r");
        cJSON *gItem = cJSON_GetObjectItem(colorItem, "g");
        cJSON *bItem = cJSON_GetObjectItem(colorItem, "b");
        if (!cJSON_IsNumber(rItem) || !cJSON_IsNumber(gItem) || !cJSON_IsNumber(bItem)) continue;
        int r = rItem->valueint;
        int g = gItem->valueint;
        int b = bItem->valueint;
        if (r < 0 || r > 255 || g < 0 || g > 255 || b < 0 || b > 255) continue;
        colors.push_back(static_cast<uint8_t>(r));
        colors.push_back(static_cast<uint8_t>(g));
        colors.push_back(static_cast<uint8_t>(b));
    }
    const char *sourceStr = sourceValue.empty() ? "unknown" : sourceValue.c_str();
    log_digital_request(req, "palette", sourceStr);
    cJSON_Delete(root);
    if (colors.size() < 6) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "No valid colors");
        return ESP_FAIL;
    }
    if (nameStr.empty()) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad palette name");
        return ESP_FAIL;
    }
    if (!nameStr.empty()) {
        std::vector<PaletteItem> palettes;
        if (!light_palette_list_from_nvs(palettes, nullptr)) {
            light_palette_defaults(palettes);
        }
        bool updated = false;
        for (auto &palette : palettes) {
            if (palette.name == nameStr) {
                palette.colors = colors;
                updated = true;
                break;
            }
        }
        if (!updated) {
            PaletteItem palette;
            palette.name = nameStr;
            palette.colors = colors;
            palettes.push_back(std::move(palette));
        }
        light_palette_list_to_nvs(palettes);
        s_digital_palette_name = nameStr;
    }
    s_light_digital_count = static_cast<uint16_t>(count);
    std::string mode = normalize_effect_mode(modeValue.c_str());
    DigitalEffectDirection direction = parse_effect_direction(dirValue.c_str());
    DigitalEffectConfig cfg = {};
    cfg.type = DigitalEffectType::Palette;
    cfg.direction = direction;
    cfg.loop = (mode == "loop");
    cfg.count = static_cast<uint16_t>(count);
    cfg.steps = static_cast<uint16_t>(steps);
    cfg.delay_ms = static_cast<uint16_t>(delay_ms);
    cfg.brightness = light_prepare_digital_effect();
    set_digital_palette_effect_colors(colors);
    update_digital_effect_cfg(cfg);
    if (cfg.loop) {
        if (!start_digital_effect_task(cfg)) {
            httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital palette effect failed");
            return ESP_FAIL;
        }
    } else {
        bool reverse = (direction == DigitalEffectDirection::Reverse);
        addressable_led_set_effect_active(true);
        bool ok = run_digital_effect_once(cfg, reverse);
        addressable_led_set_effect_active(false);
        if (!ok) {
            httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital palette effect failed");
            return ESP_FAIL;
        }
    }
    light_schedule_digital_state_persist();

    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", "ok");
    cJSON_AddNumberToObject(res, "count", count);
    cJSON_AddNumberToObject(res, "colors", static_cast<double>(colors.size() / 3));
    cJSON_AddStringToObject(res, "name", nameStr.c_str());
    cJSON_AddNumberToObject(res, "steps", steps);
    cJSON_AddNumberToObject(res, "delay_ms", delay_ms);
    cJSON_AddStringToObject(res, "mode", mode.c_str());
    cJSON_AddStringToObject(res, "direction", (direction == DigitalEffectDirection::PingPong) ? "pingpong" :
                                    (direction == DigitalEffectDirection::Reverse) ? "reverse" : "forward");
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
#endif
}

static esp_err_t light_digital_gradient_handler(httpd_req_t *req) {
    add_cors(req);
#if !APP_ROLE_LIGHT
    return role_disabled_handler(req);
#else
    if (!stop_digital_effect_task()) {
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital effect busy");
        return ESP_FAIL;
    }
    s_digital_output_mode = DigitalOutputMode::Gradient;
    s_digital_effect_name.clear();
    addressable_led_set_effect_active(false);
    char buf[256] = {0};
    int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
    if (ret > 0) buf[ret] = '\0';
    cJSON *root = cJSON_Parse(buf);
    if (!root) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad JSON");
        return ESP_FAIL;
    }
    cJSON *sourceItem = cJSON_GetObjectItem(root, "source");
    cJSON *nameItem = cJSON_GetObjectItem(root, "name");
    cJSON *colorsItem = cJSON_GetObjectItem(root, "colors");
    cJSON *countItem = cJSON_GetObjectItem(root, "count");
    int count = cJSON_IsNumber(countItem) ? countItem->valueint : 90;
    std::string nameStr = (cJSON_IsString(nameItem) && nameItem->valuestring) ? nameItem->valuestring : "";
    nameStr = sanitize_palette_name(nameStr.c_str());
    std::string sourceValue = (cJSON_IsString(sourceItem) && sourceItem->valuestring) ? sourceItem->valuestring : "";
    if (!cJSON_IsArray(colorsItem)) {
        cJSON_Delete(root);
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Missing colors");
        return ESP_FAIL;
    }
    if (count <= 0 || count > 600) {
        cJSON_Delete(root);
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad count");
        return ESP_FAIL;
    }
    std::vector<uint8_t> colors;
    colors.reserve(cJSON_GetArraySize(colorsItem) * 3);
    cJSON *colorItem = nullptr;
    cJSON_ArrayForEach(colorItem, colorsItem) {
        if (!cJSON_IsObject(colorItem)) continue;
        cJSON *rItem = cJSON_GetObjectItem(colorItem, "r");
        cJSON *gItem = cJSON_GetObjectItem(colorItem, "g");
        cJSON *bItem = cJSON_GetObjectItem(colorItem, "b");
        if (!cJSON_IsNumber(rItem) || !cJSON_IsNumber(gItem) || !cJSON_IsNumber(bItem)) continue;
        int r = rItem->valueint;
        int g = gItem->valueint;
        int b = bItem->valueint;
        if (r < 0 || r > 255 || g < 0 || g > 255 || b < 0 || b > 255) continue;
        colors.push_back(static_cast<uint8_t>(r));
        colors.push_back(static_cast<uint8_t>(g));
        colors.push_back(static_cast<uint8_t>(b));
    }
    const char *sourceStr = sourceValue.empty() ? "unknown" : sourceValue.c_str();
    log_digital_request(req, "gradient", sourceStr);
    cJSON_Delete(root);
    if (colors.size() < 6) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "No valid colors");
        return ESP_FAIL;
    }
    if (nameStr.empty()) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad palette name");
        return ESP_FAIL;
    }
    s_digital_palette_name = nameStr;
    s_light_digital_count = static_cast<uint16_t>(count);
    uint8_t brightness = light_prepare_digital_effect();
    for (size_t i = 0; i < colors.size(); i += 3) {
        colors[i] = light_scale_level(colors[i], brightness);
        colors[i + 1] = light_scale_level(colors[i + 1], brightness);
        colors[i + 2] = light_scale_level(colors[i + 2], brightness);
    }
    size_t color_count = colors.size() / 3;
    if (!addressable_led_fill_gradient(colors.data(), color_count, static_cast<uint16_t>(count))) {
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital gradient failed");
        return ESP_FAIL;
    }
    light_schedule_digital_state_persist();

    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", "ok");
    cJSON_AddNumberToObject(res, "count", count);
    cJSON_AddNumberToObject(res, "colors", static_cast<double>(color_count));
    cJSON_AddStringToObject(res, "name", nameStr.c_str());
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
#endif
}

static esp_err_t light_digital_scroll_handler(httpd_req_t *req) {
    add_cors(req);
#if !APP_ROLE_LIGHT
    return role_disabled_handler(req);
#else
    if (!stop_digital_effect_task()) {
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital effect busy");
        return ESP_FAIL;
    }
    s_digital_output_mode = DigitalOutputMode::Scroll;
    s_digital_effect_name.clear();
    addressable_led_set_effect_active(false);
    char buf[256] = {0};
    int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
    if (ret > 0) buf[ret] = '\0';
    cJSON *root = cJSON_Parse(buf);
    if (!root) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad JSON");
        return ESP_FAIL;
    }
    cJSON *sourceItem = cJSON_GetObjectItem(root, "source");
    cJSON *nameItem = cJSON_GetObjectItem(root, "name");
    cJSON *colorsItem = cJSON_GetObjectItem(root, "colors");
    cJSON *countItem = cJSON_GetObjectItem(root, "count");
    cJSON *stepsItem = cJSON_GetObjectItem(root, "steps");
    cJSON *delayItem = cJSON_GetObjectItem(root, "delay_ms");
    cJSON *modeItem = cJSON_GetObjectItem(root, "mode");
    cJSON *dirItem = cJSON_GetObjectItem(root, "direction");
    int count = cJSON_IsNumber(countItem) ? countItem->valueint : 90;
    int steps = cJSON_IsNumber(stepsItem) ? stepsItem->valueint : count;
    int delay_ms = cJSON_IsNumber(delayItem) ? delayItem->valueint : 30;
    std::string modeValue = (cJSON_IsString(modeItem) && modeItem->valuestring) ? modeItem->valuestring : "";
    std::string dirValue = (cJSON_IsString(dirItem) && dirItem->valuestring) ? dirItem->valuestring : "";
    std::string nameStr = (cJSON_IsString(nameItem) && nameItem->valuestring) ? nameItem->valuestring : "";
    nameStr = sanitize_palette_name(nameStr.c_str());
    std::string sourceValue = (cJSON_IsString(sourceItem) && sourceItem->valuestring) ? sourceItem->valuestring : "";
    if (!cJSON_IsArray(colorsItem)) {
        cJSON_Delete(root);
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Missing colors");
        return ESP_FAIL;
    }
    if (count <= 0 || count > 600 || steps <= 0 || steps > 600 || delay_ms < 0 || delay_ms > 1000) {
        cJSON_Delete(root);
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad values");
        return ESP_FAIL;
    }
    std::vector<uint8_t> colors;
    colors.reserve(cJSON_GetArraySize(colorsItem) * 3);
    cJSON *colorItem = nullptr;
    cJSON_ArrayForEach(colorItem, colorsItem) {
        if (!cJSON_IsObject(colorItem)) continue;
        cJSON *rItem = cJSON_GetObjectItem(colorItem, "r");
        cJSON *gItem = cJSON_GetObjectItem(colorItem, "g");
        cJSON *bItem = cJSON_GetObjectItem(colorItem, "b");
        if (!cJSON_IsNumber(rItem) || !cJSON_IsNumber(gItem) || !cJSON_IsNumber(bItem)) continue;
        int r = rItem->valueint;
        int g = gItem->valueint;
        int b = bItem->valueint;
        if (r < 0 || r > 255 || g < 0 || g > 255 || b < 0 || b > 255) continue;
        colors.push_back(static_cast<uint8_t>(r));
        colors.push_back(static_cast<uint8_t>(g));
        colors.push_back(static_cast<uint8_t>(b));
    }
    const char *sourceStr = sourceValue.empty() ? "unknown" : sourceValue.c_str();
    log_digital_request(req, "scroll", sourceStr);
    cJSON_Delete(root);
    if (colors.size() < 6) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "No valid colors");
        return ESP_FAIL;
    }
    if (nameStr.empty()) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad palette name");
        return ESP_FAIL;
    }
    s_digital_palette_name = nameStr;
    s_light_digital_count = static_cast<uint16_t>(count);
    std::string mode = normalize_effect_mode(modeValue.c_str());
    DigitalEffectDirection direction = parse_effect_direction(dirValue.c_str());
    DigitalEffectConfig cfg = {};
    cfg.type = DigitalEffectType::Scroll;
    cfg.direction = direction;
    cfg.loop = (mode == "loop");
    cfg.count = static_cast<uint16_t>(count);
    cfg.steps = static_cast<uint16_t>(steps);
    cfg.delay_ms = static_cast<uint16_t>(delay_ms);
    cfg.brightness = light_prepare_digital_effect();
    set_digital_palette_effect_colors(colors);
    update_digital_effect_cfg(cfg);
    if (cfg.loop) {
        if (!start_digital_effect_task(cfg)) {
            httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital scroll failed");
            return ESP_FAIL;
        }
    } else {
        bool reverse = (direction == DigitalEffectDirection::Reverse);
        addressable_led_set_effect_active(true);
        bool ok = run_digital_effect_once(cfg, reverse);
        addressable_led_set_effect_active(false);
        if (!ok) {
            httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital scroll failed");
            return ESP_FAIL;
        }
    }
    light_schedule_digital_state_persist();

    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", "ok");
    cJSON_AddNumberToObject(res, "count", count);
    cJSON_AddNumberToObject(res, "colors", static_cast<double>(colors.size() / 3));
    cJSON_AddStringToObject(res, "name", nameStr.c_str());
    cJSON_AddNumberToObject(res, "steps", steps);
    cJSON_AddNumberToObject(res, "delay_ms", delay_ms);
    cJSON_AddStringToObject(res, "mode", mode.c_str());
    cJSON_AddStringToObject(res, "direction", (direction == DigitalEffectDirection::PingPong) ? "pingpong" :
                                    (direction == DigitalEffectDirection::Reverse) ? "reverse" : "forward");
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
#endif
}

static esp_err_t light_digital_morph_handler(httpd_req_t *req) {
    add_cors(req);
#if !APP_ROLE_LIGHT
    return role_disabled_handler(req);
#else
    if (!stop_digital_effect_task()) {
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital effect busy");
        return ESP_FAIL;
    }
    s_digital_output_mode = DigitalOutputMode::Morph;
    s_digital_effect_name.clear();
    addressable_led_set_effect_active(false);
    char buf[256] = {0};
    int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
    if (ret > 0) buf[ret] = '\0';
    cJSON *root = cJSON_Parse(buf);
    if (!root) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad JSON");
        return ESP_FAIL;
    }
    cJSON *sourceItem = cJSON_GetObjectItem(root, "source");
    cJSON *nameItem = cJSON_GetObjectItem(root, "name");
    cJSON *colorsItem = cJSON_GetObjectItem(root, "colors");
    cJSON *countItem = cJSON_GetObjectItem(root, "count");
    cJSON *stepsItem = cJSON_GetObjectItem(root, "steps");
    cJSON *delayItem = cJSON_GetObjectItem(root, "delay_ms");
    cJSON *modeItem = cJSON_GetObjectItem(root, "mode");
    cJSON *dirItem = cJSON_GetObjectItem(root, "direction");
    int count = cJSON_IsNumber(countItem) ? countItem->valueint : 90;
    int steps = cJSON_IsNumber(stepsItem) ? stepsItem->valueint : count;
    int delay_ms = cJSON_IsNumber(delayItem) ? delayItem->valueint : 30;
    std::string modeValue = (cJSON_IsString(modeItem) && modeItem->valuestring) ? modeItem->valuestring : "";
    std::string dirValue = (cJSON_IsString(dirItem) && dirItem->valuestring) ? dirItem->valuestring : "";
    std::string nameStr = (cJSON_IsString(nameItem) && nameItem->valuestring) ? nameItem->valuestring : "";
    nameStr = sanitize_palette_name(nameStr.c_str());
    std::string sourceValue = (cJSON_IsString(sourceItem) && sourceItem->valuestring) ? sourceItem->valuestring : "";
    if (!cJSON_IsArray(colorsItem)) {
        cJSON_Delete(root);
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Missing colors");
        return ESP_FAIL;
    }
    if (count <= 0 || count > 600 || steps <= 0 || steps > 600 || delay_ms < 0 || delay_ms > 1000) {
        cJSON_Delete(root);
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad values");
        return ESP_FAIL;
    }
    std::vector<uint8_t> colors;
    colors.reserve(cJSON_GetArraySize(colorsItem) * 3);
    cJSON *colorItem = nullptr;
    cJSON_ArrayForEach(colorItem, colorsItem) {
        if (!cJSON_IsObject(colorItem)) continue;
        cJSON *rItem = cJSON_GetObjectItem(colorItem, "r");
        cJSON *gItem = cJSON_GetObjectItem(colorItem, "g");
        cJSON *bItem = cJSON_GetObjectItem(colorItem, "b");
        if (!cJSON_IsNumber(rItem) || !cJSON_IsNumber(gItem) || !cJSON_IsNumber(bItem)) continue;
        int r = rItem->valueint;
        int g = gItem->valueint;
        int b = bItem->valueint;
        if (r < 0 || r > 255 || g < 0 || g > 255 || b < 0 || b > 255) continue;
        colors.push_back(static_cast<uint8_t>(r));
        colors.push_back(static_cast<uint8_t>(g));
        colors.push_back(static_cast<uint8_t>(b));
    }
    const char *sourceStr = sourceValue.empty() ? "unknown" : sourceValue.c_str();
    log_digital_request(req, "morph", sourceStr);
    cJSON_Delete(root);
    if (colors.size() < 6) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "No valid colors");
        return ESP_FAIL;
    }
    if (nameStr.empty()) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad palette name");
        return ESP_FAIL;
    }
    s_digital_palette_name = nameStr;
    s_light_digital_count = static_cast<uint16_t>(count);
    std::string mode = normalize_effect_mode(modeValue.c_str());
    DigitalEffectDirection direction = parse_effect_direction(dirValue.c_str());
    DigitalEffectConfig cfg = {};
    cfg.type = DigitalEffectType::Morph;
    cfg.direction = direction;
    cfg.loop = (mode == "loop");
    cfg.count = static_cast<uint16_t>(count);
    cfg.steps = static_cast<uint16_t>(steps);
    cfg.delay_ms = static_cast<uint16_t>(delay_ms);
    cfg.brightness = light_prepare_digital_effect();
    set_digital_palette_effect_colors(colors);
    update_digital_effect_cfg(cfg);
    if (cfg.loop) {
        if (!start_digital_effect_task(cfg)) {
            httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital morph failed");
            return ESP_FAIL;
        }
    } else {
        bool reverse = (direction == DigitalEffectDirection::Reverse);
        addressable_led_set_effect_active(true);
        bool ok = run_digital_effect_once(cfg, reverse);
        addressable_led_set_effect_active(false);
        if (!ok) {
            httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital morph failed");
            return ESP_FAIL;
        }
    }
    light_schedule_digital_state_persist();

    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", "ok");
    cJSON_AddNumberToObject(res, "count", count);
    cJSON_AddNumberToObject(res, "colors", static_cast<double>(colors.size() / 3));
    cJSON_AddStringToObject(res, "name", nameStr.c_str());
    cJSON_AddNumberToObject(res, "steps", steps);
    cJSON_AddNumberToObject(res, "delay_ms", delay_ms);
    cJSON_AddStringToObject(res, "mode", mode.c_str());
    cJSON_AddStringToObject(res, "direction", (direction == DigitalEffectDirection::PingPong) ? "pingpong" :
                                    (direction == DigitalEffectDirection::Reverse) ? "reverse" : "forward");
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
#endif
}

static esp_err_t light_digital_sweep_handler(httpd_req_t *req) {
    add_cors(req);
#if !APP_ROLE_LIGHT
    return role_disabled_handler(req);
#else
    if (!stop_digital_effect_task()) {
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital effect busy");
        return ESP_FAIL;
    }
    s_digital_output_mode = DigitalOutputMode::Sweep;
    s_digital_effect_name.clear();
    addressable_led_set_effect_active(false);
    char buf[256] = {0};
    int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
    if (ret > 0) buf[ret] = '\0';
    cJSON *root = cJSON_Parse(buf);
    if (!root) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad JSON");
        return ESP_FAIL;
    }
    cJSON *sourceItem = cJSON_GetObjectItem(root, "source");
    cJSON *nameItem = cJSON_GetObjectItem(root, "name");
    cJSON *colorsItem = cJSON_GetObjectItem(root, "colors");
    cJSON *countItem = cJSON_GetObjectItem(root, "count");
    cJSON *stepsItem = cJSON_GetObjectItem(root, "steps");
    cJSON *delayItem = cJSON_GetObjectItem(root, "delay_ms");
    cJSON *modeItem = cJSON_GetObjectItem(root, "mode");
    cJSON *dirItem = cJSON_GetObjectItem(root, "direction");
    int count = cJSON_IsNumber(countItem) ? countItem->valueint : 90;
    int steps = cJSON_IsNumber(stepsItem) ? stepsItem->valueint : count;
    int delay_ms = cJSON_IsNumber(delayItem) ? delayItem->valueint : 30;
    std::string modeValue = (cJSON_IsString(modeItem) && modeItem->valuestring) ? modeItem->valuestring : "";
    std::string dirValue = (cJSON_IsString(dirItem) && dirItem->valuestring) ? dirItem->valuestring : "";
    std::string nameStr = (cJSON_IsString(nameItem) && nameItem->valuestring) ? nameItem->valuestring : "";
    nameStr = sanitize_palette_name(nameStr.c_str());
    std::string sourceValue = (cJSON_IsString(sourceItem) && sourceItem->valuestring) ? sourceItem->valuestring : "";
    if (!cJSON_IsArray(colorsItem)) {
        cJSON_Delete(root);
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Missing colors");
        return ESP_FAIL;
    }
    if (count <= 0 || count > 600 || steps <= 0 || steps > 600 || delay_ms < 0 || delay_ms > 1000) {
        cJSON_Delete(root);
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad values");
        return ESP_FAIL;
    }
    std::vector<uint8_t> colors;
    colors.reserve(cJSON_GetArraySize(colorsItem) * 3);
    cJSON *colorItem = nullptr;
    cJSON_ArrayForEach(colorItem, colorsItem) {
        if (!cJSON_IsObject(colorItem)) continue;
        cJSON *rItem = cJSON_GetObjectItem(colorItem, "r");
        cJSON *gItem = cJSON_GetObjectItem(colorItem, "g");
        cJSON *bItem = cJSON_GetObjectItem(colorItem, "b");
        if (!cJSON_IsNumber(rItem) || !cJSON_IsNumber(gItem) || !cJSON_IsNumber(bItem)) continue;
        int r = rItem->valueint;
        int g = gItem->valueint;
        int b = bItem->valueint;
        if (r < 0 || r > 255 || g < 0 || g > 255 || b < 0 || b > 255) continue;
        colors.push_back(static_cast<uint8_t>(r));
        colors.push_back(static_cast<uint8_t>(g));
        colors.push_back(static_cast<uint8_t>(b));
    }
    const char *sourceStr = sourceValue.empty() ? "unknown" : sourceValue.c_str();
    log_digital_request(req, "sweep", sourceStr);
    cJSON_Delete(root);
    if (colors.size() < 6) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "No valid colors");
        return ESP_FAIL;
    }
    if (nameStr.empty()) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad palette name");
        return ESP_FAIL;
    }
    s_digital_palette_name = nameStr;
    s_light_digital_count = static_cast<uint16_t>(count);
    std::string mode = normalize_effect_mode(modeValue.c_str());
    DigitalEffectDirection direction = parse_effect_direction(dirValue.c_str());
    DigitalEffectConfig cfg = {};
    cfg.type = DigitalEffectType::Sweep;
    cfg.direction = direction;
    cfg.loop = (mode == "loop");
    cfg.count = static_cast<uint16_t>(count);
    cfg.steps = static_cast<uint16_t>(steps);
    cfg.delay_ms = static_cast<uint16_t>(delay_ms);
    cfg.brightness = light_prepare_digital_effect();
    set_digital_palette_effect_colors(colors);
    update_digital_effect_cfg(cfg);
    ESP_LOGI(TAG,
             "Digital sweep cfg count=%u steps=%u delay=%u mode=%s dir=%s palette=%s colors=%u brightness=%u",
             cfg.count, cfg.steps, cfg.delay_ms, cfg.loop ? "loop" : "once",
             (direction == DigitalEffectDirection::PingPong) ? "pingpong" :
             (direction == DigitalEffectDirection::Reverse) ? "reverse" : "forward",
             s_digital_palette_name.c_str(),
             static_cast<unsigned>(colors.size() / 3),
             static_cast<unsigned>(cfg.brightness));
    if (cfg.loop) {
        if (!start_digital_effect_task(cfg)) {
            httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital sweep failed");
            return ESP_FAIL;
        }
    } else {
        bool reverse = (direction == DigitalEffectDirection::Reverse);
        addressable_led_set_effect_active(true);
        bool ok = run_digital_effect_once(cfg, reverse);
        addressable_led_set_effect_active(false);
        if (!ok) {
            httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital sweep failed");
            return ESP_FAIL;
        }
    }
    light_schedule_digital_state_persist();

    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", "ok");
    cJSON_AddNumberToObject(res, "count", count);
    cJSON_AddNumberToObject(res, "colors", static_cast<double>(colors.size() / 3));
    cJSON_AddStringToObject(res, "name", nameStr.c_str());
    cJSON_AddNumberToObject(res, "steps", steps);
    cJSON_AddNumberToObject(res, "delay_ms", delay_ms);
    cJSON_AddStringToObject(res, "mode", mode.c_str());
    cJSON_AddStringToObject(res, "direction", (direction == DigitalEffectDirection::PingPong) ? "pingpong" :
                                    (direction == DigitalEffectDirection::Reverse) ? "reverse" : "forward");
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
#endif
}

static void light_preset_add_json(cJSON *obj, int slot, const LightRgbPreset *preset, bool set) {
    if (!obj) return;
    cJSON_AddNumberToObject(obj, "slot", slot);
    cJSON_AddBoolToObject(obj, "set", set);
    if (set && preset) {
        cJSON_AddNumberToObject(obj, "r", preset->r);
        cJSON_AddNumberToObject(obj, "g", preset->g);
        cJSON_AddNumberToObject(obj, "b", preset->b);
        cJSON_AddNumberToObject(obj, "brightness", preset->brightness);
    }
}

static esp_err_t light_preset_handler(httpd_req_t *req) {
    add_cors(req);
#if !APP_ROLE_LIGHT
    return role_disabled_handler(req);
#else
    if (!light_use_rgb_controls()) {
        if (req->method == HTTP_GET) {
            log_light_request(req, "Preset", "unknown");
            cJSON *res = cJSON_CreateObject();
            cJSON_AddStringToObject(res, "status", "ok");
            cJSON_AddArrayToObject(res, "presets");
            char *jsonStr = cJSON_PrintUnformatted(res);
            httpd_resp_set_type(req, "application/json");
            httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
            free(jsonStr);
            cJSON_Delete(res);
            return ESP_OK;
        }
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "RGB mode not active");
        return ESP_FAIL;
    }
    if (req->method == HTTP_GET) {
        log_light_request(req, "Preset", "unknown");
        cJSON *res = cJSON_CreateObject();
        cJSON_AddStringToObject(res, "status", "ok");
        cJSON *arr = cJSON_AddArrayToObject(res, "presets");
        for (int slot = 1; slot <= kLightPresetCount; ++slot) {
            LightRgbPreset preset = {};
            bool set = light_preset_from_nvs(slot, &preset);
            if (!set || light_preset_is_blank(preset)) {
                preset = kLightRgbDefaultPresets[slot - 1];
                light_preset_to_nvs(slot, preset);
                set = true;
            }
            cJSON *item = cJSON_CreateObject();
            light_preset_add_json(item, slot, &preset, set);
            cJSON_AddItemToArray(arr, item);
        }
        char *jsonStr = cJSON_PrintUnformatted(res);
        httpd_resp_set_type(req, "application/json");
        httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
        free(jsonStr);
        cJSON_Delete(res);
        return ESP_OK;
    }

    char buf[160] = {0};
    int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
    if (ret > 0) buf[ret] = '\0';
    cJSON *root = cJSON_Parse(buf);
    if (!root) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad JSON");
        return ESP_FAIL;
    }
    cJSON *sourceItem = cJSON_GetObjectItem(root, "source");
    std::string sourceValue = (cJSON_IsString(sourceItem) && sourceItem->valuestring) ? sourceItem->valuestring : "";
    const char *sourceStr = sourceValue.empty() ? "unknown" : sourceValue.c_str();
    log_light_request(req, "Preset", sourceStr);
    cJSON *actionItem = cJSON_GetObjectItem(root, "action");
    cJSON *slotItem = cJSON_GetObjectItem(root, "slot");
    const char *actionStr = (cJSON_IsString(actionItem) && actionItem->valuestring) ? actionItem->valuestring : "";
    int slot = cJSON_IsNumber(slotItem) ? slotItem->valueint : 0;
    std::string action = actionStr;
    std::transform(action.begin(), action.end(), action.begin(), ::tolower);
    if (slot < 1 || slot > kLightPresetCount || (action != "save" && action != "apply" && action != "clear")) {
        cJSON_Delete(root);
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad preset action");
        return ESP_FAIL;
    }
    if (light_is_pwm_rgb_mode() && light_rgb_init() != ESP_OK) {
        cJSON_Delete(root);
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "RGB init failed");
        return ESP_FAIL;
    }

    LightRgbPreset preset = {};
    bool set = false;
    bool success = true;
    if (action == "save") {
        preset.r = s_light_rgb[0];
        preset.g = s_light_rgb[1];
        preset.b = s_light_rgb[2];
        preset.brightness = s_light_brightness;
        success = light_preset_to_nvs(slot, preset);
        set = success;
    } else if (action == "apply") {
        set = light_preset_from_nvs(slot, &preset);
        if (!set) {
            cJSON_Delete(root);
            httpd_resp_send_err(req, HTTPD_404_NOT_FOUND, "Preset not set");
            return ESP_FAIL;
        }
        if (light_is_digital_mode()) {
            s_digital_output_mode = DigitalOutputMode::Solid;
            if (!stop_digital_effect_task()) {
                cJSON_Delete(root);
                httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Digital effect busy");
                return ESP_FAIL;
            }
            s_digital_effect_name.clear();
            addressable_led_set_effect_active(false);
        }
        s_light_rgb[0] = preset.r;
        s_light_rgb[1] = preset.g;
        s_light_rgb[2] = preset.b;
        s_light_brightness = preset.brightness;
        s_light_state = (s_light_brightness > 0) && (s_light_rgb[0] || s_light_rgb[1] || s_light_rgb[2]);
        light_rgb_apply_outputs();
        light_state_to_nvs(s_light_state);
        light_brightness_to_nvs(s_light_brightness);
        if (s_light_state && s_light_brightness > 0) {
            light_last_on_to_nvs(s_light_brightness);
        }
    } else if (action == "clear") {
        success = light_preset_clear(slot);
        set = false;
    }
    cJSON_Delete(root);

    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", success ? "ok" : "error");
    cJSON_AddStringToObject(res, "action", action.c_str());
    cJSON_AddStringToObject(res, "state", s_light_state ? "on" : "off");
    cJSON_AddNumberToObject(res, "brightness", s_light_brightness);
    light_add_rgb_json(res);
    cJSON *presetObj = cJSON_CreateObject();
    light_preset_add_json(presetObj, slot, &preset, set);
    cJSON_AddItemToObject(res, "preset", presetObj);
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
#endif
}

static esp_err_t light_digital_preset_handler(httpd_req_t *req) {
    add_cors(req);
#if !APP_ROLE_LIGHT
    return role_disabled_handler(req);
#else
    if (!light_is_digital_mode()) {
        if (req->method == HTTP_GET) {
            ESP_LOGW(TAG, "Digital presets requested while not in digital mode");
            log_light_request(req, "DigitalPreset", "unknown");
            cJSON *res = cJSON_CreateObject();
            cJSON_AddStringToObject(res, "status", "ok");
            cJSON_AddArrayToObject(res, "presets");
            char *jsonStr = cJSON_PrintUnformatted(res);
            httpd_resp_set_type(req, "application/json");
            httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
            free(jsonStr);
            cJSON_Delete(res);
            return ESP_OK;
        }
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Digital mode not active");
        return ESP_FAIL;
    }
    if (req->method == HTTP_GET) {
        log_light_request(req, "DigitalPreset", "unknown");
        cJSON *res = cJSON_CreateObject();
        cJSON_AddStringToObject(res, "status", "ok");
        cJSON *arr = cJSON_AddArrayToObject(res, "presets");
        int defaults_applied = 0;
        int sanitized_count = 0;
        for (int slot = 1; slot <= kLightPresetCount; ++slot) {
            DigitalPresetScene scene = {};
            bool sanitized = false;
            bool set = light_digital_scene_from_nvs(slot, &scene, &sanitized);
            bool blank_solid = (scene.mode == "solid") &&
                               light_preset_is_blank({scene.r, scene.g, scene.b, scene.brightness});
            if (!set || blank_solid) {
                light_digital_scene_defaults(slot, &scene);
                light_digital_scene_to_nvs(slot, scene);
                set = true;
                defaults_applied++;
            } else if (sanitized) {
                light_digital_scene_to_nvs(slot, scene);
                sanitized_count++;
            }
            cJSON *item = cJSON_CreateObject();
            light_digital_scene_add_json(item, slot, scene, set);
            cJSON_AddItemToArray(arr, item);
        }
        if (defaults_applied > 0 || sanitized_count > 0) {
            ESP_LOGW(TAG, "Digital presets normalized defaults=%d sanitized=%d", defaults_applied, sanitized_count);
        }
        char *jsonStr = cJSON_PrintUnformatted(res);
        httpd_resp_set_type(req, "application/json");
        httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
        free(jsonStr);
        cJSON_Delete(res);
        return ESP_OK;
    }

    char buf[512] = {0};
    int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
    if (ret > 0) buf[ret] = '\0';
    cJSON *root = cJSON_Parse(buf);
    if (!root) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad JSON");
        return ESP_FAIL;
    }
    cJSON *sourceItem = cJSON_GetObjectItem(root, "source");
    std::string sourceValue = (cJSON_IsString(sourceItem) && sourceItem->valuestring) ? sourceItem->valuestring : "";
    const char *sourceStr = sourceValue.empty() ? "unknown" : sourceValue.c_str();
    log_light_request(req, "DigitalPreset", sourceStr);
    cJSON *actionItem = cJSON_GetObjectItem(root, "action");
    cJSON *slotItem = cJSON_GetObjectItem(root, "slot");
    const char *actionStr = (cJSON_IsString(actionItem) && actionItem->valuestring) ? actionItem->valuestring : "";
    int slot = cJSON_IsNumber(slotItem) ? slotItem->valueint : 0;
    std::string action = actionStr;
    std::transform(action.begin(), action.end(), action.begin(), ::tolower);
    if (slot < 1 || slot > kLightPresetCount || (action != "save" && action != "apply" && action != "clear")) {
        cJSON_Delete(root);
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad preset action");
        return ESP_FAIL;
    }

    DigitalPresetScene scene = {};
    bool set = false;
    bool success = true;
    if (action == "save") {
        cJSON *modeItem = cJSON_GetObjectItem(root, "mode");
        cJSON *paletteItem = cJSON_GetObjectItem(root, "palette");
        cJSON *effectItem = cJSON_GetObjectItem(root, "effect");
        cJSON *effectModeItem = cJSON_GetObjectItem(root, "effect_mode");
        cJSON *effectDirItem = cJSON_GetObjectItem(root, "effect_direction");
        cJSON *countItem = cJSON_GetObjectItem(root, "count");
        cJSON *stepsItem = cJSON_GetObjectItem(root, "steps");
        cJSON *delayItem = cJSON_GetObjectItem(root, "delay_ms");
        cJSON *rItem = cJSON_GetObjectItem(root, "r");
        cJSON *gItem = cJSON_GetObjectItem(root, "g");
        cJSON *bItem = cJSON_GetObjectItem(root, "b");
        cJSON *brightItem = cJSON_GetObjectItem(root, "brightness");
        std::string mode = normalize_scene_mode(cJSON_IsString(modeItem) ? modeItem->valuestring : "");
        std::string palette = (cJSON_IsString(paletteItem) && paletteItem->valuestring) ? paletteItem->valuestring : "";
        palette = sanitize_palette_name(palette.c_str());
        std::string effect = (cJSON_IsString(effectItem) && effectItem->valuestring) ? effectItem->valuestring : "";
        std::transform(effect.begin(), effect.end(), effect.begin(), ::tolower);
        std::string effect_mode = normalize_effect_mode(cJSON_IsString(effectModeItem) ? effectModeItem->valuestring : "");
        DigitalEffectDirection direction = parse_effect_direction(cJSON_IsString(effectDirItem) ? effectDirItem->valuestring : "");
        int count = cJSON_IsNumber(countItem) ? countItem->valueint : 0;
        int steps = cJSON_IsNumber(stepsItem) ? stepsItem->valueint : 0;
        int delay_ms = cJSON_IsNumber(delayItem) ? delayItem->valueint : 0;
        int r = cJSON_IsNumber(rItem) ? rItem->valueint : 0;
        int g = cJSON_IsNumber(gItem) ? gItem->valueint : 0;
        int b = cJSON_IsNumber(bItem) ? bItem->valueint : 0;
        int bright = cJSON_IsNumber(brightItem) ? brightItem->valueint : 0;
        if (r < 0 || r > 100 || g < 0 || g > 100 || b < 0 || b > 100 || bright < 0 || bright > 100) {
            cJSON_Delete(root);
            httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad preset values");
            return ESP_FAIL;
        }
        if (count < 0 || count > 600 || steps < 0 || steps > 600 || delay_ms < 0 || delay_ms > 1000) {
            cJSON_Delete(root);
            httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad preset values");
            return ESP_FAIL;
        }
        if (mode == "palette" && palette.empty()) {
            cJSON_Delete(root);
            httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad preset values");
            return ESP_FAIL;
        }
        if (mode == "effect" && !is_valid_effect_name(effect)) {
            cJSON_Delete(root);
            httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad preset values");
            return ESP_FAIL;
        }
        if (mode == "effect" && effect == "palette" && palette.empty()) {
            cJSON_Delete(root);
            httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad preset values");
            return ESP_FAIL;
        }
        scene.mode = mode;
        scene.palette = palette;
        scene.effect = effect;
        scene.effect_mode = effect_mode;
        scene.direction = direction;
        scene.count = static_cast<uint16_t>(count);
        scene.steps = static_cast<uint16_t>(steps);
        scene.delay_ms = static_cast<uint16_t>(delay_ms);
        scene.r = static_cast<uint8_t>(r);
        scene.g = static_cast<uint8_t>(g);
        scene.b = static_cast<uint8_t>(b);
        scene.brightness = static_cast<uint8_t>(bright);
        success = light_digital_scene_to_nvs(slot, scene);
        set = success;
    } else if (action == "apply") {
        bool sanitized = false;
        set = light_digital_scene_from_nvs(slot, &scene, &sanitized);
        bool blank_solid = (scene.mode == "solid") &&
                           light_preset_is_blank({scene.r, scene.g, scene.b, scene.brightness});
        if (!set || blank_solid) {
            light_digital_scene_defaults(slot, &scene);
            light_digital_scene_to_nvs(slot, scene);
            set = true;
        } else if (sanitized) {
            light_digital_scene_to_nvs(slot, scene);
        }
        std::string apply_error;
        if (!light_apply_digital_scene(scene, &apply_error)) {
            cJSON_Delete(root);
            httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR,
                                apply_error.empty() ? "Digital preset failed" : apply_error.c_str());
            return ESP_FAIL;
        }
        light_state_to_nvs(s_light_state);
        light_brightness_to_nvs(s_light_brightness);
        if (s_light_state && s_light_brightness > 0) {
            light_last_on_to_nvs(s_light_brightness);
        }
    } else if (action == "clear") {
        success = light_digital_preset_clear(slot);
        set = false;
    }
    cJSON_Delete(root);

    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", success ? "ok" : "error");
    cJSON_AddStringToObject(res, "action", action.c_str());
    cJSON_AddStringToObject(res, "state", s_light_state ? "on" : "off");
    cJSON_AddNumberToObject(res, "brightness", s_light_brightness);
    light_add_rgb_json(res);
    if (light_is_digital_mode()) {
        cJSON_AddStringToObject(res, "digital_mode", digital_output_mode_str(s_digital_output_mode));
        if (s_digital_output_mode == DigitalOutputMode::Effect && !s_digital_effect_name.empty()) {
            cJSON_AddStringToObject(res, "effect", s_digital_effect_name.c_str());
            cJSON_AddStringToObject(res, "effect_mode", s_digital_effect_cfg.loop ? "loop" : "once");
            cJSON_AddStringToObject(res, "effect_direction", digital_direction_str(s_digital_effect_cfg.direction));
        }
        if ((s_digital_output_mode == DigitalOutputMode::Pattern ||
             s_digital_output_mode == DigitalOutputMode::Gradient ||
             s_digital_output_mode == DigitalOutputMode::Scroll ||
             s_digital_output_mode == DigitalOutputMode::Morph ||
             s_digital_output_mode == DigitalOutputMode::Sweep ||
             (s_digital_output_mode == DigitalOutputMode::Effect && s_digital_effect_name == "palette")) &&
            !s_digital_palette_name.empty()) {
            cJSON_AddStringToObject(res, "palette", s_digital_palette_name.c_str());
            if (s_digital_output_mode == DigitalOutputMode::Pattern) {
                cJSON_AddStringToObject(res, "pattern_style", s_digital_pattern_style.c_str());
            }
        }
    }
    cJSON *presetObj = cJSON_CreateObject();
    light_digital_scene_add_json(presetObj, slot, scene, set);
    cJSON_AddItemToObject(res, "preset", presetObj);
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
#endif
}

static esp_err_t light_wiring_handler(httpd_req_t *req) {
    add_cors(req);
#if !APP_ROLE_LIGHT
    return role_disabled_handler(req);
#else
    if (req->method == HTTP_POST) {
        char buf[160] = {0};
        int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
        if (ret > 0) buf[ret] = '\0';
        cJSON *root = cJSON_Parse(buf);
        if (!root) {
            httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad JSON");
            return ESP_FAIL;
        }
        cJSON *sourceItem = cJSON_GetObjectItem(root, "source");
        std::string sourceValue = (cJSON_IsString(sourceItem) && sourceItem->valuestring) ? sourceItem->valuestring : "";
        const char *sourceStr = sourceValue.empty() ? "unknown" : sourceValue.c_str();
        log_light_request(req, "Wiring", sourceStr);
        cJSON *typeItem = cJSON_GetObjectItem(root, "type");
        cJSON *orderItem = cJSON_GetObjectItem(root, "order");
        cJSON *countItem = cJSON_GetObjectItem(root, "count");
        const char *typeStr = (cJSON_IsString(typeItem) && typeItem->valuestring) ? typeItem->valuestring : "";
        const char *orderStr = (cJSON_IsString(orderItem) && orderItem->valuestring) ? orderItem->valuestring : "";
        int count = cJSON_IsNumber(countItem) ? countItem->valueint : 0;
        std::string order = normalize_wiring_order(orderStr);
        const LightWiringPreset *preset = light_find_wiring_preset(typeStr);
        if (!preset) {
            cJSON_Delete(root);
            httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Unknown wiring type");
            return ESP_FAIL;
        }
        light_wiring_type_to_nvs(preset->type);
        s_light_wiring_preset = preset;
        s_light_wiring_configured = true;
        if (strcmp(preset->ui_mode, "digital") == 0) {
            if (order.empty()) {
                bool order_configured = false;
                std::string existing = light_wiring_order_from_nvs(&order_configured);
                if (!order_configured || existing.empty()) {
                    order = ADDRESSABLE_LED_GRB ? "GRB" : "RGB";
                    light_wiring_order_to_nvs(order.c_str());
                } else {
                    order = existing;
                }
            } else {
                light_wiring_order_to_nvs(order.c_str());
            }
            if (!order.empty()) {
                addressable_led_set_order(order == "GRB");
            }
            if (count > 0) {
                if (count > 600) count = 600;
                light_wiring_count_to_nvs(static_cast<uint16_t>(count));
                s_light_digital_count = static_cast<uint16_t>(count);
            }
        }
        if (light_use_rgb_controls()) {
            if (s_light_initialized) {
                s_light.setBrightness(0);
                s_light_initialized = false;
            }
            s_light_state = false;
            s_light_brightness = 0;
            s_light_rgb[0] = s_light_rgb[1] = s_light_rgb[2] = 0;
            if (light_is_pwm_rgb_mode()) {
                if (light_rgb_init() == ESP_OK) {
                    light_rgb_apply_outputs();
                }
            } else {
                light_rgb_apply_outputs();
            }
        }
        cJSON_Delete(root);
    } else {
        log_light_request(req, "Wiring", "unknown");
    }

    bool configured = false;
    std::string type = light_wiring_type_from_nvs(&configured);
    const LightWiringPreset *preset = light_find_wiring_preset(type.c_str());
    if (!preset) {
        preset = light_find_wiring_preset(kLightWiringDefaultType);
    }
    s_light_wiring_preset = preset;
    s_light_wiring_configured = configured;
    if (!preset) {
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Missing wiring preset");
        return ESP_FAIL;
    }
    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", "ok");
    cJSON_AddStringToObject(res, "type", preset->type);
    cJSON_AddStringToObject(res, "label", preset->label);
    cJSON_AddStringToObject(res, "terminals", preset->terminals);
    cJSON_AddNumberToObject(res, "channels", preset->channels);
    cJSON_AddStringToObject(res, "ui_mode", preset->ui_mode);
    std::string wiring_order = light_wiring_order_from_nvs();
    if (wiring_order.empty()) {
        wiring_order = ADDRESSABLE_LED_GRB ? "GRB" : "RGB";
    }
    if (preset && strcmp(preset->ui_mode, "digital") == 0) {
        addressable_led_set_order(wiring_order == "GRB");
        uint16_t count = light_wiring_count_from_nvs();
        if (count == 0) {
            count = s_light_digital_count;
        }
        if (count > 0) {
            cJSON_AddNumberToObject(res, "count", count);
        }
    }
    cJSON_AddStringToObject(res, "order", wiring_order.c_str());
    cJSON_AddNumberToObject(res, "version", 1);
    cJSON_AddBoolToObject(res, "configured", configured);
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
#endif
}

// Legacy status endpoint (used by provisioning captive portal); respond with ok to avoid 404 spam
static esp_err_t legacy_status_handler(httpd_req_t *req) {
    add_cors(req);
    // Answer provisioning-era /status endpoint so clients don't spin
    char ip_str[16] = "0.0.0.0";
    esp_netif_t *sta = esp_netif_get_handle_from_ifkey("WIFI_STA_DEF");
    if (sta) {
        esp_netif_ip_info_t info;
        if (esp_netif_get_ip_info(sta, &info) == ESP_OK) {
            snprintf(ip_str, sizeof(ip_str), IPSTR, IP2STR(&info.ip));
        }
    }
    cJSON *root = cJSON_CreateObject();
    cJSON_AddStringToObject(root, "state", "connected");
    cJSON_AddStringToObject(root, "staIpStr", ip_str);
    cJSON_AddStringToObject(root, "mdnsHostStr", wifiProvisioningGetHostname());
    cJSON_AddStringToObject(root, "ssid", wifiProvisioningGetSsid().c_str());
    return homeapi::sendJson(req, root);
}

// UI log sink: record client-side messages to serial
static esp_err_t log_handler(httpd_req_t *req) {
    add_cors(req);
    char buf[256] = {0};
    int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
    if (ret <= 0) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "No body");
        return ESP_FAIL;
    }
    buf[ret] = '\0';
    cJSON *root = cJSON_Parse(buf);
    if (!root) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad JSON");
        return ESP_FAIL;
    }
    cJSON *msg = cJSON_GetObjectItem(root, "msg");
    const char *text = (cJSON_IsString(msg) && msg->valuestring) ? msg->valuestring : "";
    ESP_LOGI(TAG, "%s", text);
    cJSON_Delete(root);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_sendstr(req, "{\"status\":\"ok\"}");
    return ESP_OK;
}

// Toggle server-side log categories (currently peer lookup/discover)
static esp_err_t log_settings_handler(httpd_req_t *req) {
    add_cors(req);
    char buf[128] = {0};
    int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
    if (ret <= 0) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "No body");
        return ESP_FAIL;
    }
    buf[ret] = '\0';
    cJSON *root = cJSON_Parse(buf);
    if (!root) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad JSON");
        return ESP_FAIL;
    }
    cJSON *peer_log = cJSON_GetObjectItem(root, "peer_log");
    if (cJSON_IsBool(peer_log)) {
        s_peer_log_enabled = cJSON_IsTrue(peer_log);
    }
    cJSON_Delete(root);

    cJSON *res = cJSON_CreateObject();
    cJSON_AddBoolToObject(res, "peer_log", s_peer_log_enabled);
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
}

static bool log_is_digit(char c) {
    return c >= '0' && c <= '9';
}

static size_t log_timestamp_len(const char *cursor) {
    if (!cursor || cursor[0] != '[') return 0;
    size_t remaining = strlen(cursor);
    if (remaining >= 21 &&
        log_is_digit(cursor[1]) && log_is_digit(cursor[2]) && log_is_digit(cursor[3]) && log_is_digit(cursor[4]) &&
        cursor[5] == '-' &&
        log_is_digit(cursor[6]) && log_is_digit(cursor[7]) &&
        cursor[8] == '-' &&
        log_is_digit(cursor[9]) && log_is_digit(cursor[10]) &&
        cursor[11] == ' ' &&
        log_is_digit(cursor[12]) && log_is_digit(cursor[13]) &&
        cursor[14] == ':' &&
        log_is_digit(cursor[15]) && log_is_digit(cursor[16]) &&
        cursor[17] == ':' &&
        log_is_digit(cursor[18]) && log_is_digit(cursor[19]) &&
        cursor[20] == ']') {
        size_t len = 21;
        if (cursor[len] == ' ') len++;
        return len;
    }
    if (remaining >= 6 && cursor[1] == '+') {
        size_t idx = 2;
        while (idx < remaining && log_is_digit(cursor[idx])) {
            idx++;
        }
        if (idx > 2 && (idx + 2) < remaining && cursor[idx] == 'm' && cursor[idx + 1] == 's' && cursor[idx + 2] == ']') {
            size_t len = idx + 3;
            if (cursor[len] == ' ') len++;
            return len;
        }
    }
    return 0;
}

static std::string sanitize_log_text(const char *text) {
    if (!text) return std::string();
    const char *cursor = text;
    std::string out;
    out.reserve(strlen(text));
    bool line_start = true;
    while (*cursor) {
        if (*cursor == '\x1b' && *(cursor + 1) == '[') {
            cursor += 2;
            while (*cursor) {
                char c = *cursor;
                if (c >= '@' && c <= '~') {
                    cursor++;
                    break;
                }
                cursor++;
            }
            continue;
        }
        if (*cursor == '\n') {
            out.push_back(*cursor);
            cursor++;
            line_start = true;
            continue;
        }
        size_t ts_len = log_timestamp_len(cursor);
        if (ts_len > 0) {
            if (line_start) {
                out.append(cursor, ts_len);
                line_start = false;
            }
            cursor += ts_len;
            continue;
        }
        out.push_back(*cursor);
        cursor++;
        line_start = false;
    }
    return out;
}

static const char *kLogBasePath = "/spiffs";

static void log_path_for_chunk(int day, int chunk, char *out, size_t out_len) {
    if (!out || out_len < 16) {
        if (out && out_len > 0) out[0] = '\0';
        return;
    }
    int idx = (day >= 0 && day <= 6) ? day : 0;
    int chunk_idx = (chunk >= 0) ? chunk : 0;
    snprintf(out, out_len, "%s/log_d%d_%d.txt", kLogBasePath, idx, chunk_idx);
}

static esp_err_t log_get_handler(httpd_req_t *req) {
    add_cors(req);
    int day = -1;
    bool format_text = false;
    bool include_stats = false;
    const char *q = strchr(req->uri, '?');
    if (q) {
        char param[16] = {};
        if (httpd_query_key_value(q + 1, "day", param, sizeof(param)) == ESP_OK) {
            day = atoi(param);
        }
        char format[8] = {};
        if (httpd_query_key_value(q + 1, "format", format, sizeof(format)) == ESP_OK) {
            format_text = (strcmp(format, "text") == 0);
        }
        char stats[8] = {};
        if (httpd_query_key_value(q + 1, "stats", stats, sizeof(stats)) == ESP_OK) {
            include_stats = (strcmp(stats, "1") == 0 || strcmp(stats, "true") == 0);
        }
    }
    if (day < 0 || day > 6) {
        time_t now = time(nullptr);
        if (now > 1600000000) {
            struct tm info = {};
            localtime_r(&now, &info);
            day = info.tm_wday;
        } else {
            day = 0;
        }
    }
    std::string combined;
    combined.reserve(8192 * 8);
    bool found_any = false;
    for (int i = 0; i < 8; ++i) {
        char path[40];
        log_path_for_chunk(day, i, path, sizeof(path));
        FILE *f = fopen(path, "rb");
        if (!f) {
            break;
        }
        char buf[256];
        size_t read_len = 0;
        while ((read_len = fread(buf, 1, sizeof(buf), f)) > 0) {
            found_any = true;
            combined.append(buf, read_len);
        }
        fclose(f);
    }
    if (!found_any) {
        if (format_text) {
            httpd_resp_set_type(req, "text/plain");
            httpd_resp_sendstr(req, "");
        } else {
            httpd_resp_set_type(req, "application/json");
            httpd_resp_sendstr(req, "{\"status\":\"ok\",\"day\":0,\"log\":\"\"}");
        }
        return ESP_OK;
    }
    std::string sanitized = sanitize_log_text(combined.c_str());
    if (format_text) {
        httpd_resp_set_type(req, "text/plain");
        if (include_stats) {
            char header[160];
            snprintf(header, sizeof(header),
                     "# dropped_queue=%" PRIu32 " dropped_full=%" PRIu32 " buffer=%zu max=%zu chunks=%zu chunk_size=%zu\n",
                     log_get_dropped_queue(), log_get_dropped_full(),
                     log_get_buffer_size(), log_get_max_size(),
                     log_get_chunks_per_day(), log_get_chunk_size());
            std::string out;
            out.reserve(strlen(header) + sanitized.size());
            out.append(header);
            out.append(sanitized);
            httpd_resp_send(req, out.c_str(), out.size());
        } else {
            httpd_resp_send(req, sanitized.c_str(), sanitized.size());
        }
        return ESP_OK;
    }
    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", "ok");
    cJSON_AddNumberToObject(res, "day", day);
    cJSON_AddNumberToObject(res, "dropped_queue", log_get_dropped_queue());
    cJSON_AddNumberToObject(res, "dropped_full", log_get_dropped_full());
    cJSON_AddNumberToObject(res, "buffer_size", (double)log_get_buffer_size());
    cJSON_AddNumberToObject(res, "max_size", (double)log_get_max_size());
    cJSON_AddNumberToObject(res, "chunks_per_day", (double)log_get_chunks_per_day());
    cJSON_AddNumberToObject(res, "chunk_size", (double)log_get_chunk_size());
    cJSON_AddStringToObject(res, "log", sanitized.c_str());
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
}

static esp_err_t log_cleanup_handler(httpd_req_t *req) {
    add_cors(req);
    size_t total_before = 0;
    size_t used_before = 0;
    size_t total_after = 0;
    size_t used_after = 0;
    esp_spiffs_info("storage", &total_before, &used_before);
    bool ok = log_store_clear_all();
    esp_spiffs_info("storage", &total_after, &used_after);

    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", ok ? "ok" : "error");
    cJSON *beforeObj = cJSON_CreateObject();
    cJSON_AddNumberToObject(beforeObj, "used_bytes", static_cast<double>(used_before));
    cJSON_AddNumberToObject(beforeObj, "free_bytes", static_cast<double>(total_before > used_before ? (total_before - used_before) : 0));
    cJSON_AddNumberToObject(beforeObj, "total_bytes", static_cast<double>(total_before));
    cJSON_AddItemToObject(res, "before", beforeObj);
    cJSON *afterObj = cJSON_CreateObject();
    cJSON_AddNumberToObject(afterObj, "used_bytes", static_cast<double>(used_after));
    cJSON_AddNumberToObject(afterObj, "free_bytes", static_cast<double>(total_after > used_after ? (total_after - used_after) : 0));
    cJSON_AddNumberToObject(afterObj, "total_bytes", static_cast<double>(total_after));
    cJSON_AddItemToObject(res, "after", afterObj);

    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
}

static esp_err_t log_stats_handler(httpd_req_t *req) {
    add_cors(req);
    size_t total = 0;
    size_t used = 0;
    esp_spiffs_info("storage", &total, &used);
    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "status", "ok");
    cJSON_AddNumberToObject(res, "used_bytes", static_cast<double>(used));
    cJSON_AddNumberToObject(res, "free_bytes", static_cast<double>(total > used ? (total - used) : 0));
    cJSON_AddNumberToObject(res, "total_bytes", static_cast<double>(total));
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
}

// Allow provisioning UI to close AP after success
static esp_err_t close_ap_handler(httpd_req_t *req) {
    add_cors(req);
    ESP_LOGI(TAG, "Received /close_ap request");
    wifiProvisioningCloseAp();
    const char resp[] = "{\"status\":\"ok\"}";
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, resp, HTTPD_RESP_USE_STRLEN);
    return ESP_OK;
}

static esp_err_t ota_upload_handler(httpd_req_t *req) {
    add_cors(req);
    if (!homeapi::allowed(req)) return ESP_OK;
    ESP_LOGI(TAG, "OTA upload started (size=%d)", req->content_len);
    const esp_partition_t *update_partition = esp_ota_get_next_update_partition(NULL);
    if (update_partition == NULL) {
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "No OTA partition");
        return ESP_FAIL;
    }

    if (req->content_len <= 0) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "No firmware");
        return ESP_FAIL;
    }

    if ((size_t)req->content_len > update_partition->size) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Firmware too large for partition");
        return ESP_FAIL;
    }

    esp_ota_handle_t ota_handle = 0;
    esp_err_t err = esp_ota_begin(update_partition, req->content_len, &ota_handle);
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "esp_ota_begin failed: %s", esp_err_to_name(err));
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "OTA begin failed");
        return ESP_FAIL;
    }

    int remaining = req->content_len;
    char buf[1024];
    while (remaining > 0) {
        int to_read = std::min<int>(remaining, sizeof(buf));
        int read = httpd_req_recv(req, buf, to_read);
        if (read <= 0) {
            if (read == HTTPD_SOCK_ERR_TIMEOUT) continue;
            ESP_LOGE(TAG, "OTA recv error");
            esp_ota_end(ota_handle);
            httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Recv error");
            return ESP_FAIL;
        }
        err = esp_ota_write(ota_handle, buf, read);
        if (err != ESP_OK) {
            ESP_LOGE(TAG, "esp_ota_write failed: %s", esp_err_to_name(err));
            esp_ota_end(ota_handle);
            httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Write failed");
            return ESP_FAIL;
        }
        remaining -= read;
    }

    err = esp_ota_end(ota_handle);
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "esp_ota_end failed: %s", esp_err_to_name(err));
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Finalize failed");
        return ESP_FAIL;
    }

    err = esp_ota_set_boot_partition(update_partition);
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "esp_ota_set_boot_partition failed: %s", esp_err_to_name(err));
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Set boot failed");
        return ESP_FAIL;
    }

    httpd_resp_set_type(req, "application/json");
    httpd_resp_sendstr(req, "{\"result\":\"ok\",\"reboot\":true}");
    ESP_LOGI(TAG, "OTA update written to %s, rebooting", update_partition->label);
    vTaskDelay(pdMS_TO_TICKS(200));
    esp_restart();
    return ESP_OK;
}

#if APP_ROLE_BED
static const BedPreset *findPresetByCommand(const std::string &cmd) {
    for (const auto &p : BED_PRESETS) {
        if (cmd == p.cmd) return &p;
    }
    return nullptr;
}

static bool endsWith(const std::string &text, const char *tail) {
    const size_t n = strlen(tail);
    return text.size() >= n && text.compare(text.size() - n, n, tail) == 0;
}

static int32_t secondsToMs(double seconds) {
    return (int32_t)(std::max(0.0, std::min(600.0, seconds)) * 1000);
}
#endif

static esp_err_t rpc_command_handler(httpd_req_t *req) {
#if !APP_ROLE_BED
    add_cors(req);
    httpd_resp_send_err(req, HTTPD_501_METHOD_NOT_IMPLEMENTED, "Bed role not enabled");
    return ESP_OK;
#else
    add_cors(req);
    char buf[512];
    int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
    if (ret <= 0) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "No body");
        return ESP_FAIL;
    }
    buf[ret] = '\0';

    cJSON *root = cJSON_Parse(buf);
    if (root == nullptr) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad JSON");
        return ESP_FAIL;
    }

    cJSON *cmdItem = cJSON_GetObjectItem(root, "cmd");
    cJSON *lblItem = cJSON_GetObjectItem(root, "label");
    cJSON *headMaxItem = cJSON_GetObjectItem(root, "headMax");
    cJSON *footMaxItem = cJSON_GetObjectItem(root, "footMax");
    
    if (!cJSON_IsString(cmdItem)) {
        cJSON_Delete(root);
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Missing cmd");
        return ESP_FAIL;
    }

    std::string cmd = cmdItem->valuestring;
    std::string label = (cJSON_IsString(lblItem)) ? lblItem->valuestring : "";
    
    long maxWait = 0;
    std::string savedSlot = ""; // Track which slot was modified

    int32_t headMaxMs = 0, footMaxMs = 0;
    bedDriver->getLimits(headMaxMs, footMaxMs);

    const int64_t now_ms = esp_timer_get_time() / 1000;
    ESP_LOGI(TAG, "Bed.Command recv cmd=%s label=%s ts=%lld", cmd.c_str(), label.c_str(), (long long)now_ms);

    // --- COMMAND LOGIC ---
    if (cmd == "STOP") { bedDriver->stop(); activeCommandLog = "IDLE"; } 
    else if (cmd == "HEAD_UP") { bedDriver->moveHead("UP"); activeCommandLog = "HEAD_UP"; }
    else if (cmd == "HEAD_DOWN") { bedDriver->moveHead("DOWN"); activeCommandLog = "HEAD_DOWN"; }
    else if (cmd == "FOOT_UP") { bedDriver->moveFoot("UP"); activeCommandLog = "FOOT_UP"; }
    else if (cmd == "FOOT_DOWN") { bedDriver->moveFoot("DOWN"); activeCommandLog = "FOOT_DOWN"; }
    else if (cmd == "ALL_UP") { bedDriver->moveAll("UP"); activeCommandLog = "ALL_UP"; }
    else if (cmd == "ALL_DOWN") { bedDriver->moveAll("DOWN"); activeCommandLog = "ALL_DOWN"; }
    
    // Fixed Presets
    else if (cmd == "FLAT") { maxWait = bedDriver->setTarget(0, 0); activeCommandLog = "FLAT"; }
    else if (cmd == "MAX") { maxWait = bedDriver->setTarget(headMaxMs, footMaxMs); activeCommandLog = "MAX"; }

    else if (cmd == "SET_LIMITS") {
        int32_t newHeadMs = headMaxMs;
        int32_t newFootMs = footMaxMs;
        if (cJSON_IsNumber(headMaxItem)) newHeadMs = (int32_t)(headMaxItem->valuedouble * 1000);
        if (cJSON_IsNumber(footMaxItem)) newFootMs = (int32_t)(footMaxItem->valuedouble * 1000);
        bedDriver->setLimits(newHeadMs, newFootMs);
        bedDriver->getLimits(headMaxMs, footMaxMs);
        activeCommandLog = "SET_LIMITS";
    }
    
    // Saved Presets
    else if (const BedPreset *preset = findPresetByCommand(cmd)) {
        std::string slot = preset->slot;
        maxWait = bedDriver->setTarget(bedDriver->getSavedPos((slot + "_head").c_str(), preset->headMs),
                                       bedDriver->getSavedPos((slot + "_foot").c_str(), preset->footMs));
        activeCommandLog = cmd;
    }
    else if (cmd == BED_OWN_CMD) {
        // An empty button moves nothing.
        if (!bedDriver->getSavedLabel("p3_label", "").empty()) {
            maxWait = bedDriver->setTarget(bedDriver->getSavedPos("p3_head", 0), bedDriver->getSavedPos("p3_foot", 0));
            activeCommandLog = cmd;
        }
    }

    // Any position, in seconds. setTarget keeps it inside the travel limits.
    else if (cmd == "MOVE_TO") {
        cJSON *headItem = cJSON_GetObjectItem(root, "head");
        cJSON *footItem = cJSON_GetObjectItem(root, "foot");
        if (cJSON_IsNumber(headItem) && cJSON_IsNumber(footItem)) {
            maxWait = bedDriver->setTarget(secondsToMs(headItem->valuedouble), secondsToMs(footItem->valuedouble));
            activeCommandLog = cmd;
        }
    }

    // --- SAVE LOGIC ---
    // Fill the user's own button with the current position, a name and a symbol
    else if (cmd == "SAVE_P3") {
        if (!label.empty() && label.size() <= 40) {
            cJSON *symItem = cJSON_GetObjectItem(root, "symbol");
            int32_t h, f;
            bedDriver->getLiveStatus(h, f);
            bedDriver->setSavedPos("p3_head", h);
            bedDriver->setSavedPos("p3_foot", f);
            bedDriver->setSavedLabel("p3_sym", cJSON_IsString(symItem) && strlen(symItem->valuestring) <= 8 ? symItem->valuestring : "star");
            bedDriver->setSavedLabel("p3_label", label);
            savedSlot = BED_OWN_SLOT;
        }
    }
    else if (cmd.find("SET_") == 0) {
        // Example: SET_P1_POS or SET_ZG_LABEL
        // Extract Slot (e.g. "P1")
        size_t endPos = std::string::npos;
        if (cmd.find("_POS") != std::string::npos) endPos = cmd.find("_POS");
        else if (cmd.find("_LABEL") != std::string::npos) endPos = cmd.find("_LABEL");
        
        if (endPos != std::string::npos) {
            std::string slot = cmd.substr(4, endPos - 4);
            std::transform(slot.begin(), slot.end(), slot.begin(), ::tolower); // p1
            savedSlot = slot;

            if (cmd.find("_POS") != std::string::npos) {
                int32_t h, f;
                bedDriver->getLiveStatus(h, f);
                bedDriver->setSavedPos((slot + "_head").c_str(), h);
                bedDriver->setSavedPos((slot + "_foot").c_str(), f);
            } 
            else if (cmd.find("_LABEL") != std::string::npos) {
                // FIX: Now actually saving the label to NVS
                bedDriver->setSavedLabel((slot + "_label").c_str(), label);
            }
        }
    }
    
    // --- RESET LOGIC ---
    else if (cmd.find("RESET_") == 0) {
        // RESET_P1_POS, RESET_P1_LABEL, or RESET_P1 for both. RESET_P3 empties the user's button.
        std::string slot = cmd.substr(6);
        std::transform(slot.begin(), slot.end(), slot.begin(), ::tolower);
        bool resetPos = true, resetLabel = true;
        if (endsWith(slot, "_pos")) { slot.resize(slot.size() - 4); resetLabel = false; }
        else if (endsWith(slot, "_label")) { slot.resize(slot.size() - 6); resetPos = false; }

        if (const BedPreset *preset = findBedPreset(slot.c_str())) {
            if (resetPos) {
                bedDriver->setSavedPos((slot + "_head").c_str(), preset->headMs);
                bedDriver->setSavedPos((slot + "_foot").c_str(), preset->footMs);
            }
            if (resetLabel) bedDriver->setSavedLabel((slot + "_label").c_str(), preset->label);
            savedSlot = slot;
        } else if (slot == BED_OWN_SLOT) {
            bedDriver->setSavedLabel("p3_label", "");
            savedSlot = slot;
        }
    }

    cJSON_Delete(root);

    // --- BUILD RESPONSE ---
    cJSON *res = cJSON_CreateObject();

    int32_t h, f;
    bedDriver->getLiveStatus(h, f);

    // Boot Time
    time_t now;
    time(&now);
    double bTime = (boot_epoch > 0) ? (double)boot_epoch : 1.0; 
    cJSON_AddNumberToObject(res, "bootTime", bTime);
    int64_t statusMs = esp_timer_get_time() / 1000;
    cJSON_AddNumberToObject(res, "uptime", (double)statusMs / 1000.0);
    cJSON_AddNumberToObject(res, "statusMs", (double)statusMs);

    cJSON_AddNumberToObject(res, "headPos", h / 1000.0);
    cJSON_AddNumberToObject(res, "footPos", f / 1000.0);
    cJSON_AddNumberToObject(res, "maxWait", maxWait);
    cJSON_AddNumberToObject(res, "headMax", headMaxMs / 1000.0);
    cJSON_AddNumberToObject(res, "footMax", footMaxMs / 1000.0);
    
    // FIX: Send back the saved data so the UI updates immediately
    if (!savedSlot.empty()) {
        // JS looks for 'saved_label' or 'saved_pos' to trigger updates
        if (cmd.find("_LABEL") != std::string::npos || cmd.find("RESET_") != std::string::npos) {
             cJSON_AddStringToObject(res, "saved_label", savedSlot.c_str());
        } else {
             cJSON_AddStringToObject(res, "saved_pos", savedSlot.c_str());
        }
        
        // Fetch the NEW values from NVS to confirm they stuck
        cJSON_AddNumberToObject(res, (savedSlot + "_head").c_str(), bedDriver->getSavedPos((savedSlot+"_head").c_str(), 0));
        cJSON_AddNumberToObject(res, (savedSlot + "_foot").c_str(), bedDriver->getSavedPos((savedSlot+"_foot").c_str(), 0));
        cJSON_AddStringToObject(res, (savedSlot + "_label").c_str(), bedDriver->getSavedLabel((savedSlot+"_label").c_str(), "Preset").c_str());
        if (savedSlot == BED_OWN_SLOT) {
            cJSON_AddStringToObject(res, "p3_sym", bedDriver->getSavedLabel("p3_sym", "star").c_str());
        }
    }
    // Name the target here too: the app draws from this answer before its next status call.
    cJSON_AddStringToObject(res, "activePreset", bedDriver->isMovingToTarget() ? activeCommandLog.c_str() : "");

    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);

    free(jsonStr);
    cJSON_Delete(res);

    return ESP_OK;
#endif
}

static esp_err_t rpc_status_handler(httpd_req_t *req) {
#if !APP_ROLE_BED
    add_cors(req);
    httpd_resp_send_err(req, HTTPD_501_METHOD_NOT_IMPLEMENTED, "Bed role not enabled");
    return ESP_OK;
#else
    add_cors(req);
    cJSON *res = cJSON_CreateObject();

    int32_t h, f;
    bedDriver->getLiveStatus(h, f);
    std::string hDir = "STOPPED", fDir = "STOPPED";
    bedDriver->getMotionDirs(hDir, fDir);
    int o1=1,o2=1,o3=1,o4=1;
    bedDriver->getOptoStates(o1,o2,o3,o4);
    int64_t remoteEventMs = 0;
    int32_t remoteDebounceMs = 0;
    int8_t remoteOptoIdx = -1;
    bedDriver->getRemoteEventInfo(remoteEventMs, remoteDebounceMs, remoteOptoIdx);
    int32_t headMaxMs = 0, footMaxMs = 0;
    bedDriver->getLimits(headMaxMs, footMaxMs);

    time_t now;
    time(&now);
    struct tm timeinfo;
    localtime_r(&now, &timeinfo);
    
    if (timeinfo.tm_year > (2020 - 1900) && boot_epoch == 0) {
        boot_epoch = now - (esp_timer_get_time() / 1000000);
    }
    
    double bTime = (boot_epoch > 0) ? (double)boot_epoch : 1.0; 
    cJSON_AddNumberToObject(res, "bootTime", bTime);

    int64_t statusMs = esp_timer_get_time() / 1000;
    cJSON_AddNumberToObject(res, "uptime", (double)statusMs / 1000.0);
    cJSON_AddNumberToObject(res, "statusMs", (double)statusMs);
    cJSON_AddNumberToObject(res, "headPos", h / 1000.0);
    cJSON_AddNumberToObject(res, "footPos", f / 1000.0);
    cJSON_AddNumberToObject(res, "headMax", headMaxMs / 1000.0);
    cJSON_AddNumberToObject(res, "footMax", footMaxMs / 1000.0);
    cJSON_AddStringToObject(res, "headDir", hDir.c_str());
    cJSON_AddStringToObject(res, "footDir", fDir.c_str());
    cJSON_AddNumberToObject(res, "opto1", o1);
    cJSON_AddNumberToObject(res, "opto2", o2);
    cJSON_AddNumberToObject(res, "opto3", o3);
    cJSON_AddNumberToObject(res, "opto4", o4);
    cJSON_AddNumberToObject(res, "remoteEventMs", (double)remoteEventMs);
    cJSON_AddNumberToObject(res, "remoteDebounceMs", remoteDebounceMs);
    cJSON_AddNumberToObject(res, "remoteOpto", remoteOptoIdx);

    static int64_t last_remote_event_ms = -1;
    if (remoteEventMs > 0 && remoteEventMs != last_remote_event_ms) {
        last_remote_event_ms = remoteEventMs;
    }

    for (const auto &preset : BED_PRESETS) {
        std::string base = preset.slot;
        cJSON_AddNumberToObject(res, (base + "_head").c_str(), bedDriver->getSavedPos((base + "_head").c_str(), 0));
        cJSON_AddNumberToObject(res, (base + "_foot").c_str(), bedDriver->getSavedPos((base + "_foot").c_str(), 0));
        
        // Fetch Label from NVS
        std::string lbl = bedDriver->getSavedLabel((base + "_label").c_str(), "Preset");
        cJSON_AddStringToObject(res, (base + "_label").c_str(), lbl.c_str());
    }
    // Always sent, so the app can tell an empty button from firmware without one.
    cJSON_AddNumberToObject(res, "p3_head", bedDriver->getSavedPos("p3_head", 0));
    cJSON_AddNumberToObject(res, "p3_foot", bedDriver->getSavedPos("p3_foot", 0));
    cJSON_AddStringToObject(res, "p3_label", bedDriver->getSavedLabel("p3_label", "").c_str());
    cJSON_AddStringToObject(res, "p3_sym", bedDriver->getSavedLabel("p3_sym", "star").c_str());
    // Which command the bed is driving to, for every phone, not only the one that sent it.
    cJSON_AddStringToObject(res, "activePreset", bedDriver->isMovingToTarget() ? activeCommandLog.c_str() : "");

    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);

    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
#endif
}

static esp_err_t send_sse_event(httpd_req_t *req, const char *event, const char *data) {
    std::string payload = "event: ";
    payload += event;
    payload += "\n";
    payload += "data: ";
    payload += data;
    payload += "\n\n";
    return httpd_resp_send_chunk(req, payload.c_str(), payload.size());
}

struct SseTaskCtx {
    httpd_req_t *req;
    volatile bool stop;
};

static SemaphoreHandle_t s_sse_mutex = nullptr;
static SseTaskCtx *s_sse_ctx = nullptr;

static void sse_task(void *arg) {
    SseTaskCtx *ctx = static_cast<SseTaskCtx*>(arg);
    const int64_t kPingIntervalMs = 15000;
    const int64_t kPollIntervalMs = 100;
    int64_t lastPingMs = 0;
    int64_t lastEventMs = -1;

    while (!ctx->stop) {
        int64_t nowMs = esp_timer_get_time() / 1000;
        if (nowMs - lastPingMs >= kPingIntervalMs) {
            cJSON *ping = cJSON_CreateObject();
            cJSON_AddStringToObject(ping, "type", "ping");
            cJSON_AddNumberToObject(ping, "statusMs", (double)nowMs);
            char *jsonStr = cJSON_PrintUnformatted(ping);
            esp_err_t err = send_sse_event(ctx->req, "ping", jsonStr);
            free(jsonStr);
            cJSON_Delete(ping);
            if (err != ESP_OK) break;
            lastPingMs = nowMs;
        }

#if APP_ROLE_BED
        if (bedDriver) {
            int64_t remoteEventMs = 0;
            int32_t remoteDebounceMs = 0;
            int8_t remoteOptoIdx = -1;
            bedDriver->getRemoteEventInfo(remoteEventMs, remoteDebounceMs, remoteOptoIdx);
            int64_t edgeEventMs = 0;
            int8_t edgeOptoIdx = -1;
            int8_t edgeOptoState = 1;
            bedDriver->getRemoteEdgeInfo(edgeEventMs, edgeOptoIdx, edgeOptoState);
            int ro1=1,ro2=1,ro3=1,ro4=1;
            bedDriver->getOptoRawStates(ro1, ro2, ro3, ro4);
            if (remoteEventMs > 0 && remoteEventMs != lastEventMs) {
                int o1=1,o2=1,o3=1,o4=1;
                bedDriver->getOptoStates(o1,o2,o3,o4);
                std::string hDir = "STOPPED", fDir = "STOPPED";
                bedDriver->getMotionDirs(hDir, fDir);

                cJSON *ev = cJSON_CreateObject();
                cJSON_AddStringToObject(ev, "type", "remote_event");
                cJSON_AddNumberToObject(ev, "eventMs", (double)remoteEventMs);
                cJSON_AddNumberToObject(ev, "debounceMs", remoteDebounceMs);
                cJSON_AddNumberToObject(ev, "statusMs", (double)nowMs);
                cJSON_AddNumberToObject(ev, "opto", remoteOptoIdx);
                cJSON_AddNumberToObject(ev, "opto1", o1);
                cJSON_AddNumberToObject(ev, "opto2", o2);
                cJSON_AddNumberToObject(ev, "opto3", o3);
                cJSON_AddNumberToObject(ev, "opto4", o4);
                cJSON_AddStringToObject(ev, "headDir", hDir.c_str());
                cJSON_AddStringToObject(ev, "footDir", fDir.c_str());

                char *jsonStr = cJSON_PrintUnformatted(ev);
                esp_err_t err = send_sse_event(ctx->req, "remote_event", jsonStr);
                free(jsonStr);
                cJSON_Delete(ev);
                if (err != ESP_OK) break;
                lastEventMs = remoteEventMs;
            }

            static int64_t lastEdgeMs = -1;
            if (edgeEventMs > 0 && edgeEventMs != lastEdgeMs) {
                cJSON *ev = cJSON_CreateObject();
                cJSON_AddStringToObject(ev, "type", "remote_edge");
                cJSON_AddNumberToObject(ev, "eventMs", (double)edgeEventMs);
                cJSON_AddNumberToObject(ev, "statusMs", (double)nowMs);
                cJSON_AddNumberToObject(ev, "opto", edgeOptoIdx);
                cJSON_AddNumberToObject(ev, "state", edgeOptoState);
                cJSON_AddNumberToObject(ev, "raw1", ro1);
                cJSON_AddNumberToObject(ev, "raw2", ro2);
                cJSON_AddNumberToObject(ev, "raw3", ro3);
                cJSON_AddNumberToObject(ev, "raw4", ro4);
                char *jsonStr = cJSON_PrintUnformatted(ev);
                esp_err_t err = send_sse_event(ctx->req, "remote_edge", jsonStr);
                free(jsonStr);
                cJSON_Delete(ev);
                if (err != ESP_OK) break;
                lastEdgeMs = edgeEventMs;
            }
        }
#endif

        vTaskDelay(pdMS_TO_TICKS(kPollIntervalMs));
    }

    httpd_resp_send_chunk(ctx->req, NULL, 0);
    httpd_req_async_handler_complete(ctx->req);

    if (s_sse_mutex) {
        if (xSemaphoreTake(s_sse_mutex, pdMS_TO_TICKS(100)) == pdTRUE) {
            if (s_sse_ctx == ctx) s_sse_ctx = nullptr;
            xSemaphoreGive(s_sse_mutex);
        }
    }
    free(ctx);
    vTaskDelete(nullptr);
}

static esp_err_t rpc_events_handler(httpd_req_t *req) {
#if !APP_ROLE_BED
    add_cors(req);
    httpd_resp_send_err(req, HTTPD_501_METHOD_NOT_IMPLEMENTED, "Bed role not enabled");
    return ESP_OK;
#else
    add_cors(req);
    httpd_req_t *async_req = nullptr;
    if (httpd_req_async_handler_begin(req, &async_req) != ESP_OK) {
        return ESP_FAIL;
    }

    httpd_resp_set_type(async_req, "text/event-stream");
    httpd_resp_set_hdr(async_req, "Cache-Control", "no-cache");
    httpd_resp_set_hdr(async_req, "Connection", "keep-alive");
    httpd_resp_set_hdr(async_req, "X-Accel-Buffering", "no");

    if (httpd_resp_send_chunk(async_req, ":\n\n", 3) != ESP_OK) {
        httpd_req_async_handler_complete(async_req);
        return ESP_FAIL;
    }

    if (!s_sse_mutex) {
        s_sse_mutex = xSemaphoreCreateMutex();
    }

    if (s_sse_mutex && xSemaphoreTake(s_sse_mutex, pdMS_TO_TICKS(100)) == pdTRUE) {
        if (s_sse_ctx) {
            s_sse_ctx->stop = true;
        }
        s_sse_ctx = (SseTaskCtx*)calloc(1, sizeof(SseTaskCtx));
        if (!s_sse_ctx) {
            xSemaphoreGive(s_sse_mutex);
            httpd_req_async_handler_complete(async_req);
            return ESP_FAIL;
        }
        s_sse_ctx->req = async_req;
        s_sse_ctx->stop = false;
        xSemaphoreGive(s_sse_mutex);
    } else {
        httpd_req_async_handler_complete(async_req);
        return ESP_FAIL;
    }

    if (xTaskCreate(sse_task, "sse_task", 4096, s_sse_ctx, 5, nullptr) != pdPASS) {
        if (s_sse_mutex && xSemaphoreTake(s_sse_mutex, pdMS_TO_TICKS(100)) == pdTRUE) {
            if (s_sse_ctx) {
                s_sse_ctx->stop = true;
                s_sse_ctx = nullptr;
            }
            xSemaphoreGive(s_sse_mutex);
        }
        httpd_req_async_handler_complete(async_req);
        return ESP_FAIL;
    }

    return ESP_OK;
#endif
}

// Generic handler for disabled roles/endpoints to avoid 404 spam
static esp_err_t role_disabled_handler(httpd_req_t *req) {
    add_cors(req);
    const char* name = (const char*)req->user_ctx;
    const char* role = name ? name : "disabled";
    httpd_resp_set_type(req, "application/json");
    char resp[64];
    int len = snprintf(resp, sizeof(resp), "{\"status\":\"disabled\",\"role\":\"%s\"}", role);
    httpd_resp_send(req, resp, len);
    return ESP_OK;
}

// Peer discovery: report host/ip/roles/fw for other nodes on the LAN
static esp_err_t peer_discover_handler(httpd_req_t *req) {
    add_cors(req);
    char ip_str[16] = "0.0.0.0";
    esp_netif_t *netif = esp_netif_get_handle_from_ifkey("WIFI_STA_DEF");
    esp_netif_ip_info_t ip;
    if (netif && esp_netif_get_ip_info(netif, &ip) == ESP_OK) {
        ip4addr_ntoa_r((const ip4_addr_t *)&ip.ip, ip_str, sizeof(ip_str));
    }

    std::string host = wifiProvisioningGetHostname();
    if (host.empty()) host = MDNS_HOSTNAME;
    std::string device_name;
    std::string room;
    load_labels(host, &device_name, &room);

    std::string roles = build_roles_string();
    std::string type = build_type_string();
    std::string wiring_type;
    bool wiring_configured = false;
    std::string wiring_order;
    bool wiring_order_configured = false;
    uint16_t wiring_count = 0;
    bool wiring_count_configured = false;
#if APP_ROLE_LIGHT
    wiring_type = light_wiring_type_from_nvs(&wiring_configured);
    wiring_order = light_wiring_order_from_nvs(&wiring_order_configured);
    wiring_count = light_wiring_count_from_nvs(&wiring_count_configured);
#endif

    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "id", homeapi::chipId().c_str());
    cJSON_AddStringToObject(res, "host", host.c_str());
    cJSON_AddStringToObject(res, "ip", ip_str);
#ifdef CONFIG_APP_ROLE_WATERING
    cJSON_AddNumberToObject(res, "outlets", CONFIG_WATERING_OUTLETS);
#endif
    cJSON_AddStringToObject(res, "type", type.c_str());
    cJSON_AddStringToObject(res, "roles", roles.c_str());
    cJSON_AddStringToObject(res, "device_name", device_name.c_str());
    cJSON_AddStringToObject(res, "room", room.c_str());
    cJSON_AddStringToObject(res, "fw", UI_BUILD_TAG);
#if APP_ROLE_LIGHT
    if (wiring_configured) {
        cJSON_AddStringToObject(res, "wiring_type", wiring_type.c_str());
        if (wiring_order_configured && !wiring_order.empty()) {
            cJSON_AddStringToObject(res, "wiring_order", wiring_order.c_str());
        }
        if (wiring_count_configured && wiring_count > 0) {
            cJSON_AddNumberToObject(res, "wiring_count", wiring_count);
        }
    }
#endif

    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
#if APP_ROLE_LIGHT
    if (s_peer_log_enabled) {
        if (wiring_configured) {
            ESP_LOGI(TAG, "Peer.Discover served host=%s ip=%s type=%s roles=%s wiring=%s order=%s fw=%s",
                     host.c_str(), ip_str, type.c_str(), roles.c_str(), wiring_type.c_str(),
                     wiring_order_configured ? wiring_order.c_str() : "-", UI_BUILD_TAG);
        } else {
            ESP_LOGI(TAG, "Peer.Discover served host=%s ip=%s type=%s roles=%s fw=%s",
                     host.c_str(), ip_str, type.c_str(), roles.c_str(), UI_BUILD_TAG);
        }
    }
#else
    if (s_peer_log_enabled) {
        ESP_LOGI(TAG, "Peer.Discover served host=%s ip=%s type=%s roles=%s fw=%s",
                 host.c_str(), ip_str, type.c_str(), roles.c_str(), UI_BUILD_TAG);
    }
#endif

    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
}

// "Who are you?" One answer that a page, an app or another device can rely on.
static esp_err_t device_info_handler(httpd_req_t *req) {
    add_cors(req);
    const std::string host = wifiProvisioningGetHostname();
    std::string name, room;
    load_labels(host, &name, &room);
    char ip[16] = "";
    esp_netif_ip_info_t info;
    esp_netif_t *netif = esp_netif_get_handle_from_ifkey("WIFI_STA_DEF");
    if (netif && esp_netif_get_ip_info(netif, &info) == ESP_OK) esp_ip4addr_ntoa(&info.ip, ip, sizeof(ip));

    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "id", homeapi::chipId().c_str());
    cJSON_AddNumberToObject(res, "api", 1);
    cJSON_AddStringToObject(res, "name", name.c_str());
    cJSON_AddStringToObject(res, "room", room.c_str());
    cJSON_AddStringToObject(res, "type", build_type_string().c_str());
    cJSON_AddStringToObject(res, "roles", build_roles_string().c_str());
    cJSON_AddStringToObject(res, "host", host.c_str());
    cJSON_AddStringToObject(res, "ip", ip);
    cJSON_AddStringToObject(res, "fw", UI_BUILD_TAG);
    // Only sensors this firmware really reads. Watering has none yet: its pump is still simulated.
    cJSON *sensors = cJSON_AddArrayToObject(res, "sensors");
#if APP_ROLE_BED && CONFIG_IDF_TARGET_ESP32S3
    cJSON_AddItemToArray(sensors, cJSON_CreateString("motor_current"));
#else
    (void)sensors;
#endif
#ifdef CONFIG_APP_ROLE_WATERING
    cJSON_AddNumberToObject(res, "outlets", CONFIG_WATERING_OUTLETS);
    cJSON_AddBoolToObject(res, "simulated", true);
#endif
    return homeapi::sendJson(req, res);
}

// Report local role(s) for the UI
static esp_err_t system_role_handler(httpd_req_t *req) {
    add_cors(req);
    std::string roles = build_roles_string();
    std::string type = build_type_string();

    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "role", type.c_str());
    cJSON_AddStringToObject(res, "roles", roles.c_str());
    cJSON_AddStringToObject(res, "fw", UI_BUILD_TAG);
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
}

static esp_err_t system_labels_handler(httpd_req_t *req) {
    add_cors(req);
    std::string host = wifiProvisioningGetHostname();
    if (host.empty()) host = MDNS_HOSTNAME;

    if (req->method == HTTP_POST) {
        char buf[256] = {0};
        int ret = httpd_req_recv(req, buf, sizeof(buf) - 1);
        if (ret <= 0) {
            httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "No body");
            return ESP_FAIL;
        }
        buf[ret] = '\0';
        cJSON *root = cJSON_Parse(buf);
        if (!root) {
            httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Bad JSON");
            return ESP_FAIL;
        }
        cJSON *device = cJSON_GetObjectItem(root, "device_name");
        cJSON *room = cJSON_GetObjectItem(root, "room");
        if (cJSON_IsString(device)) {
            size_t len = strlen(device->valuestring);
            if (len > kLabelMaxLen) {
                cJSON_Delete(root);
                httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "device_name too long");
                return ESP_FAIL;
            }
            esp_err_t err = label_write_to_nvs(kLabelKeyDeviceName, device->valuestring);
            if (err != ESP_OK) {
                cJSON_Delete(root);
                httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Failed to save device_name");
                return ESP_FAIL;
            }
        }
        if (cJSON_IsString(room)) {
            size_t len = strlen(room->valuestring);
            if (len > kLabelMaxLen) {
                cJSON_Delete(root);
                httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "room too long");
                return ESP_FAIL;
            }
            esp_err_t err = label_write_to_nvs(kLabelKeyRoom, room->valuestring);
            if (err != ESP_OK) {
                cJSON_Delete(root);
                httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Failed to save room");
                return ESP_FAIL;
            }
        }
        cJSON_Delete(root);
        if (s_instance) {
            s_instance->startMdns();
        }
    }

    std::string device_name;
    std::string room;
    load_labels(host, &device_name, &room);

    cJSON *res = cJSON_CreateObject();
    cJSON_AddStringToObject(res, "device_name", device_name.c_str());
    cJSON_AddStringToObject(res, "room", room.c_str());
    cJSON_AddStringToObject(res, "hostname", host.c_str());
    char *jsonStr = cJSON_PrintUnformatted(res);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    free(jsonStr);
    cJSON_Delete(res);
    return ESP_OK;
}

// Backend mDNS browse: return list of peers advertising _homeyantric._tcp
static esp_err_t peer_lookup_handler(httpd_req_t *req) {
    add_cors(req);
    mdns_result_t *results = nullptr;
    std::string self = wifiProvisioningGetHostname();
    if (self.empty()) self = MDNS_HOSTNAME;
    esp_err_t err = mdns_query_ptr("_homeyantric", "_tcp", 2000, 16, &results);
    if (err != ESP_OK && err != ESP_ERR_NOT_FOUND) {
        ESP_LOGW(TAG, "Peer.Lookup mDNS query failed: %s", esp_err_to_name(err));
    }

    cJSON *arr = cJSON_CreateArray();
    int count = 0;
    for (mdns_result_t *r = results; r != nullptr; r = r->next) {
        if (!r->hostname) continue;
        if (self == r->hostname) continue; // skip self
        cJSON *o = cJSON_CreateObject();
        cJSON_AddStringToObject(o, "host", r->hostname);
        char ip_str[16] = "0.0.0.0";
        if (r->addr && r->addr->addr.type == IPADDR_TYPE_V4) {
            ip4addr_ntoa_r((const ip4_addr_t *)&r->addr->addr.u_addr.ip4, ip_str, sizeof(ip_str));
            cJSON_AddStringToObject(o, "ip", ip_str);
        }
        if (r->txt_count > 0 && r->txt) {
            for (size_t i = 0; i < r->txt_count; ++i) {
                if (strcmp(r->txt[i].key, "id") == 0) {
                    cJSON_AddStringToObject(o, "id", r->txt[i].value);
                } else if (strcmp(r->txt[i].key, "type") == 0) {
                    cJSON_AddStringToObject(o, "type", r->txt[i].value);
                } else if (strcmp(r->txt[i].key, "roles") == 0) {
                    cJSON_AddStringToObject(o, "roles", r->txt[i].value);
                } else if (strcmp(r->txt[i].key, "outlets") == 0 && r->txt[i].value) {
                    const char *value = r->txt[i].value;
                    if (value[0] >= '1' && value[0] <= '4' && value[1] == 0)
                        cJSON_AddNumberToObject(o, "outlets", value[0] - '0');
                } else if (strcmp(r->txt[i].key, "fw") == 0) {
                    cJSON_AddStringToObject(o, "fw", r->txt[i].value);
                } else if (strcmp(r->txt[i].key, "room") == 0) {
                    cJSON_AddStringToObject(o, "room", r->txt[i].value);
                } else if (strcmp(r->txt[i].key, "device_name") == 0) {
                    cJSON_AddStringToObject(o, "device_name", r->txt[i].value);
                }
            }
        }
        cJSON_AddNumberToObject(o, "port", r->port);
        cJSON_AddItemToArray(arr, o);
        ++count;
    }
    mdns_query_results_free(results);

    char *jsonStr = cJSON_PrintUnformatted(arr);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_send(req, jsonStr, HTTPD_RESP_USE_STRLEN);
    if (s_peer_log_enabled) {
        ESP_LOGI(TAG, "Peer.Lookup returned %d peer(s)", count);
    }

    free(jsonStr);
    cJSON_Delete(arr);
    return ESP_OK;
}

// Respond to CORS preflight
static esp_err_t options_cors_handler(httpd_req_t *req) {
    add_cors(req);
    static int64_t s_last_preflight_log_us = 0;
    const int64_t now_us = esp_timer_get_time();
    if (now_us - s_last_preflight_log_us > 5000000) {
        s_last_preflight_log_us = now_us;
        ESP_LOGI(TAG, "CORS preflight %s", req->uri ? req->uri : "(null)");
    }
    httpd_resp_send(req, NULL, 0);
    return ESP_OK;
}

static void update_check_task(void *) {
    vTaskDelay(pdMS_TO_TICKS(10 * 60 * 1000));
    if (update_on_trial() && esp_ota_check_rollback_is_possible()) {
        ESP_LOGE(TAG, "The new firmware never got online. Going back to the previous one.");
        esp_ota_mark_app_invalid_rollback_and_reboot();
    }
    vTaskDelete(nullptr);
}

void NetworkManager::begin() {
    s_instance = this;
    ESP_LOGI(TAG, "Build: %s", UI_BUILD_TAG);
    xTaskCreate(update_check_task, "update_check", 3072, nullptr, 2, nullptr);

    // Initialize light GPIO (default OFF)
#if APP_ROLE_LIGHT
    bool wiring_configured = false;
    std::string wiring_type = light_wiring_type_from_nvs(&wiring_configured);
    const LightWiringPreset *preset = light_find_wiring_preset(wiring_type.c_str());
    if (!preset) {
        preset = light_find_wiring_preset(kLightWiringDefaultType);
    }
    s_light_wiring_preset = preset;
    s_light_wiring_configured = wiring_configured;
    bool use_rgb = light_use_rgb_controls();
    if (light_is_digital_mode()) {
        std::string order = light_wiring_order_from_nvs();
        if (order.empty()) {
            order = ADDRESSABLE_LED_GRB ? "GRB" : "RGB";
        }
        addressable_led_set_order(order == "GRB");
    }

    if (!use_rgb && s_light.begin((gpio_num_t)LIGHT_GPIO, true) == ESP_OK) {
        s_light_initialized = true;
    } else {
        s_light_initialized = false;
    }
    s_light_state = false;
    uint8_t last_on = 0;
    bool has_last_on = light_last_on_from_nvs(&last_on);
    uint8_t saved_brightness = light_brightness_from_nvs();
    bool saved_state = light_state_from_nvs();
    ESP_LOGI(TAG, "Light NVS last_on=%s %u", has_last_on ? "yes" : "no", last_on);
    ESP_LOGI(TAG, "Light NVS brightness=%u", saved_brightness);
    if (has_last_on) {
        if (saved_state) {
            s_light_brightness = last_on;
            light_set_brightness(s_light_brightness, false);
        }
    } else {
        s_light_brightness = saved_brightness;
        if (saved_state) {
            light_set_brightness(s_light_brightness, false);
        }
    }
#else
    s_light_initialized = false;
#endif

    wifiProvisioningConfig cfg = {
        .onSuccess = onProvisioned
    };
    esp_err_t err = wifiProvisioningStart(&cfg);
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "Provisioning start failed: %s", esp_err_to_name(err));
    }
}

void NetworkManager::startSntp() {
    if (esp_sntp_enabled()) return;  // Wi-Fi came back
    esp_sntp_setoperatingmode(SNTP_OPMODE_POLL);
    esp_sntp_setservername(0, "pool.ntp.org");
    esp_sntp_init();
}

bool NetworkManager::startWebServer() {
    s_http_server_start_attempts++;
    if (s_http_server_started || server != nullptr) {
        ESP_LOGW(TAG, "HTTP server already started; skipping start (attempt=%lu, handle=%p)",
            static_cast<unsigned long>(s_http_server_start_attempts), server);
        return s_http_server_started;
    }

    httpd_config_t config = HTTPD_DEFAULT_CONFIG();
    config.max_uri_handlers = 96; // allow extra endpoints
    config.uri_match_fn = httpd_uri_match_wildcard;
    config.lru_purge_enable = true;
    config.stack_size = 12288;

    if (httpd_start(&server, &config) == ESP_OK) {
        s_http_server_started = true;
        ESP_LOGI(TAG, "Main HTTP server started on port %d", config.server_port);
        homeapi::registerGuarded(server, &URI_IDX);
        homeapi::registerGuarded(server, &URI_INDEX);
        homeapi::registerGuarded(server, &URI_APP);
        homeapi::registerGuarded(server, &URI_STYLE);
        homeapi::registerGuarded(server, &URI_JS);
        homeapi::registerGuarded(server, &URI_VIS);
        homeapi::registerGuarded(server, &URI_LOOKS);
        homeapi::registerGuarded(server, &URI_ICON);
        homeapi::registerGuarded(server, &URI_FAVICO);
        homeapi::registerGuarded(server, &URI_SW);
        homeapi::registerGuarded(server, &URI_BRAND);
#if APP_ROLE_BED
        homeapi::registerGuarded(server, &URI_CMD);
        homeapi::registerGuarded(server, &URI_STATUS);
        homeapi::registerGuarded(server, &URI_EVENTS);
#endif
#if APP_ROLE_LIGHT
        homeapi::registerGuarded(server, &URI_LIGHT_CMD);
        homeapi::registerGuarded(server, &URI_LIGHT_STATUS);
        homeapi::registerGuarded(server, &URI_LIGHT_MIGRATE);
        homeapi::registerGuarded(server, &URI_LIGHT_BRIGHTNESS_GET);
        homeapi::registerGuarded(server, &URI_LIGHT_BRIGHTNESS_SET);
        homeapi::registerGuarded(server, &URI_LIGHT_WIRING_GET);
        homeapi::registerGuarded(server, &URI_LIGHT_WIRING_SET);
        homeapi::registerGuarded(server, &URI_LIGHT_RGB);
        homeapi::registerGuarded(server, &URI_LIGHT_RGB_TEST);
        homeapi::registerGuarded(server, &URI_LIGHT_DIGITAL_TEST);
        homeapi::registerGuarded(server, &URI_LIGHT_DIGITAL_CHASE);
        homeapi::registerGuarded(server, &URI_LIGHT_DIGITAL_WIPE);
        homeapi::registerGuarded(server, &URI_LIGHT_DIGITAL_PULSE);
        homeapi::registerGuarded(server, &URI_LIGHT_DIGITAL_RAINBOW);
        homeapi::registerGuarded(server, &URI_LIGHT_DIGITAL_STOP);
        homeapi::registerGuarded(server, &URI_LIGHT_DIGITAL_PALETTE_GET);
        homeapi::registerGuarded(server, &URI_LIGHT_DIGITAL_PALETTE_SET);
        homeapi::registerGuarded(server, &URI_LIGHT_DIGITAL_PALETTE_EFFECT);
        homeapi::registerGuarded(server, &URI_LIGHT_DIGITAL_GRADIENT);
        homeapi::registerGuarded(server, &URI_LIGHT_DIGITAL_SCROLL);
        homeapi::registerGuarded(server, &URI_LIGHT_DIGITAL_MORPH);
        homeapi::registerGuarded(server, &URI_LIGHT_DIGITAL_SWEEP);
        homeapi::registerGuarded(server, &URI_LIGHT_DIGITAL_PRESET_GET);
        homeapi::registerGuarded(server, &URI_LIGHT_DIGITAL_PRESET_SET);
        homeapi::registerGuarded(server, &URI_LIGHT_PRESET_GET);
        homeapi::registerGuarded(server, &URI_LIGHT_PRESET_SET);
#endif
        // Absorb legacy tray/curtains polls from older UIs
        homeapi::registerGuarded(server, &URI_TRAY_STATUS_DISABLED);
        homeapi::registerGuarded(server, &URI_CURTAIN_STATUS_DISABLED);
        homeapi::registerGuarded(server, &URI_OTA);
        homeapi::registerGuarded(server, &URI_LOG);
        homeapi::registerGuarded(server, &URI_LOG_SETTINGS);
        homeapi::registerGuarded(server, &URI_LOG_GET);
        homeapi::registerGuarded(server, &URI_LOG_CLEANUP);
        homeapi::registerGuarded(server, &URI_LOG_STATS);
        homeapi::registerGuarded(server, &URI_LEGACY_STATUS);
        homeapi::registerGuarded(server, &URI_CLOSE_AP);
#ifdef CONFIG_APP_ROLE_WATERING
        homeapi::registerGuarded(server, &URI_PUMP_STATUS);
        homeapi::registerGuarded(server, &URI_PUMP_COMMAND);
        static const httpd_uri_t pumpOptions = { .uri = "/rpc/Watering.Command", .method = HTTP_OPTIONS, .handler = options_cors_handler };
        homeapi::registerGuarded(server, &pumpOptions);
#endif
        homeapi::registerGuarded(server, &URI_PEER_DISCOVER);
        homeapi::registerGuarded(server, &URI_PEER_LOOKUP);
        homeapi::registerGuarded(server, &URI_SYSTEM_ROLE);
        homeapi::registerGuarded(server, &URI_SYSTEM_LABELS_GET);
        homeapi::registerGuarded(server, &URI_SYSTEM_LABELS_SET);
        homeapi::registerGuarded(server, &URI_DEVICE_INFO);
        homeapi::registerHandlers(server);
        homeapi::registerGuarded(server, &URI_OPTIONS_ALL);
    }
    return s_http_server_started;
}

void NetworkManager::startMdns() {
    // Init mDNS (may already be running from provisioning)
    esp_err_t err = mdns_init();
    if (err != ESP_OK && err != ESP_ERR_INVALID_STATE) {
        ESP_LOGE(TAG, "mDNS init failed: %s", esp_err_to_name(err));
        return;
    }
    std::string host = wifiProvisioningGetHostname();
    if (host.empty()) host = MDNS_HOSTNAME;
    mdns_hostname_set(host.c_str());
    // Avoid "service already exists" warnings by clearing any prior registrations.
    esp_err_t svc_err = mdns_service_remove("_http", "_tcp");
    if (svc_err == ESP_OK) {
        ESP_LOGI(TAG, "mDNS removed existing _http._tcp service");
    } else if (svc_err != ESP_ERR_NOT_FOUND && svc_err != ESP_ERR_INVALID_STATE) {
        ESP_LOGW(TAG, "mDNS remove _http._tcp returned %s", esp_err_to_name(svc_err));
    }
    svc_err = mdns_service_add(NULL, "_http", "_tcp", 80, NULL, 0);
    if (svc_err != ESP_OK && svc_err != ESP_ERR_INVALID_STATE && svc_err != ESP_ERR_INVALID_ARG) {
        ESP_LOGW(TAG, "mDNS http service add returned %s", esp_err_to_name(svc_err));
    }

    // Advertise custom service with role info
    svc_err = mdns_service_remove("_homeyantric", "_tcp");
    if (svc_err == ESP_OK) {
        ESP_LOGI(TAG, "mDNS removed existing _homeyantric._tcp service");
    } else if (svc_err != ESP_ERR_NOT_FOUND && svc_err != ESP_ERR_INVALID_STATE) {
        ESP_LOGW(TAG, "mDNS remove _homeyantric._tcp returned %s", esp_err_to_name(svc_err));
    }
    svc_err = mdns_service_add(NULL, "_homeyantric", "_tcp", 80, NULL, 0);
    if (svc_err != ESP_OK && svc_err != ESP_ERR_INVALID_STATE && svc_err != ESP_ERR_INVALID_ARG) {
        ESP_LOGW(TAG, "mDNS homeyantric service add returned %s", esp_err_to_name(svc_err));
    }
    std::string roles = build_roles_string();
    std::string type = build_type_string();
    std::string model = "unknown";
#if CONFIG_IDF_TARGET_ESP32
    model = "esp32";
#elif CONFIG_IDF_TARGET_ESP32S3
    model = "esp32s3";
#endif
    std::string device_name;
    std::string room;
    load_labels(host, &device_name, &room);
#ifdef CONFIG_APP_ROLE_WATERING
    std::string outlets = std::to_string(CONFIG_WATERING_OUTLETS);
#endif
    const std::string id = homeapi::chipId();
    mdns_txt_item_t txt[] = {
        { (char *)"id", (char *)id.c_str() },
        { (char *)"api", (char *)"1" },
#ifdef CONFIG_APP_ROLE_WATERING
        { (char *)"outlets", (char *)outlets.c_str() },
#endif
        { (char *)"type", (char *)type.c_str() },
        { (char *)"roles", (char *)roles.c_str() },
        { (char *)"model", (char *)model.c_str() },
        { (char *)"fw", (char *)UI_BUILD_TAG },
        { (char *)"device_name", (char *)device_name.c_str() },
        { (char *)"room", (char *)room.c_str() }
    };
    mdns_service_txt_set("_homeyantric", "_tcp", txt, sizeof(txt)/sizeof(txt[0]));
    ESP_LOGI(TAG, "mDNS _homeyantric._tcp advertised host=%s type=%s roles=%s model=%s fw=%s",
             host.c_str(), type.c_str(), roles.c_str(), model.c_str(), UI_BUILD_TAG);
}
