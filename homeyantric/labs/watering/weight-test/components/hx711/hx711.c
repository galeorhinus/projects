#include "hx711.h"

static void enter(const hx711_io_t *io) { if (io->enter_critical) io->enter_critical(io->ctx); }
static void leave(const hx711_io_t *io) { if (io->exit_critical) io->exit_critical(io->ctx); }

bool hx711_ready(const hx711_io_t *io) { return !io->read_dout(io->ctx); }

int32_t hx711_sign_extend(uint32_t bits)
{
    bits &= 0xFFFFFFu;
    return (bits & 0x800000u) ? (int32_t)(bits | 0xFF000000u) : (int32_t)bits;
}

bool hx711_saturated(int32_t v) { return v >= HX711_MAX || v <= HX711_MIN; }

hx711_frame_t hx711_read(const hx711_io_t *io)
{
    uint32_t bits = 0;
    // The whole transfer (~60 us) runs without preemption so that no SCK-high
    // phase can be stretched by an interrupt towards the 60 us power-down limit.
    enter(io);
    for (int i = 0; i < HX711_PULSES_A128; ++i) {
        io->write_sck(io->ctx, true);
        io->delay_us(io->ctx, 1);           // T3 >= 0.2 us; DOUT valid 0.1 us after rise
        bool level = io->read_dout(io->ctx);
        io->write_sck(io->ctx, false);
        io->delay_us(io->ctx, 1);           // T4 >= 0.2 us
        if (i < 24) bits = (bits << 1) | (level ? 1u : 0u);
    }
    bool after = io->read_dout(io->ctx);
    leave(io);
    return (hx711_frame_t){ .value = hx711_sign_extend(bits), .bits = bits, .dout_after = after };
}

void hx711_power_cycle(const hx711_io_t *io)
{
    io->write_sck(io->ctx, true);
    io->delay_us(io->ctx, HX711_POWER_DOWN_US);
    io->write_sck(io->ctx, false);
}

bool hx711_config_valid(hx711_config_t c)
{
    return c.avg >= 1 && c.avg <= HX711_AVG_MAX && c.timeout_ms >= 200 && c.timeout_ms <= 10000;
}

void hx711_monitor_restart(hx711_monitor_t *m, int64_t now_ms, bool settle, bool clear_counters)
{
    m->head = m->filled = 0;
    m->sum = 0;
    m->rate_n = m->rate_head = 0;
    m->settle = settle ? HX711_SETTLE_SAMPLES : 0;
    m->last_ready_ms = m->timeout_ref_ms = now_ms;
    if (clear_counters) {
        m->valid = m->timeouts = m->invalid = m->saturated = 0;
        m->last_valid_ms = -1;
        m->state = HX711_WAIT;
    }
}

void hx711_monitor_init(hx711_monitor_t *m, hx711_config_t cfg, int64_t now_ms)
{
    *m = (hx711_monitor_t){0};
    m->cfg = hx711_config_valid(cfg) ? cfg : (hx711_config_t){ .avg = 10, .timeout_ms = 500 };
    hx711_monitor_restart(m, now_ms, true, true);
}

void hx711_monitor_sample(hx711_monitor_t *m, int64_t now_us, hx711_frame_t f, hx711_sample_t *out)
{
    int64_t now_ms = now_us / 1000;
    m->last_ready_ms = m->timeout_ref_ms = now_ms;
    m->ready_us[m->rate_head] = now_us;
    m->rate_head = (m->rate_head + 1) % HX711_RATE_WINDOW;
    if (m->rate_n < HX711_RATE_WINDOW) m->rate_n++;

    unsigned flags = 0;
    if (!f.dout_after) {
        flags |= HX711_F_STUCK;
        m->invalid++;
        m->state = HX711_STUCK;
    } else if (hx711_saturated(f.value)) {
        flags |= HX711_F_SATURATED;
        m->saturated++;
        m->state = HX711_OK;
    } else {
        m->valid++;
        m->last_valid_ms = now_ms;
        m->state = HX711_OK;
        if (m->settle) {
            m->settle--;
            flags |= HX711_F_SETTLING;
        } else {
            if (m->filled == m->cfg.avg) m->sum -= m->window[m->head];
            else m->filled++;
            m->window[m->head] = f.value;
            m->sum += f.value;
            m->head = (m->head + 1) % m->cfg.avg;
        }
    }
    int32_t mean = 0;
    if (m->filled) {
        int64_t n = m->filled;
        mean = (int32_t)(m->sum >= 0 ? (m->sum + n / 2) / n : -((-m->sum + n / 2) / n));
    }
    *out = (hx711_sample_t){ .seq = ++m->seq, .raw = f.value, .filtered = mean,
                             .filled = m->filled, .flags = flags };
}

bool hx711_monitor_tick(hx711_monitor_t *m, int64_t now_ms)
{
    if (now_ms - m->timeout_ref_ms < (int64_t)m->cfg.timeout_ms) return false;
    m->timeouts++;
    m->timeout_ref_ms = now_ms;
    m->state = HX711_TIMEOUT;
    // A reconnected or re-powered chip needs to settle; stale averages are discarded.
    m->head = m->filled = 0;
    m->sum = 0;
    m->rate_n = m->rate_head = 0;
    m->settle = HX711_SETTLE_SAMPLES;
    return true;
}

uint32_t hx711_monitor_rate_mhz(const hx711_monitor_t *m)
{
    if (m->rate_n < 3) return 0;
    unsigned newest = (m->rate_head + HX711_RATE_WINDOW - 1) % HX711_RATE_WINDOW;
    unsigned oldest = (m->rate_head + HX711_RATE_WINDOW - m->rate_n) % HX711_RATE_WINDOW;
    int64_t span = m->ready_us[newest] - m->ready_us[oldest];
    if (span <= 0) return 0;
    return (uint32_t)(((int64_t)(m->rate_n - 1) * 1000000000LL + span / 2) / span);
}

int64_t hx711_monitor_age_ms(const hx711_monitor_t *m, int64_t now_ms)
{
    return m->last_valid_ms < 0 ? -1 : now_ms - m->last_valid_ms;
}

const char *hx711_state_name(hx711_state_t s)
{
    switch (s) {
    case HX711_OK: return "OK";
    case HX711_TIMEOUT: return "TIMEOUT";
    case HX711_STUCK: return "STUCK";
    default: return "WAIT";
    }
}
