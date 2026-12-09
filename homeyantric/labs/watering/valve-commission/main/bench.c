#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <inttypes.h>
#include "as5600.h"
#include "model.h"
#include "driver/i2c_master.h"
#include "driver/rmt_tx.h"
#include "esp_timer.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"

#if !CONFIG_IDF_TARGET_ESP32S3 || !CONFIG_ESP_CONSOLE_USB_SERIAL_JTAG
#error "Select ESP32-S3 and native USB Serial/JTAG"
#endif

static rmt_channel_handle_t tx;
static rmt_encoder_handle_t copy;
static rmt_symbol_word_t frame;
static i2c_master_dev_handle_t sensor;
static as5600_track_t track;
static as5600_sample_t sample;
static mark_t first,last,goal;
static int pulse;
static int64_t now,started,anchor,quiet_since,initial_error;
static bool driving;

static int read_register(void *ctx,uint8_t reg,uint8_t *dst,size_t n)
{
    return i2c_master_transmit_receive(ctx,&reg,1,dst,n,20);
}
static void off(void)
{
    if (!driving) return;
    ESP_ERROR_CHECK(rmt_disable(tx));
    ESP_ERROR_CHECK(rmt_tx_wait_all_done(tx,100));
    ESP_ERROR_CHECK(rmt_enable(tx));
    driving=false;
}
static void clear_session(void)
{
    off();
    first=last=goal=(mark_t){0};
    pulse=0;
}
static bool settled(void)
{
    return track.continuous && pulse && !driving && now-quiet_since>=400 && now-started>=850;
}
static void move(int width)
{
    frame=(rmt_symbol_word_t){.level0=1,.duration0=width,.level1=0,.duration1=20000-width};
    rmt_transmit_config_t cfg={.loop_count=40};
    ESP_ERROR_CHECK(rmt_transmit(tx,copy,&frame,sizeof frame,&cfg));
    driving=true;
    started=quiet_since=now;
    anchor=track.unwrapped;
    pulse=width;
}
static int number(const char *s)
{
    if (!*s || strlen(s)>4 || strspn(s,"0123456789")!=strlen(s)) return -1;
    return atoi(s);
}
static const char *command(const char *s)
{
    if (!strcmp(s,"VC1 OFF")) {off(); pulse=0;goal=(mark_t){0};return "OFF";}
    if (!strcmp(s,"VC1 RESET")) {clear_session();return "CLEARED";}
    if (!track.continuous) return "NO_TRACK";
    if (driving) return "BUSY";
    if (!strncmp(s,"VC1 MOVE ",9)) {
        int us=number(s+9);
        if (us<500 || us>2500) return "INVALID_WIDTH";
        goal=(mark_t){0}; move(us); return "MOVE";
    }
    if (!strcmp(s,"VC1 FIRST") || !strcmp(s,"VC1 LAST")) {
        if (!settled()) return "NOT_SETTLED";
        mark_t m={pulse,track.unwrapped};
        if (!strcmp(s,"VC1 FIRST")) {first=m;last=(mark_t){0};}
        else if (vc_span(first,m)) last=m;
        else return "INVALID_SPAN";
        goal=(mark_t){0};return "SAVED";
    }
    if (!strncmp(s,"VC1 TEST ",9)) {
        mark_t m=vc_target(first,last,number(s+9));
        if (!m.us) return "NO_TARGET";
        goal=m;initial_error=llabs(goal.counts-track.unwrapped);move(goal.us);return "TEST";
    }
    return "UNKNOWN";
}
void app_main(void)
{
    rmt_tx_channel_config_t rc={.gpio_num=4,.clk_src=RMT_CLK_SRC_DEFAULT,
        .resolution_hz=1000000,.mem_block_symbols=48,.trans_queue_depth=1};
    rmt_copy_encoder_config_t cc={};
    ESP_ERROR_CHECK(rmt_new_tx_channel(&rc,&tx));
    ESP_ERROR_CHECK(rmt_new_copy_encoder(&cc,&copy));
    ESP_ERROR_CHECK(rmt_enable(tx));
    i2c_master_bus_handle_t bus;
    i2c_master_bus_config_t bc={.i2c_port=I2C_NUM_0,.sda_io_num=1,.scl_io_num=47,
        .clk_source=I2C_CLK_SRC_DEFAULT,.glitch_ignore_cnt=7};
    ESP_ERROR_CHECK(i2c_new_master_bus(&bc,&bus));
    i2c_device_config_t dc={.dev_addr_length=I2C_ADDR_BIT_LEN_7,.device_address=AS5600_ADDR,.scl_speed_hz=100000};
    ESP_ERROR_CHECK(i2c_master_bus_add_device(bus,&dc,&sensor));
    char line[48]; size_t len=0; bool discard=false;
    int64_t report=0,previous=0;
    for (;;) {
        int err=as5600_read(read_register,sensor,&sample);
        now=esp_timer_get_time()/1000;
        if (now-previous>150 || err) {clear_session();as5600_reset(&track);}
        previous=now;
        if (!err && as5600_update(&track,&sample)==AS5600_REFERENCE) quiet_since=now;
        if (!track.continuous) clear_session();
        if (llabs(track.unwrapped-anchor)>3) {anchor=track.unwrapped;quiet_since=now;}
        if (driving && goal.us && now-started>=400 && initial_error>24 &&
                llabs(goal.counts-track.unwrapped)>initial_error-8) {
            off();pulse=0;puts("VC1 EVENT NO_PROGRESS");
        }
        if (driving && now-started>=820) off();
        char c;
        for (int i=0;i<48 && read(STDIN_FILENO,&c,1)==1;++i) {
            if (c=='\n') {
                line[len]=0;
                printf("VC1 ACK %s\n",discard?"INVALID":command(line));
                discard=false;len=0;report=0;
            } else if (c<' ' || c>'~' || len==sizeof(line)-1) discard=true;
            else line[len++]=c;
        }
        if (now>=report) {
            printf("VC1 STATE %d %d %d %d %d %" PRId64 " %u %d %d %" PRId64 " %d %" PRId64 " %d %" PRId64 "\n",
                track.continuous,driving,settled(),pulse,sample.raw,track.unwrapped,sample.status,
                sample.agc,first.us,first.counts,last.us,last.counts,goal.us,goal.counts);
            report=now+100;
        }
        vTaskDelay(pdMS_TO_TICKS(20));
    }
}
