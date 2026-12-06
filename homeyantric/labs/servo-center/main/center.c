#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include "driver/ledc.h"
#include "driver/uart.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "esp_err.h"
#include "driver/gpio.h"
#include "esp_timer.h"
#include "sdkconfig.h"

enum { PERIOD = 20000, TICKS = 1 << 14, HARD_MIN = 500, HARD_MAX = 2500 };
static int low = HARD_MIN, high = HARD_MAX, requested = 1500, applied = 0;
static bool enabled;

// The pump is never armed by legacy servo commands. A timed run requires
// PSTOP -> a fresh PWM -> settle -> PRUN, and consumes that sequence.
static int pump_pin = -1;
static bool pump_armed, pump_active;
static int64_t pump_deadline, pump_moved;
static esp_timer_handle_t cutoff;

#if CONFIG_BENCH_PUMP
static void cutoff_callback(void *unused)
{
    (void)unused;
    gpio_set_level(pump_pin, 0);
}

#endif

static void pump_stop(void)
{
    if (pump_pin >= 0) ESP_ERROR_CHECK(gpio_set_level(pump_pin, 0));
    if (cutoff) esp_timer_stop(cutoff); // Already expired or idle is harmless.
    pump_active = pump_armed = false;
    pump_moved = 0;
}

static void pump_init(void)
{
#if CONFIG_BENCH_PUMP
    int pin = CONFIG_BENCH_PUMP_GPIO;
    // Exclude servo, UART0, native USB, strapping and flash/PSRAM pins on S3.
    if (pin <= 0 || pin == 3 || pin == 4 || pin == 19 || pin == 20 ||
        (pin >= 26 && pin <= 37) || pin == 43 || pin == 44 || pin == 45 || pin == 46 ||
        !GPIO_IS_VALID_OUTPUT_GPIO(pin)) return;
    pump_pin = pin;
    ESP_ERROR_CHECK(gpio_set_level(pin, 0));
    ESP_ERROR_CHECK(gpio_set_direction(pin, GPIO_MODE_OUTPUT));
    const esp_timer_create_args_t args = {.callback = cutoff_callback, .name = "pump_cutoff"};
    ESP_ERROR_CHECK(esp_timer_create(&args, &cutoff));
#endif
}

static bool set_pulse(int us)
{
    if (pump_active) { pump_stop(); return false; }
    if (us < low || us > high) return false;
    int duty = (us * TICKS + PERIOD / 2) / PERIOD;
    // Round inward at limits; LEDC's tick is about 1.22 us.
    if (duty * PERIOD < low * TICKS) duty++;
    if (duty * PERIOD > high * TICKS) duty--;
    ESP_ERROR_CHECK(ledc_set_duty(LEDC_LOW_SPEED_MODE, LEDC_CHANNEL_0, duty));
    ESP_ERROR_CHECK(ledc_update_duty(LEDC_LOW_SPEED_MODE, LEDC_CHANNEL_0));
    // Allow the new duty to latch at the next 50 Hz period before reporting it.
    vTaskDelay(pdMS_TO_TICKS(25) + 1);
    unsigned readback = ledc_get_duty(LEDC_LOW_SPEED_MODE, LEDC_CHANNEL_0);
    applied = (readback * PERIOD + TICKS / 2) / TICKS;
    if (pump_armed) pump_moved = esp_timer_get_time();
    requested = us;
    enabled = true;
    return true;
}

static bool number(const char *text, int min, int max, int *out)
{
    if (!text || !*text) return false;
    char *end;
    long n = strtol(text, &end, 10);
    if (*end || n < min || n > max) return false;
    *out = (int)n;
    return true;
}

