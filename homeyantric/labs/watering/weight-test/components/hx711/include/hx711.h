#pragma once
// Portable HX711 driver and acquisition monitor (WT1).
//
// No ESP-IDF, RTOS or dashboard dependency: the platform supplies pin, delay
// and critical-section callbacks, and a millisecond/microsecond clock. The
// same code runs in the bench lab and in host tests, and is intended to be
// imported unchanged by future production firmware.
#include <stdbool.h>
#include <stdint.h>
#ifdef __cplusplus
extern "C" {
#endif

enum {
    HX711_MIN = -0x800000,            // 24-bit two's-complement range
    HX711_MAX = 0x7FFFFF,
    HX711_PULSES_A128 = 25,           // 24 data clocks + 1 selects channel A, gain 128
    HX711_POWER_DOWN_US = 100,        // datasheet: SCK high > 60 us powers down
    HX711_SETTLE_SAMPLES = 4,         // datasheet: 4 conversions (400 ms at 10 SPS)
    HX711_AVG_MAX = 64,
    HX711_RATE_WINDOW = 16,
};

typedef struct {
    void *ctx;
    bool (*read_dout)(void *ctx);           // true = high
    void (*write_sck)(void *ctx, bool high);
    void (*delay_us)(void *ctx, uint32_t us);
    // Optional: keep each SCK-high interval short by preventing preemption
    // and interrupts for the ~60 us transfer. NULL on hosts.
    void (*enter_critical)(void *ctx);
    void (*exit_critical)(void *ctx);
} hx711_io_t;

typedef struct {
    int32_t value;      // sign-extended
    uint32_t bits;      // raw 24-bit word
    bool dout_after;    // DOUT level after the final pulse (expected high)
} hx711_frame_t;

// DOUT low means a conversion is ready.
bool hx711_ready(const hx711_io_t *io);
// Clock out one conversion (channel A, gain 128). Call only when ready.
// SCK is left low. Each high phase lasts about 1 us plus GPIO overhead.
hx711_frame_t hx711_read(const hx711_io_t *io);
// Hold SCK high long enough to enter power-down, then low: the chip resets
// to channel A gain 128 and restarts conversion (settling required).
void hx711_power_cycle(const hx711_io_t *io);
int32_t hx711_sign_extend(uint32_t bits);
bool hx711_saturated(int32_t value);

// ---------------- acquisition monitor (pure, no I/O) ----------------
typedef enum { HX711_WAIT, HX711_OK, HX711_TIMEOUT, HX711_STUCK } hx711_state_t;

enum {  // per-sample flags
    HX711_F_SATURATED = 1,
    HX711_F_SETTLING = 2,
    HX711_F_STUCK = 4,      // DOUT did not return high after the read
};

typedef struct {
    unsigned avg;           // moving-average window, 1..HX711_AVG_MAX
    uint32_t timeout_ms;    // data-ready timeout
} hx711_config_t;

typedef struct {
    uint32_t seq;
    int32_t raw;
    int32_t filtered;       // rounded mean of the window; valid only if filled > 0
    unsigned filled;
    unsigned flags;
} hx711_sample_t;

typedef struct {
    hx711_config_t cfg;
    hx711_state_t state;
    int32_t window[HX711_AVG_MAX];
    unsigned head, filled, settle;
    int64_t sum;
    int64_t ready_us[HX711_RATE_WINDOW];
    unsigned rate_n, rate_head;
    int64_t last_ready_ms, last_valid_ms, timeout_ref_ms;
    uint32_t seq, valid, timeouts, invalid, saturated;
} hx711_monitor_t;

// True if avg is 1..HX711_AVG_MAX and timeout_ms is 200..10000.
bool hx711_config_valid(hx711_config_t cfg);
void hx711_monitor_init(hx711_monitor_t *m, hx711_config_t cfg, int64_t now_ms);
// Clear the filter, rate and settling state (e.g. after power cycle or a
// configuration change). Counters persist unless clear_counters.
void hx711_monitor_restart(hx711_monitor_t *m, int64_t now_ms, bool settle, bool clear_counters);
// Account for one frame read at now_us. Fills *out.
void hx711_monitor_sample(hx711_monitor_t *m, int64_t now_us, hx711_frame_t f, hx711_sample_t *out);
// Call periodically. Counts one timeout for each full timeout period without
// a ready conversion. Returns true when a timeout was counted.
bool hx711_monitor_tick(hx711_monitor_t *m, int64_t now_ms);
// Observed conversion rate in millihertz over the recent ready intervals; 0 if unknown.
uint32_t hx711_monitor_rate_mhz(const hx711_monitor_t *m);
// Milliseconds since the last valid (communicated, unsaturated) sample; -1 if none.
int64_t hx711_monitor_age_ms(const hx711_monitor_t *m, int64_t now_ms);
const char *hx711_state_name(hx711_state_t s);

#ifdef __cplusplus
}
#endif
