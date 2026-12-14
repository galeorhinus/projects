#pragma once
#include <stdbool.h>
#include <stdint.h>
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
