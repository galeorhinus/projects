#include "sdkconfig.h"
#if CONFIG_BENCH_LOOPBACK
#include "loopback.h"
#include "driver/gpio.h"
#include "esp_timer.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include <stdio.h>
#include <stdlib.h>

#define INPUT GPIO_NUM_10
static portMUX_TYPE lock=portMUX_INITIALIZER_UNLOCKED;
static unsigned total, baseline, used;
static int64_t last_edge, ts[6];
static int levels[6];
static bool capture;

static void edge(void *unused)
{
    portENTER_CRITICAL_ISR(&lock);
    ++total;
    last_edge=esp_timer_get_time();
    if (capture && used<6) {
        ts[used]=last_edge;
        levels[used++]=gpio_get_level(INPUT);
    }
    portEXIT_CRITICAL_ISR(&lock);
}

void loopback_init(void)
{
    gpio_config_t cfg={.pin_bit_mask=1ULL<<INPUT, .mode=GPIO_MODE_INPUT,
        .pull_down_en=GPIO_PULLDOWN_ENABLE, .intr_type=GPIO_INTR_ANYEDGE};
    ESP_ERROR_CHECK(gpio_config(&cfg));
    last_edge=esp_timer_get_time();
    ESP_ERROR_CHECK(gpio_install_isr_service(0));
    ESP_ERROR_CHECK(gpio_isr_handler_add(INPUT,edge,NULL));
}

void loopback_status(void)
{
    portENTER_CRITICAL(&lock);
    unsigned n=total;
    int level=gpio_get_level(INPUT);
    portEXIT_CRITICAL(&lock);
    printf("LOOP GPIO10=%d total_edges=%u\n",level,n);
}

bool loopback_ready(void)
{
    portENTER_CRITICAL(&lock);
    capture=!gpio_get_level(INPUT) && esp_timer_get_time()-last_edge>=250000;
    used=0;
    baseline=total;
    bool ready=capture;
    portEXIT_CRITICAL(&lock);
    return ready;
}

void loopback_report(unsigned pulse)
{
    // Observe a further 100 ms after TX ends to detect unwanted repeats.
    vTaskDelay(pdMS_TO_TICKS(100));
    portENTER_CRITICAL(&lock);
    capture=false;
    unsigned n=total-baseline;
    int level=gpio_get_level(INPUT);
    portEXIT_CRITICAL(&lock);
    bool ok=n==6 && used==6 && level==0;
    printf("LOOP result edges=%u final_level=%d",n,level);
    for (unsigned i=1;i<used;i+=2) {
        long width=(long)(ts[i]-ts[i-1]);
        printf(" high%u_us=%ld",i/2+1,width);
        ok=ok && levels[i-1]==1 && levels[i]==0 && labs(width-(long)pulse)<=50;
        if (i>=3) {
            long period=(long)(ts[i-1]-ts[i-3]);
            printf(" period%u_us=%ld",i/2,period);
            ok=ok && labs(period-20000)<=50;
        }
    }
    printf(" %s\n",ok?"PASS":"FAIL");
}
#endif
