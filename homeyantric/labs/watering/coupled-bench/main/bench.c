#include <stdio.h>
#include <unistd.h>
#include "as5600.h"
#include "gate.h"
#include "loopback.h"
#include "driver/i2c_master.h"
#include "driver/rmt_tx.h"
#include "esp_random.h"
#include "esp_timer.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"

#if !CONFIG_IDF_TARGET_ESP32S3 || !CONFIG_ESP_CONSOLE_USB_SERIAL_JTAG
#error "This bench requires ESP32-S3 and the native USB Serial/JTAG console"
#endif

static int reg_read(void *dev, uint8_t reg, uint8_t *out, size_t n)
{
    return i2c_master_transmit_receive(dev, &reg, 1, out, n, 25);
}

void app_main(void)
{
#if CONFIG_BENCH_LOOPBACK
    loopback_init();
#endif
    rmt_channel_handle_t tx;
    rmt_encoder_handle_t enc;
    rmt_tx_channel_config_t t = {.gpio_num=4, .clk_src=RMT_CLK_SRC_DEFAULT,
        .resolution_hz=1000000, .mem_block_symbols=48, .trans_queue_depth=1};
    ESP_ERROR_CHECK(rmt_new_tx_channel(&t, &tx));
    rmt_copy_encoder_config_t copy = {};
    ESP_ERROR_CHECK(rmt_new_copy_encoder(&copy, &enc));
    ESP_ERROR_CHECK(rmt_enable(tx));

    i2c_master_bus_handle_t bus;
    i2c_master_dev_handle_t dev;
    i2c_master_bus_config_t b = {.i2c_port=I2C_NUM_0, .sda_io_num=1, .scl_io_num=47,
        .clk_source=I2C_CLK_SRC_DEFAULT, .glitch_ignore_cnt=7};
    ESP_ERROR_CHECK(i2c_new_master_bus(&b, &bus));
    i2c_device_config_t d = {.device_address=AS5600_ADDR, .dev_addr_length=I2C_ADDR_BIT_LEN_7,
        .scl_speed_hz=100000};
    ESP_ERROR_CHECK(i2c_master_bus_add_device(bus, &d, &dev));
    gate_t gate = {0};
    char line[48]; size_t used=0; bool discard=false;
    int64_t next_report=0;
    while (1) {
        as5600_sample_t s;
        int err=as5600_read(reg_read,dev,&s);
        bool ok=!err && s.detected && !s.weak && !s.strong;
        int64_t now=esp_timer_get_time()/1000;
        if (!ok || now >= gate.expires) gate=(gate_t){0};
        if (now >= next_report) {
            if (err) printf("SENSOR error=%d\n",err);
            else printf("SENSOR raw=%u deg=%.2f MD=%d ML=%d MH=%d AGC=%u magnitude=%u\n",
                s.raw,as5600_degrees(s.raw),s.detected,s.weak,s.strong,s.agc,s.magnitude);
#if CONFIG_BENCH_LOOPBACK
            loopback_status();
#endif
            next_report=now+250;
        }
        // IDF's default USB Serial/JTAG console VFS reads without blocking.
        char c;
        for (int i=0; i<64 && read(STDIN_FILENO,&c,1)==1; ++i) {
            if (c=='\n' || c=='\r') {
                if (!used && !discard) continue;
                line[used]=0;
                unsigned pulse=command(&gate, discard?"":line, esp_timer_get_time()/1000, ok, esp_random());
                used=0; discard=false;
                if (pulse) {
                    if (as5600_read(reg_read,dev,&s) || !s.detected || s.weak || s.strong) {
                        puts("Refused: encoder not ready.");
                        break;
                    }
                    // Entire waveform fits in RMT RAM. No infinite PWM or host-timed stop.
                    rmt_symbol_word_t wave[3];
                    for (int j=0;j<3;++j) wave[j]=(rmt_symbol_word_t){
                        .level0=1,.duration0=pulse,.level1=0,.duration1=20000-pulse};
                    rmt_transmit_config_t once={.loop_count=0};
#if CONFIG_BENCH_LOOPBACK
                    if (!loopback_ready()) {
                        puts("Refused: GPIO10 not idle low for 250 ms.");
                        break;
                    }
#endif
                    ESP_ERROR_CHECK(rmt_transmit(tx,enc,wave,sizeof wave,&once));
                    ESP_ERROR_CHECK(rmt_tx_wait_all_done(tx,200));
#if CONFIG_BENCH_LOOPBACK
                    loopback_report(pulse);
#endif
                    printf("BURST complete width_us=%u frames=3 output=idle\n",pulse);
                    break;
                } else if (gate.pulse) printf("PREVIEW %u us; within 15 s enter CONFIRM %08X\n",gate.pulse,gate.token);
                else puts("Idle; pending preview cleared.");
            } else if (c<' ' || c>'~' || used>=sizeof line-1) discard=true;
            else line[used++]=c;
        }
        vTaskDelay(pdMS_TO_TICKS(20));
    }
}
