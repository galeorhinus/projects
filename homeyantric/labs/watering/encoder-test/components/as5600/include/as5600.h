#pragma once
#include <stdbool.h>
#include <stdint.h>
#include <stddef.h>
#ifdef __cplusplus
extern "C" {
#endif

enum { AS5600_ADDR = 0x36, AS5600_COUNTS = 4096 };
// Synchronous transport bound to this device. Return 0 on success;
// failures are returned unchanged to the caller.
typedef int (*as5600_read_fn)(void *device, uint8_t reg, uint8_t *dst, size_t count);
typedef struct {
    uint16_t raw, magnitude;
    uint8_t status, agc;
    bool detected, weak, strong;
} as5600_sample_t;

// On failure *out is cleared; it is not a measurement.
int as5600_read(as5600_read_fn read_reg, void *device, as5600_sample_t *out);
double as5600_degrees(int64_t counts);

typedef struct {
    bool continuous;
    uint16_t previous;
    int delta;
    int64_t unwrapped;
} as5600_track_t;
typedef enum { AS5600_REFERENCE, AS5600_STEP, AS5600_BAD_FIELD, AS5600_AMBIGUOUS } as5600_step_t;
// Initialize to zero. Reset after a communication error or a time gap.
// Each reference starts a new segment at the current single-turn reading.
void as5600_reset(as5600_track_t *track);
as5600_step_t as5600_update(as5600_track_t *track, const as5600_sample_t *sample);
#ifdef __cplusplus
}
#endif
