#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <inttypes.h>
#include "as5600.h"
#include "model.h"
#include "driver/i2c_master.h"
#include "driver/rmt_tx.h"
#include "driver/gpio.h"
#include "driver/ledc.h"
#include "esp_timer.h"
#include "nvs.h"
#include "nvs_flash.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#ifdef VC3
#include "weigh.h"   // VC3 build (labs/watering/bench-vc3): WT1 weighing on the same port
#endif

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
// Held-pulse mode (VC1 HOLD): a continuous 50 Hz train, refilled from the main
// loop in VC_HOLD_FRAMES transactions so a width change starts on a frame
// boundary. Ends on OFF, tracking loss or an expired host lease.
static bool holding;
static volatile uint32_t done_count;
static uint32_t queued_count;
static int64_t host_seen,stream_next;
static int stream_ms;

// Pump channel (VC2). LEDC drives GPIO7: idle low when off, idle high for a
// steady run, a 50% square wave for a tone. A one-shot esp_timer forces the
// output low at the end of the run even if this loop is stalled (flash write,
// I2C timeout); the loop then reports the stop.
#define PUMP_MODE LEDC_LOW_SPEED_MODE
#define PUMP_CH LEDC_CHANNEL_0
#define PUMP_TIMER LEDC_TIMER_0
enum { PUMP_RES_BITS = 10 };
static vc_pump_t pump;
static esp_timer_handle_t pump_deadline;
static void pump_low(void) { ledc_stop(PUMP_MODE,PUMP_CH,0); }
static void pump_deadline_cb(void *arg) { pump_low(); }
static void pump_output(int mode,int hz)
{
    if (mode==VC_PUMP_TONE) {
        ledc_set_freq(PUMP_MODE,PUMP_TIMER,hz);
        ledc_set_duty(PUMP_MODE,PUMP_CH,1u<<(PUMP_RES_BITS-1));
        ledc_update_duty(PUMP_MODE,PUMP_CH);
    } else ledc_stop(PUMP_MODE,PUMP_CH,mode==VC_PUMP_STEADY);
}
static void pump_stop(int reason)
{
    pump_low();
    esp_timer_stop(pump_deadline);
    int ran=(int)(now-pump.started);
    if (vc_pump_stop(&pump,reason)) printf("VC1 EVENT PUMP_OFF %s %d\n",vc_stop_name(reason),ran);
}
static const char *pump_command(const char *s)
{
    static char reply[64];
    if (!strcmp(s,"GET")) {
        snprintf(reply,sizeof reply,"PUMP %d %d %d %s %" PRIu32,pump.mode,pump.hz,vc_pump_left(&pump,now),vc_stop_name(pump.stop),pump.runs);
        return reply;
    }
    if (!strcmp(s,"OFF")) {pump_stop(VC_STOP_CMD);return "PUMP_OFF";}
    int mode,hz=0,ms; char tail;
    if (sscanf(s,"RUN %5d%c",&ms,&tail)==1) mode=VC_PUMP_STEADY;
    else if (sscanf(s,"TONE %4d %5d%c",&hz,&ms,&tail)==2) mode=VC_PUMP_TONE;
    else return "UNKNOWN";
    const char *why=vc_pump_start(&pump,mode,hz,ms,now,driving);
    if (why) return why;
    pump_output(mode,hz);
    esp_timer_start_once(pump_deadline,(uint64_t)ms*1000);
    printf("VC1 EVENT PUMP_ON %d %d %d\n",mode,pump.hz,ms);
    return "PUMP_ON";
}

static bool on_done(rmt_channel_handle_t ch,const rmt_tx_done_event_data_t *ev,void *ctx)
{
    done_count++;
    return false;
}
static void send(int frames)
{
    rmt_transmit_config_t cfg={.loop_count=frames};
    ESP_ERROR_CHECK(rmt_transmit(tx,copy,&frame,sizeof frame,&cfg));
    queued_count++;
}

