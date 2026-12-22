#pragma once
#include <stdbool.h>
#include <stdint.h>
#include <stddef.h>
typedef struct { int us; int64_t counts; } mark_t;
bool vc_span(mark_t first, mark_t last);
mark_t vc_target(mark_t first, mark_t last, int outlet);

// Held-pulse mode used by the workbench closed loop. The host must keep a
// lease alive (any command) or the firmware stops the pulse train itself.
enum { VC_HOLD_DEPTH = 2, VC_HOLD_FRAMES = 2, VC_LEASE_MS = 1000, VC_STREAM_LEASE_MS = 2000 };
bool vc_width_ok(int us);
bool vc_rate_ok(int ms);
// Number of HOLD_FRAMES transactions to queue now so the pulse train never gaps.
int vc_hold_refill(bool holding, uint32_t queued, uint32_t done);
bool vc_lease_expired(int64_t now, int64_t seen, int limit_ms);

// Assembly calibration kept in NVS (namespace "vc1", key "cal"). Written by
// the workbench after commissioning; the controller is the source of truth.
// Text form (CAL SAVE / VC1 CAL), version 2, 13+N integers in this order:
//   2 status outlets ep1_us ep1_raw ep1_appr epn_us epn_raw epn_appr span_counts
//   travel_min travel_max verified1..verifiedN saved_unix
// outlets: N, the valve's outlet count (2..VC_MAX_OUTLETS). The endpoints are
//   outlet 1 and outlet N; the design's angle table places the others.
// status: 0 draft, 1 commissioned, 2 exception, 3 bench
// appr:   0 direct, 1 from lower PWM, 2 from higher PWM
// span_counts: signed unwrapped encoder counts from outlet 1 to outlet N
// verified: final PWM of the last passing verification, 0 if none
// Version 1 (17 integers, always five outlets, no outlet field) is still
// accepted on CAL SAVE and still loaded from NVS; it is reported as version 2.
enum { VC_CAL_VERSION = 2, VC_MAX_OUTLETS = 8, VC_CAL_V1_FIELDS = 17 };
typedef struct {
    int32_t version, status, outlets, ep1_us, ep1_raw, ep1_appr, epn_us, epn_raw, epn_appr,
            span_counts, travel_min, travel_max, verified[VC_MAX_OUTLETS];
    uint32_t saved_unix;
} vc_cal_t;
typedef struct { vc_cal_t cal; uint32_t crc; } vc_cal_record_t;
// The version 1 NVS blob, kept only to load records saved by older firmware.
typedef struct {
    int32_t version, status, ep1_us, ep1_raw, ep1_appr, ep5_us, ep5_raw, ep5_appr,
            span_counts, travel_min, travel_max, verified[5];
    uint32_t saved_unix;
} vc_cal_v1_t;
typedef struct { vc_cal_v1_t cal; uint32_t crc; } vc_cal_v1_record_t;
uint32_t vc_crc32(const void *data, size_t len);
bool vc_cal_parse(const char *text, vc_cal_t *out);      // strict: version 2 (13+N) or version 1 (17)
bool vc_cal_valid(const vc_cal_t *c);
int vc_cal_format(const vc_cal_t *c, char *dst, size_t n);
void vc_cal_seal(vc_cal_record_t *r);                   // fills crc
bool vc_cal_intact(const vc_cal_record_t *r);           // crc and validity
bool vc_cal_from_v1(const vc_cal_v1_record_t *r, vc_cal_t *out);   // crc-checked upgrade

// Pump channel (VC2): a low-side MOSFET on GPIO7 (220 ohm gate resistor, 10k
// pulldown, flyback diode). STEADY drives the gate high for a real pump; TONE
// drives a 50% square wave so a passive buzzer standing in for the pump is
// audible. Every run has a duration enforced on the board, needs a live host
// lease, and is refused while the servo pulse is on (pump and servo never run
// together, owner requirement 2026-12-09).
enum { VC_PUMP_GPIO = 7, VC_PUMP_MIN_MS = 50, VC_PUMP_MAX_MS = 30000,
       VC_TONE_MIN_HZ = 100, VC_TONE_MAX_HZ = 5000 };
enum { VC_PUMP_OFF = 0, VC_PUMP_STEADY = 1, VC_PUMP_TONE = 2 };
// Why the last run ended. NONE until the first run ends.
enum { VC_STOP_NONE = 0, VC_STOP_DONE, VC_STOP_CMD, VC_STOP_LEASE, VC_STOP_MOTION, VC_STOP_RESET, VC_STOP_COUNT };
typedef struct { int mode, hz, ms, stop; int64_t started; uint32_t runs; } vc_pump_t;
// Starts a run; returns NULL, or the rejection sent back as the ACK text.
const char *vc_pump_start(vc_pump_t *p, int mode, int hz, int ms, int64_t now, bool servo_active);
// Ends a run; returns false if the pump was already off (reason is then kept).
bool vc_pump_stop(vc_pump_t *p, int reason);
// The stop reason that is due now (DONE or LEASE), or VC_STOP_NONE.
int vc_pump_due(const vc_pump_t *p, int64_t now, int64_t host_seen);
int vc_pump_left(const vc_pump_t *p, int64_t now);
const char *vc_stop_name(int reason);