static void dispatch(char *line)
{
    char *ctx = NULL;
    char *op = strtok_r(line, " ", &ctx);
    if (!op) return;
    const char *tag = NULL;
    if (op[0] == '@') {
        tag = op + 1;
        if (!*tag || strlen(tag) > 20 || strspn(tag,"0123456789abcdef") != strlen(tag)) return;
        op = strtok_r(NULL, " ", &ctx);
    }
    char *a = strtok_r(NULL, " ", &ctx);
    char *b = strtok_r(NULL, " ", &ctx);
    bool ok = op && !strtok_r(NULL, " ", &ctx);
    int x, y;
    if (ok && !strcmp(op,"STATUS")) ok = !a;
    else if (ok && tag && !strcmp(op,"PCHECK")) ok = !a && pump_pin >= 0;
    else if (ok && tag && !strcmp(op,"PSTOP")) {
        ok = !a && pump_pin >= 0;
        if (ok) { pump_stop(); pump_armed = true; }
    } else if (ok && tag && !strcmp(op,"PRUN")) {
        int64_t now = esp_timer_get_time();
        ok = !b && number(a,100,3000,&x) && enabled && pump_pin >= 0 &&
             !pump_active && pump_armed && pump_moved && now - pump_moved >= 500000;
        if (ok) {
            pump_armed = false;
            pump_deadline = now + x * 1000LL;
            ESP_ERROR_CHECK(gpio_set_level(pump_pin, 1));
            ok = esp_timer_start_once(cutoff, x * 1000LL) == ESP_OK;
            if (ok) pump_active = true;
            else pump_stop();
        }
    } else if (ok && !strcmp(op,"ANGLE")) {
        ok = !b && number(a,-1350,1350,&x) && set_pulse(500 + ((x+1350)*2000+1350)/2700);
    } else if (ok && tag && !strcmp(op,"PWM")) {
        ok = !b && number(a,low,high,&x) && set_pulse(x);
    } else if (ok && tag && !strcmp(op,"LIMITS")) {
        ok = number(a,HARD_MIN,HARD_MAX,&x) && number(b,HARD_MIN,HARD_MAX,&y) && y-x >= 2;
        if (ok && enabled) {
            int duty = ledc_get_duty(LEDC_LOW_SPEED_MODE, LEDC_CHANNEL_0);
            ok = requested >= x && requested <= y && duty*PERIOD >= x*TICKS && duty*PERIOD <= y*TICKS;
        }
        if (ok) { low = x; high = y; }
    } else if (ok && tag && !strcmp(op,"OFF") && !a) {
        pump_stop();
        ESP_ERROR_CHECK(ledc_stop(LEDC_LOW_SPEED_MODE, LEDC_CHANNEL_0, 0));
        enabled = false;
        applied = 0;
    } else ok = false;
    if (tag) {
        if (ok) printf("ACK %s %d %d %d %d %d\n",tag,enabled,applied,requested,low,high);
        else printf("ACK %s ERROR\n",tag);
    } else if (ok && enabled) {
        printf("SERVO %ld %d\n",lround((requested-1500)*1.35),applied);
    } else puts("SERVO ERROR");
    fflush(stdout);
}

void app_main(void)
{
    pump_init();
    const ledc_timer_config_t timer = {
        .speed_mode = LEDC_LOW_SPEED_MODE, .timer_num = LEDC_TIMER_0,
        .duty_resolution = LEDC_TIMER_14_BIT, .freq_hz = 1000000 / PERIOD, .clk_cfg = LEDC_AUTO_CLK,
    };
    ESP_ERROR_CHECK(ledc_timer_config(&timer));
    const ledc_channel_config_t channel = {
        .gpio_num = 4, .speed_mode = timer.speed_mode, .channel = LEDC_CHANNEL_0,
        .timer_sel = timer.timer_num, .duty = 0,
    };
    ESP_ERROR_CHECK(ledc_channel_config(&channel));
    ESP_ERROR_CHECK(uart_driver_install(UART_NUM_0, 256, 0, 0, NULL, 0));
    puts("Design D bench ready; PWM off");
    char line[96];
    size_t used = 0;
    for (;;) {
        if (pump_active && esp_timer_get_time() >= pump_deadline) pump_stop();
        uint8_t ch;
        if (uart_read_bytes(UART_NUM_0,&ch,1,pump_active ? 1 : portMAX_DELAY) != 1 || ch == '\r') continue;
        if (ch != '\n') {
            if (used < sizeof(line)) line[used++] = ch;
            continue;
        }
        if (used < sizeof(line) && !memchr(line,0,used)) {
            line[used] = 0;
            dispatch(line);
        }
        used = 0;
    }
}
