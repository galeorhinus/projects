// VC3 weighing channel: WT1 protocol 1 on the shared native USB port.
// Ported from labs/watering/weight-test/main/weight_test.c (same pins, same
// lines, same commands); that standalone app is unchanged. Differences:
//  - acquisition runs in its own task pinned to core 1 (the valve loop owns
//    core 0 and the serial reader);
//  - commands arrive from the valve loop's reader and are applied under a
//    mutex shared with the acquisition task;
//  - lines are printed outside the mutex, one printf per line, so a slow USB
//    host never holds up a command and lines never interleave mid-line.
// Calibration and tare stay in the workbench, never here.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <inttypes.h>
#include "weigh.h"
#include "hx711.h"
#include "driver/gpio.h"
#include "esp_rom_sys.h"
#include "esp_timer.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "freertos/semphr.h"

// C001 / PB-PPD-R02 J1: DT GPIO5, SCK GPIO6. Must not reuse servo GPIO4,
// encoder GPIO1/47 or pump GPIO7.
enum { DT_GPIO = 5, SCK_GPIO = 6, INIT_AVG = 10, INIT_TIMEOUT_MS = 500,
       PROTOCOL = 1, MIN_READ_GAP_US = 10000, HEALTH_MS = 500,
       TASK_STACK = 4096, TASK_PRIO = 5, TASK_CORE = 1 };

static const gpio_num_t DT = DT_GPIO, SCK = SCK_GPIO;
static portMUX_TYPE mux = portMUX_INITIALIZER_UNLOCKED;
static SemaphoreHandle_t lock;
static hx711_monitor_t mon;

static bool read_dout(void *ctx) { (void)ctx; return gpio_get_level(DT); }
static void write_sck(void *ctx, bool high) { (void)ctx; gpio_set_level(SCK, high); }
static void delay_us(void *ctx, uint32_t us) { (void)ctx; esp_rom_delay_us(us); }
static void enter(void *ctx) { (void)ctx; taskENTER_CRITICAL(&mux); }
static void leave(void *ctx) { (void)ctx; taskEXIT_CRITICAL(&mux); }
static const hx711_io_t io = { NULL, read_dout, write_sck, delay_us, enter, leave };

static int64_t ms(void) { return esp_timer_get_time() / 1000; }

// Caller holds the lock or is the only user.
static void info_locked(char *out, size_t n)
{
    snprintf(out, n, "WT1 INFO %d %d %d %u %" PRIu32 "\n", PROTOCOL, DT, SCK, mon.cfg.avg, mon.cfg.timeout_ms);
}

static long number(const char *s)
{
    if (!*s || strlen(s) > 5 || strspn(s, "0123456789") != strlen(s)) return -1;
    return atol(s);
}

bool weigh_owns(const char *line) { return !strncmp(line, "WT1 ", 4); }

const char *weigh_command(const char *s)
{
    char info[64] = "";
    const char *ack = "UNKNOWN";
    xSemaphoreTake(lock, portMAX_DELAY);
    if (!strcmp(s, "WT1 INFO")) { info_locked(info, sizeof info); ack = "INFO"; }
    else if (!strcmp(s, "WT1 CLEAR")) { hx711_monitor_restart(&mon, ms(), false, true); ack = "CLEAR"; }
    else if (!strcmp(s, "WT1 RESTART")) {
        hx711_power_cycle(&io);
        hx711_monitor_restart(&mon, ms(), true, false);
        ack = "RESTART";
    } else if (!strncmp(s, "WT1 AVG ", 8) || !strncmp(s, "WT1 TIMEOUT ", 12)) {
        bool avg = s[4] == 'A';
        long v = number(s + (avg ? 8 : 12));
        hx711_config_t c = mon.cfg;
        if (avg) c.avg = (unsigned)v; else c.timeout_ms = (uint32_t)v;
        if (v < 0 || !hx711_config_valid(c)) ack = "INVALID";
        else {
            mon.cfg = c;
            if (avg) hx711_monitor_restart(&mon, ms(), false, false);
            info_locked(info, sizeof info);
            ack = avg ? "AVG" : "TIMEOUT";
        }
    }
    xSemaphoreGive(lock);
    if (*info) fputs(info, stdout);
    return ack;
}

static void weigh_task(void *arg)
{
    (void)arg;
    int64_t next_health = 0, last_read_us = -MIN_READ_GAP_US;
    char sample[96], health[128];
    for (;;) {
        sample[0] = health[0] = 0;
        bool timeout;
        xSemaphoreTake(lock, portMAX_DELAY);
        int64_t us = esp_timer_get_time(), now = us / 1000;
        // Data stays available until read; a 1 ms poll is ample at 10 or 80 SPS.
        // The minimum gap stops a stuck-low DT from flooding the link.
        if (us - last_read_us >= MIN_READ_GAP_US && hx711_ready(&io)) {
            hx711_frame_t f = hx711_read(&io);
            last_read_us = esp_timer_get_time();
            hx711_sample_t s;
            hx711_monitor_sample(&mon, last_read_us, f, &s);
            snprintf(sample, sizeof sample, "WT1 S %" PRIu32 " %" PRId64 " %" PRId32 " %" PRId32 " %u %u\n",
                     s.seq, last_read_us / 1000, s.raw, s.filtered, s.filled, s.flags);
        }
        timeout = hx711_monitor_tick(&mon, now);
        if (now >= next_health) {
            snprintf(health, sizeof health, "WT1 H %" PRId64 " %s %" PRIu32 " %" PRId64 " %" PRIu32 " %" PRIu32 " %" PRIu32 " %" PRIu32 " %u %" PRIu32 "\n",
                     now, hx711_state_name(mon.state), hx711_monitor_rate_mhz(&mon), hx711_monitor_age_ms(&mon, now),
                     mon.valid, mon.timeouts, mon.invalid, mon.saturated, mon.cfg.avg, mon.cfg.timeout_ms);
            next_health = now + HEALTH_MS;
        }
        xSemaphoreGive(lock);
        if (*sample) fputs(sample, stdout);
        if (timeout) fputs("WT1 EVENT TIMEOUT\n", stdout);
        if (*health) fputs(health, stdout);
        vTaskDelay(1);
    }
}

void weigh_start(void)
{
    // SCK low before it becomes an output: a long high would power the HX711 down.
    gpio_set_level(SCK, 0);
    gpio_config_t out = { .pin_bit_mask = 1ULL << SCK, .mode = GPIO_MODE_OUTPUT };
    ESP_ERROR_CHECK(gpio_config(&out));
    ESP_ERROR_CHECK(gpio_set_level(SCK, 0));
    // Pull-up: a missing DT wire reads "not ready" (timeout), never phantom data.
    gpio_config_t in = { .pin_bit_mask = 1ULL << DT, .mode = GPIO_MODE_INPUT, .pull_up_en = GPIO_PULLUP_ENABLE };
    ESP_ERROR_CHECK(gpio_config(&in));
    lock = xSemaphoreCreateMutex();
    hx711_monitor_init(&mon, (hx711_config_t){ INIT_AVG, INIT_TIMEOUT_MS }, ms());
    char info[64];
    info_locked(info, sizeof info);
    fputs(info, stdout);
    if (xTaskCreatePinnedToCore(weigh_task, "weigh", TASK_STACK, NULL, TASK_PRIO, NULL, TASK_CORE) != pdPASS)
        fputs("WT1 EVENT TASK_FAILED\n", stdout);
}
