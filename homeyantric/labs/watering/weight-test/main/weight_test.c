// WT1 — standalone HX711 weighing-platform diagnostic (bench only).
// Reads one HX711 (channel A, gain 128) and reports counts over native USB.
// Does not configure or drive the servo (GPIO4), encoder (GPIO1/47) or any
// pump output. Calibration and tare live in the dashboard, never here.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <inttypes.h>
#include "hx711.h"
#include "driver/gpio.h"
#include "esp_rom_sys.h"
#include "esp_timer.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "sdkconfig.h"

#if !CONFIG_IDF_TARGET_ESP32S3 || !CONFIG_ESP_CONSOLE_USB_SERIAL_JTAG
#error "Select ESP32-S3 and native USB Serial/JTAG"
#endif
#if CONFIG_WT1_DT_GPIO == 4 || CONFIG_WT1_SCK_GPIO == 4 || CONFIG_WT1_DT_GPIO == 1 || \
    CONFIG_WT1_SCK_GPIO == 1 || CONFIG_WT1_DT_GPIO == 47 || CONFIG_WT1_SCK_GPIO == 47 || \
    CONFIG_WT1_DT_GPIO == CONFIG_WT1_SCK_GPIO
#error "HX711 pins must not reuse servo GPIO4, encoder GPIO1/47 or each other"
#endif

enum { PROTOCOL = 1, MIN_READ_GAP_US = 10000, HEALTH_MS = 500 };

static const gpio_num_t DT = CONFIG_WT1_DT_GPIO, SCK = CONFIG_WT1_SCK_GPIO;
static portMUX_TYPE mux = portMUX_INITIALIZER_UNLOCKED;
static hx711_monitor_t mon;

static bool read_dout(void *ctx) { (void)ctx; return gpio_get_level(DT); }
static void write_sck(void *ctx, bool high) { (void)ctx; gpio_set_level(SCK, high); }
static void delay_us(void *ctx, uint32_t us) { (void)ctx; esp_rom_delay_us(us); }
static void enter(void *ctx) { (void)ctx; taskENTER_CRITICAL(&mux); }
static void leave(void *ctx) { (void)ctx; taskEXIT_CRITICAL(&mux); }
static const hx711_io_t io = { NULL, read_dout, write_sck, delay_us, enter, leave };

static int64_t ms(void) { return esp_timer_get_time() / 1000; }

static void info(void)
{
    printf("WT1 INFO %d %d %d %u %" PRIu32 "\n", PROTOCOL, DT, SCK, mon.cfg.avg, mon.cfg.timeout_ms);
}

static long number(const char *s)
{
    if (!*s || strlen(s) > 5 || strspn(s, "0123456789") != strlen(s)) return -1;
    return atol(s);
}

static const char *command(const char *s)
{
    if (!strcmp(s, "WT1 INFO")) { info(); return "INFO"; }
    if (!strcmp(s, "WT1 CLEAR")) { hx711_monitor_restart(&mon, ms(), false, true); return "CLEAR"; }
    if (!strcmp(s, "WT1 RESTART")) {
        hx711_power_cycle(&io);
        hx711_monitor_restart(&mon, ms(), true, false);
        return "RESTART";
    }
    if (!strncmp(s, "WT1 AVG ", 8) || !strncmp(s, "WT1 TIMEOUT ", 12)) {
        bool avg = s[4] == 'A';
        long v = number(s + (avg ? 8 : 12));
        hx711_config_t c = mon.cfg;
        if (avg) c.avg = (unsigned)v; else c.timeout_ms = (uint32_t)v;
        if (v < 0 || !hx711_config_valid(c)) return "INVALID";
        mon.cfg = c;
        if (avg) hx711_monitor_restart(&mon, ms(), false, false);
        info();
        return avg ? "AVG" : "TIMEOUT";
    }
    return "UNKNOWN";
}

void app_main(void)
{
    // SCK low before it becomes an output: a long high would power the HX711 down.
    gpio_set_level(SCK, 0);
    gpio_config_t out = { .pin_bit_mask = 1ULL << SCK, .mode = GPIO_MODE_OUTPUT };
    ESP_ERROR_CHECK(gpio_config(&out));
    ESP_ERROR_CHECK(gpio_set_level(SCK, 0));
    // Pull-up: a missing DT wire reads "not ready" (timeout), never phantom data.
    gpio_config_t in = { .pin_bit_mask = 1ULL << DT, .mode = GPIO_MODE_INPUT, .pull_up_en = GPIO_PULLUP_ENABLE };
    ESP_ERROR_CHECK(gpio_config(&in));

    hx711_monitor_init(&mon, (hx711_config_t){ CONFIG_WT1_AVG, CONFIG_WT1_TIMEOUT_MS }, ms());
    info();

    char line[48];
    size_t len = 0;
    bool discard = false;
    int64_t next_health = 0, last_read_us = -MIN_READ_GAP_US;
    for (;;) {
        int64_t us = esp_timer_get_time(), now = us / 1000;
        // Data stays available until read; a 1 ms poll is ample at 10 or 80 SPS.
        // The minimum gap stops a stuck-low DT from flooding the link.
        if (us - last_read_us >= MIN_READ_GAP_US && hx711_ready(&io)) {
            hx711_frame_t f = hx711_read(&io);
            last_read_us = esp_timer_get_time();
            hx711_sample_t s;
            hx711_monitor_sample(&mon, last_read_us, f, &s);
            printf("WT1 S %" PRIu32 " %" PRId64 " %" PRId32 " %" PRId32 " %u %u\n",
                   s.seq, last_read_us / 1000, s.raw, s.filtered, s.filled, s.flags);
        }
        if (hx711_monitor_tick(&mon, now)) puts("WT1 EVENT TIMEOUT");

        char c;
        for (int i = 0; i < 48 && read(STDIN_FILENO, &c, 1) == 1; ++i) {
            if (c == '\n' || c == '\r') {
                if (len || discard) {
                    line[len] = 0;
                    printf("WT1 ACK %s\n", discard ? "INVALID" : command(line));
                }
                discard = false;
                len = 0;
            } else if (c < ' ' || c > '~' || len == sizeof line - 1) discard = true;
            else line[len++] = c;
        }
        if (now >= next_health) {
            printf("WT1 H %" PRId64 " %s %" PRIu32 " %" PRId64 " %" PRIu32 " %" PRIu32 " %" PRIu32 " %" PRIu32 " %u %" PRIu32 "\n",
                   now, hx711_state_name(mon.state), hx711_monitor_rate_mhz(&mon), hx711_monitor_age_ms(&mon, now),
                   mon.valid, mon.timeouts, mon.invalid, mon.saturated, mon.cfg.avg, mon.cfg.timeout_ms);
            next_health = now + HEALTH_MS;
        }
        vTaskDelay(1);
    }
}
