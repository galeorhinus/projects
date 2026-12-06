# Design D calibration profiles

## Version 2 (new measurements)

Each ID identifies a particular servo, disc and adapter. Optional `name` is a display label, not the key. New profiles use schema_version 2. Both five-entry arrays must be complete to test a logical position: `measured_us` is captured while increasing PWM, `reverse_us` while decreasing PWM, regardless of logical direction. Both series must be strictly monotonic in the same logical direction. At each knot the curve uses the arithmetic mean (retain half-microseconds); hysteresis is the absolute difference. Interpolate between means and round the final commanded PWM. The inverse mapping returns no angle outside the curve. CSV includes curve and hysteresis columns. C export rounds each knot to integer µs; use JSON when exact half-µs knot precision matters.

Stator geometry, experimental overrides and alignment records are not calibration fields. See the lab README for the separate bench export. Resetting an old assembly creates an empty v2 calibration only after confirmation; export beforehand if its original profile is needed.

## Version 1 (backward compatibility)

The rules and example below describe legacy primary-only profiles. They are not silently converted into directional measurements.

Production JSON is one UTF-8 object per physical assembly. Example values below are fictitious. Do not use them to drive a valve.

```json
{
  "schema_version": 1,
  "jig_version": "v1.0i",
  "assembly_id": "EXAMPLE-D-001",
  "servo_model": "270-degree positional servo",
  "notes": "Example only",
  "safe_min_us": 550,
  "safe_max_us": 2450,
  "logical_angles": [0, 60, 120, 180, 240],
  "measured_us": [2380, 1945, 1502, 1058, 610],
  "reverse_us": [null, 1953, 1508, null, null],
  "approach": "increasing_logical",
  "pulse_direction": -1,
  "calibrated_at": "2026-12-02T12:00:00.000Z"
}
```

## Fields and validation

- Reject unknown schema or jig versions. Match the assembly ID to the installed adapter before enabling movement.
- Logical degrees are fixed and ordered as shown. Corresponding physical jig marks in shaft-up CAD convention are [0, 300, 240, 180, 120]. Idle is logical zero; mechanical indexing uses logical 120. Electrical neutral is a separate coordinate.
- Safe limits are inclusive integer µs bounded by 500 and 2500, with a span of at least 2 µs. Every recorded pulse must fit these limits. The operating range is whatever the operator physically validated.
- Primary `measured_us` contains five **confirmed** pulse widths rounded to whole µs from the LEDC duty readback. Require strict monotonicity: every adjacent difference multiplied by `pulse_direction` must be positive. A sign of +1 means increasing PWM increased logical angle; -1 means the opposite. The bench infers this direction from confirmed marks; it is null until at least two readings establish a consistent slope.
- `approach` is `untracked` for manual confirmations. Older records may specify `increasing_logical` or `decreasing_logical`. The optional five-entry `reverse_us` array uses the opposite approach. Null means unmeasured; omit the whole array to indicate five nulls. Optional servo model and notes default to empty strings.
- A completed calibration records its UTC completion timestamp as ISO 8601 with milliseconds and a trailing Z. Drafts use null for the timestamp and for missing readings and may be nonmonotonic while being corrected. Production consumers must reject drafts. Reverse readings are diagnostic; do not average them into primary data.

## Lookup in ESP-IDF

Validate first, then store the authoritative object or an equivalent versioned record with the assembly ID in NVS. Use a single committed NVS blob/string update so a partially loaded profile cannot replace a valid one. Refuse operation on a missing, incomplete, mismatched or invalid record.

For a finite logical target in [0, 240], choose segment `i = min(3, floor(angle / 60))`. Interpolate the **primary** values:

```c
double t = (angle - angles[i]) / (angles[i+1] - angles[i]);
int pulse_us = (int)floor(pulses[i] + t * ((int)pulses[i+1] - (int)pulses[i]) + 0.5);
```

Validate the resulting pulse against the assembly limits before applying. This rounds the final positive pulse to nearest integer (half up), including decreasing mappings. Return exact primary values at knots. Reject requests outside the calibrated domain. Never extrapolate, wrap to 360°, or convert logical positions with the servo's advertised nominal slope.

For N outlets (integer 1–6), k=0 is idle. For k=1 through N use `angle = 240.0 * k / N` then the same lookup. The JSON profile omits derived outlet PWMs, so reconfiguring the outlet count does not require recalibration. CSV is a human review aid and the generated C header supplies the five primary angles and pulses. Keep JSON with the assembly for limits, identity and traceability.
