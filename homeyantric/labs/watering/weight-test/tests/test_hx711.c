// Host tests: bit-banged protocol against a simulated HX711, and the monitor.
#include <assert.h>
#include <stdio.h>
#include "hx711.h"

typedef struct {
    uint32_t word;      // 24-bit conversion to shift out
    int rises;          // SCK rising edges seen in this transfer
    bool sck, ready, stuck_low;
    int crit_depth, max_crit;
    uint32_t high_us, max_high_us;
    int pulses_outside_critical;
} sim_t;

static bool sim_dout(void *c)
{
    sim_t *s = c;
    if (s->stuck_low) return false;
    if (s->rises == 0) return !s->ready;                       // ready = low
    if (s->rises <= 24) return (s->word >> (24 - s->rises)) & 1;
    return true;                                               // after 25th: high
}
static void sim_sck(void *c, bool high)
{
    sim_t *s = c;
    if (high && !s->sck) {
        s->rises++;
        s->high_us = 0;
        if (!s->crit_depth) s->pulses_outside_critical++;
    }
    s->sck = high;
}
static void sim_delay(void *c, uint32_t us)
{
    sim_t *s = c;
    if (s->sck) {
        s->high_us += us;
        if (s->high_us > s->max_high_us) s->max_high_us = s->high_us;
    }
}
static void sim_enter(void *c) { sim_t *s = c; if (++s->crit_depth > s->max_crit) s->max_crit = s->crit_depth; }
static void sim_exit(void *c) { ((sim_t *)c)->crit_depth--; }

static hx711_frame_t transfer(sim_t *s, uint32_t word)
{
    hx711_io_t io = { s, sim_dout, sim_sck, sim_delay, sim_enter, sim_exit };
    s->word = word; s->rises = 0; s->ready = true;
    assert(hx711_ready(&io));
    hx711_frame_t f = hx711_read(&io);
    assert(s->rises == 25);          // channel A gain 128 on the next conversion
    assert(!s->sck);                 // left low
    assert(s->crit_depth == 0 && s->max_crit == 1 && s->pulses_outside_critical == 0);
    assert(s->max_high_us < 50);     // well under the 60 us power-down threshold
    return f;
}

static void protocol(void)
{
    sim_t s = {0};
    const struct { uint32_t w; int32_t v; } cases[] = {
        {0x000000, 0}, {0x000001, 1}, {0x7FFFFF, 0x7FFFFF}, {0x800000, -0x800000},
        {0xFFFFFF, -1}, {0x123456, 0x123456}, {0xFEDCBA, -0x012346},
    };
    for (unsigned i = 0; i < sizeof cases / sizeof *cases; ++i) {
        hx711_frame_t f = transfer(&s, cases[i].w);
        assert(f.bits == cases[i].w && f.value == cases[i].v && f.dout_after);
    }
    assert(hx711_saturated(0x7FFFFF) && hx711_saturated(-0x800000));
    assert(!hx711_saturated(0x7FFFFE) && !hx711_saturated(-0x7FFFFF));

    s.stuck_low = true;
    hx711_io_t io = { &s, sim_dout, sim_sck, sim_delay, sim_enter, sim_exit };
    s.rises = 0;
    hx711_frame_t f = hx711_read(&io);
    assert(!f.dout_after && f.value == 0);

    // Deliberate power cycle is the only long SCK-high interval.
    s.max_high_us = 0;
    hx711_power_cycle(&io);
    assert(s.max_high_us >= 60 && !s.sck);
}

static hx711_frame_t frame(int32_t v) { return (hx711_frame_t){ .value = v, .bits = (uint32_t)v & 0xFFFFFF, .dout_after = true }; }

