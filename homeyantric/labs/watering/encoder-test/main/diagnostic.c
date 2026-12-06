#include <inttypes.h>
#include <stdio.h>
#include "poller.h"
#include "driver/gpio.h"
#include "driver/i2c_master.h"
#include "esp_check.h"
#include "esp_timer.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "sdkconfig.h"

#if !CONFIG_IDF_TARGET_ESP32S3
#error "H024 is intended for the ESP32-S3 N16R8 carrier"
#endif

enum { TIMEOUT_MS = 25 };
typedef struct {
    i2c_master_bus_handle_t bus;
    i2c_master_dev_handle_t device;
} transport_t;

static int probe(void *ctx)
{
    return i2c_master_probe(((transport_t *)ctx)->bus, AS5600_ADDR, TIMEOUT_MS);
}

static bool allowed_pin(int pin)
{
    return GPIO_IS_VALID_OUTPUT_GPIO(pin) && pin != 0 && pin != 3 && pin != 4 &&
           pin != 19 && pin != 20 && (pin < 26 || pin > 37) &&
           (pin < 43 || pin > 46);
}

static int read_reg(void *device, uint8_t reg, uint8_t *dst, size_t count)
{
    return i2c_master_transmit_receive(((transport_t *)device)->device, &reg, 1, dst, count, TIMEOUT_MS);
}

static void emit(int64_t ms, const char *event, esp_err_t err, unsigned errors,
                 unsigned segment, const as5600_sample_t *s, const as5600_track_t *t)
{
    const bool valid = s && t->continuous;
#ifdef CONFIG_H024_CSV
    printf("H024,%" PRId64 ",0x36,%s,%s,%u,%u,%d,", ms, event, esp_err_to_name(err),
           errors, segment, valid);
    if (s) printf("%u,%.4f,%u,%d,%d,%d,%u,%u", s->raw, as5600_degrees(s->raw),
                  s->status,s->detected,s->weak,s->strong,s->agc,s->magnitude);
    else printf(",,,,,,,");
    if (valid) printf(",%d,%.4f,%" PRId64 ",%.4f", t->delta, as5600_degrees(t->delta),
                      t->unwrapped, as5600_degrees(t->unwrapped));
    else printf(",,,,");
#else
    printf("%" PRId64 " ms addr=0x36 %s (%s), errors=%u segment=%u valid=%d",
           ms,event,esp_err_to_name(err),errors,segment,valid);
    if (s) printf(" raw=%u (%.3f deg) status=0x%02x MD=%d ML=%d MH=%d AGC=%u magnitude=%u",
                  s->raw,as5600_degrees(s->raw),s->status,s->detected,s->weak,s->strong,s->agc,s->magnitude);
    if (valid) printf(" delta=%+d (%+.3f deg) unwrapped=%" PRId64 " (%.3f deg)",
                      t->delta,as5600_degrees(t->delta),t->unwrapped,as5600_degrees(t->unwrapped));
#endif
    putchar('\n');
}

void app_main(void)
{
    if (!allowed_pin(CONFIG_H024_SDA) || !allowed_pin(CONFIG_H024_SCL) ||
        CONFIG_H024_SDA == CONFIG_H024_SCL) {
        ESP_LOGE("H024","Invalid or reserved SDA/SCL; bus not started");
        return;
    }
    i2c_master_bus_config_t config = {
        .i2c_port = I2C_NUM_0, .sda_io_num = CONFIG_H024_SDA, .scl_io_num = CONFIG_H024_SCL,
        .clk_source = I2C_CLK_SRC_DEFAULT, .glitch_ignore_cnt = 7
    };
    i2c_master_bus_handle_t bus;
    ESP_ERROR_CHECK(i2c_new_master_bus(&config, &bus));
    i2c_device_config_t sensor = {
        .dev_addr_length = I2C_ADDR_BIT_LEN_7, .device_address = AS5600_ADDR, .scl_speed_hz = 100000
    };
    i2c_master_dev_handle_t device;
    ESP_ERROR_CHECK(i2c_master_bus_add_device(bus, &sensor, &device));
#ifdef CONFIG_H024_CSV
    puts("H024,timestamp_ms,addr,event,esp_result,comm_errors,segment,valid,raw12,encoder_deg,status,MD,ML,MH,agc,magnitude,delta_counts,delta_deg,unwrapped_counts,unwrapped_deg");
#endif
    transport_t context = {bus, device};
    poller_t poller = {0};
    for (;;) {
        const int64_t ms = esp_timer_get_time()/1000;
        const reading_t r = poll_once(&poller, ms, probe, read_reg, &context);
        emit(ms, r.event, r.err, poller.errors, poller.segment,
             r.err ? NULL : &r.sample, &poller.track);
        if (r.err == ESP_ERR_TIMEOUT) {
            esp_err_t reset = i2c_master_bus_reset(bus);
            if (reset != ESP_OK)
                emit(ms, "reset_error", reset, ++poller.errors, poller.segment, NULL, &poller.track);
        }
        vTaskDelay(pdMS_TO_TICKS(poller.delay_ms));
    }
}