// Assembly calibration in NVS. The record is written only with the PWM off,
// because a flash write stalls the cache and could delay pulse refills.
static nvs_handle_t store;
static esp_err_t store_err=ESP_FAIL;
static const char *cal_load(vc_cal_record_t *r)
{
    if (store_err!=ESP_OK) return "STORE_UNAVAILABLE";
    size_t n=0;
    esp_err_t e=nvs_get_blob(store,"cal",NULL,&n);
    if (e==ESP_ERR_NVS_NOT_FOUND) return "NONE";
    if (e!=ESP_OK) return "CORRUPT";
    if (n==sizeof(vc_cal_v1_record_t)) {        // saved by version 1 firmware: five outlets
        vc_cal_v1_record_t old;
        if (nvs_get_blob(store,"cal",&old,&n)!=ESP_OK || !vc_cal_from_v1(&old,&r->cal)) return "CORRUPT";
        vc_cal_seal(r);
        return NULL;
    }
    if (n!=sizeof *r || nvs_get_blob(store,"cal",r,&n)!=ESP_OK || !vc_cal_intact(r)) return "CORRUPT";
    return NULL;
}
static void cal_print(void)
{
    vc_cal_record_t r; const char *why=cal_load(&r);
    if (why) {printf("VC1 CAL %s\n",why);return;}
    char text[240]; vc_cal_format(&r.cal,text,sizeof text);
    printf("VC1 CAL %s %08" PRIx32 "\n",text,r.crc);
}
static const char *cal_command(const char *s)
{
    if (!strcmp(s,"GET")) {cal_print();return "CAL";}
    if (driving) return "BUSY";
    if (pump.mode) return "PUMP_ACTIVE";
    if (store_err!=ESP_OK) return "STORE_UNAVAILABLE";
    if (!strcmp(s,"CLEAR")) {
        esp_err_t e=nvs_erase_key(store,"cal");
        if ((e!=ESP_OK && e!=ESP_ERR_NVS_NOT_FOUND) || nvs_commit(store)!=ESP_OK) return "STORE_ERROR";
        return "CAL_CLEARED";
    }
    if (!strncmp(s,"SAVE ",5)) {
        vc_cal_record_t r={0},back;
        if (!vc_cal_parse(s+5,&r.cal) || !vc_cal_valid(&r.cal)) return "INVALID_CAL";
        vc_cal_seal(&r);
        if (nvs_set_blob(store,"cal",&r,sizeof r)!=ESP_OK || nvs_commit(store)!=ESP_OK) return "STORE_ERROR";
        if (cal_load(&back) || memcmp(&back,&r,sizeof r)) return "READBACK_MISMATCH";
        cal_print();
        return "CAL_SAVED";
    }
    return "UNKNOWN";
}