static void monitor(void)
{
    hx711_monitor_t m;
    hx711_sample_t out;
    assert(!hx711_config_valid((hx711_config_t){0, 500}) && !hx711_config_valid((hx711_config_t){65, 500}));
    assert(!hx711_config_valid((hx711_config_t){4, 199}) && hx711_config_valid((hx711_config_t){64, 10000}));
    hx711_monitor_init(&m, (hx711_config_t){ 4, 500 }, 0);
    assert(m.state == HX711_WAIT && hx711_monitor_age_ms(&m, 50) == -1 && hx711_monitor_rate_mhz(&m) == 0);

    // First four conversions settle and stay out of the average.
    int64_t t = 0;
    for (int i = 0; i < HX711_SETTLE_SAMPLES; ++i) {
        t += 100000;
        hx711_monitor_sample(&m, t, frame(999999), &out);
        assert(out.flags == HX711_F_SETTLING && out.filled == 0);
    }
    const int32_t values[] = { -100, -102, -98, -104, -106 };
    for (int i = 0; i < 5; ++i) {
        t += 100000;
        hx711_monitor_sample(&m, t, frame(values[i]), &out);
        assert(out.flags == 0 && out.raw == values[i]);
    }
    assert(out.filled == 4 && out.filtered == -103);         // mean of last four: -410/4 = -102.5 -> -103
    assert(m.state == HX711_OK && m.valid == 9 && out.seq == 9);
    assert(hx711_monitor_rate_mhz(&m) == 10000);              // 10.000 Hz
    assert(hx711_monitor_age_ms(&m, t / 1000 + 250) == 250);

    // Saturation is counted and excluded from the filter and the age.
    t += 100000;
    hx711_monitor_sample(&m, t, frame(HX711_MAX), &out);
    assert(out.flags == HX711_F_SATURATED && out.filtered == -103 && m.saturated == 1);
    assert(hx711_monitor_age_ms(&m, t / 1000) == 100);

    // Stuck DOUT is invalid.
    t += 100000;
    hx711_monitor_sample(&m, t, (hx711_frame_t){ .value = 0, .dout_after = false }, &out);
    assert(out.flags == HX711_F_STUCK && m.invalid == 1 && m.state == HX711_STUCK);

    // Timeouts: one per elapsed period; recovery resettles and clears the window.
    int64_t now = t / 1000;
    assert(!hx711_monitor_tick(&m, now + 499));
    assert(hx711_monitor_tick(&m, now + 500) && m.state == HX711_TIMEOUT && m.timeouts == 1);
    assert(!hx711_monitor_tick(&m, now + 900));
    assert(hx711_monitor_tick(&m, now + 1000) && m.timeouts == 2);
    t = (now + 1100) * 1000;
    hx711_monitor_sample(&m, t, frame(5), &out);
    assert(out.flags == HX711_F_SETTLING && out.filled == 0 && m.state == HX711_OK);

    // Restart keeps counters unless asked; clear resets everything.
    hx711_monitor_restart(&m, now, false, false);
    assert(m.timeouts == 2 && m.settle == 0 && m.filled == 0);
    hx711_monitor_sample(&m, t + 100000, frame(-7), &out);
    assert(out.filtered == -7 && out.filled == 1);
    hx711_monitor_restart(&m, now, true, true);
    assert(m.timeouts == 0 && m.valid == 0 && m.state == HX711_WAIT && m.settle == HX711_SETTLE_SAMPLES);

    // Window of one follows the raw value exactly; full window evicts oldest.
    hx711_monitor_init(&m, (hx711_config_t){ 2, 500 }, 0);
    m.settle = 0;
    hx711_monitor_sample(&m, 1000, frame(10), &out);
    hx711_monitor_sample(&m, 2000, frame(20), &out); assert(out.filtered == 15);
    hx711_monitor_sample(&m, 3000, frame(40), &out); assert(out.filtered == 30 && out.filled == 2);
    hx711_monitor_sample(&m, 4000, frame(-41), &out); assert(out.filtered == -1);  // -0.5 rounds away from zero
}

int main(void)
{
    protocol();
    monitor();
    puts("PASS hx711 protocol (25 pulses, sign extension, SCK-high bound, stuck DOUT) and monitor (settle, average, rate, saturation, timeout, restart)");
    return 0;
}
