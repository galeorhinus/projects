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
// Text form (CAL SAVE / VC1 CAL), 17 integers in this order:
//   version status ep1_us ep1_raw ep1_appr ep5_us ep5_raw ep5_appr span_counts
//   travel_min travel_max verified1..verified5 saved_unix
// status: 0 draft, 1 commissioned, 2 exception, 3 bench
// appr:   0 direct, 1 from lower PWM, 2 from higher PWM
// span_counts: signed unwrapped encoder counts from outlet 1 to outlet 5
// verified: final PWM of the last passing verification, 0 if none
enum { VC_CAL_VERSION = 1, VC_CAL_FIELDS = 17 };
typedef struct {
    int32_t version, status, ep1_us, ep1_raw, ep1_appr, ep5_us, ep5_raw, ep5_appr,
            span_counts, travel_min, travel_max, verified[5];
    uint32_t saved_unix;
} vc_cal_t;
typedef struct { vc_cal_t cal; uint32_t crc; } vc_cal_record_t;
uint32_t vc_crc32(const void *data, size_t len);
bool vc_cal_parse(const char *text, vc_cal_t *out);      // strict: exactly 17 integers
bool vc_cal_valid(const vc_cal_t *c);
int vc_cal_format(const vc_cal_t *c, char *dst, size_t n);
void vc_cal_seal(vc_cal_record_t *r);                   // fills crc
bool vc_cal_intact(const vc_cal_record_t *r);           // crc and validity