static int read_register(void *ctx,uint8_t reg,uint8_t *dst,size_t n)
{
    return i2c_master_transmit_receive(ctx,&reg,1,dst,n,20);
}
static void off(void)
{
    if (!driving) return;
    if (holding) {
        // Let queued frames finish (at most VC_HOLD_DEPTH*VC_HOLD_FRAMES*20 ms)
        // so the last pulse is never truncated.
        holding=false;
        if (rmt_tx_wait_all_done(tx,200)!=ESP_OK) {
            ESP_ERROR_CHECK(rmt_disable(tx));
            ESP_ERROR_CHECK(rmt_tx_wait_all_done(tx,100));
            ESP_ERROR_CHECK(rmt_enable(tx));
        }
        puts("VC1 EVENT HOLD_END");
    } else {
        ESP_ERROR_CHECK(rmt_disable(tx));
        ESP_ERROR_CHECK(rmt_tx_wait_all_done(tx,100));
        ESP_ERROR_CHECK(rmt_enable(tx));
    }
    queued_count=done_count;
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
    send(40);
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
    // OFF is an all-stop: servo pulse and pump.
    if (!strcmp(s,"VC1 OFF")) {pump_stop(VC_STOP_CMD);off(); pulse=0;goal=(mark_t){0};return "OFF";}
#ifdef VC3
    if (!strcmp(s,"VC1 VERSION")) return "VC3";
#else
    if (!strcmp(s,"VC1 VERSION")) return "VC2";
#endif
    // The pump does not need encoder tracking, so the buzzer and MOSFET can be
    // checked without the valve. Dosing at an outlet is sequenced by the host.
    if (!strncmp(s,"VC1 PUMP ",9)) return pump_command(s+9);
    if (!strcmp(s,"VC1 PING")) return "PONG";
    if (!strncmp(s,"VC1 RATE ",9)) {
        int ms=number(s+9);
        if (!vc_rate_ok(ms)) return "INVALID_RATE";
        stream_ms=ms;stream_next=0;return "RATE";
    }
    if (!strncmp(s,"VC1 CAL ",8)) return cal_command(s+8);
    if (!strcmp(s,"VC1 RESET")) {pump_stop(VC_STOP_RESET);clear_session();return "CLEARED";}
    // A move request while pumping stops the pump and is refused, checked
    // before tracking so a move sent after tracking loss still stops it.
    if (pump.mode && (!strncmp(s,"VC1 HOLD ",9) || !strncmp(s,"VC1 MOVE ",9) || !strncmp(s,"VC1 TEST ",9))) {
        pump_stop(VC_STOP_MOTION);return "PUMP_ACTIVE";
    }
    if (!track.continuous) return "NO_TRACK";
    if (!strncmp(s,"VC1 HOLD ",9)) {
        int us=number(s+9);
        if (!vc_width_ok(us)) return "INVALID_WIDTH";
        if (driving && !holding) return "BUSY";
        // A single aligned 32-bit store; a queued transaction picks it up.
        frame=(rmt_symbol_word_t){.level0=1,.duration0=us,.level1=0,.duration1=20000-us};
        if (!holding) {holding=driving=true;started=now;}
        goal=(mark_t){0};pulse=us;quiet_since=now;anchor=track.unwrapped;
        return "HOLD";
    }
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
    // Pump gate low before anything else; the 10k pulldown holds it during reset.
    gpio_set_level(VC_PUMP_GPIO,0);
    gpio_set_direction(VC_PUMP_GPIO,GPIO_MODE_OUTPUT);
    ledc_timer_config_t lt={.speed_mode=PUMP_MODE,.duty_resolution=PUMP_RES_BITS,.timer_num=PUMP_TIMER,
        .freq_hz=2000,.clk_cfg=LEDC_AUTO_CLK};
    ESP_ERROR_CHECK(ledc_timer_config(&lt));
    ledc_channel_config_t lc={.gpio_num=VC_PUMP_GPIO,.speed_mode=PUMP_MODE,.channel=PUMP_CH,
        .timer_sel=PUMP_TIMER,.duty=0,.hpoint=0};
    ESP_ERROR_CHECK(ledc_channel_config(&lc));
    pump_low();
    esp_timer_create_args_t ta={.callback=pump_deadline_cb,.name="pump"};
    ESP_ERROR_CHECK(esp_timer_create(&ta,&pump_deadline));
    rmt_tx_channel_config_t rc={.gpio_num=4,.clk_src=RMT_CLK_SRC_DEFAULT,
        .resolution_hz=1000000,.mem_block_symbols=48,.trans_queue_depth=VC_HOLD_DEPTH};
    rmt_copy_encoder_config_t cc={};
    ESP_ERROR_CHECK(rmt_new_tx_channel(&rc,&tx));
    ESP_ERROR_CHECK(rmt_new_copy_encoder(&cc,&copy));
    rmt_tx_event_callbacks_t cbs={.on_trans_done=on_done};
    ESP_ERROR_CHECK(rmt_tx_register_event_callbacks(tx,&cbs,NULL));
    ESP_ERROR_CHECK(rmt_enable(tx));
    i2c_master_bus_handle_t bus;
    i2c_master_bus_config_t bc={.i2c_port=I2C_NUM_0,.sda_io_num=1,.scl_io_num=47,
        .clk_source=I2C_CLK_SRC_DEFAULT,.glitch_ignore_cnt=7};
    ESP_ERROR_CHECK(i2c_new_master_bus(&bc,&bus));
    i2c_device_config_t dc={.dev_addr_length=I2C_ADDR_BIT_LEN_7,.device_address=AS5600_ADDR,.scl_speed_hz=100000};
    ESP_ERROR_CHECK(i2c_master_bus_add_device(bus,&dc,&sensor));
    // Do not erase on version/full errors: report instead and run without a store.
    store_err=nvs_flash_init();
    if (store_err==ESP_OK) store_err=nvs_open("vc1",NVS_READWRITE,&store);
    if (store_err!=ESP_OK) printf("VC1 EVENT STORE_UNAVAILABLE %s\n",esp_err_to_name(store_err));
    cal_print();
#ifdef VC3
    weigh_start();
#endif
    char line[160]; size_t len=0; bool discard=false;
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
        if (driving && !holding && now-started>=820) off();
        if (holding && vc_lease_expired(now,host_seen,VC_LEASE_MS)) {off();pulse=0;puts("VC1 EVENT LEASE_EXPIRED");}
        if (stream_ms && vc_lease_expired(now,host_seen,VC_STREAM_LEASE_MS)) stream_ms=0;
        int due=vc_pump_due(&pump,now,host_seen);
        if (due) pump_stop(due);
        for (int n=vc_hold_refill(holding,queued_count,done_count);n>0;--n) send(VC_HOLD_FRAMES);
        char c;
        for (int i=0;i<sizeof(line) && read(STDIN_FILENO,&c,1)==1;++i) {
            if (c=='\n') {
                line[len]=0;
#ifdef VC3
                // Weighing commands are answered by the weighing channel and do
                // not renew the actuator lease: only valve-link traffic keeps a
                // held pulse, the stream or a pump run alive.
                if (!discard && weigh_owns(line)) {
                    printf("WT1 ACK %s\n",weigh_command(line));
                    len=0;
                    continue;
                }
#endif
                host_seen=now;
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
        if (stream_ms && now>=stream_next) {
            printf("VC1 E %" PRId64 " %d %d %" PRId64 " %u %d %d %d\n",now,track.continuous,sample.raw,
                track.unwrapped,sample.status,sample.agc,holding,pulse);
            stream_next=now+stream_ms;
        }
        vTaskDelay(pdMS_TO_TICKS(20));
    }
}
