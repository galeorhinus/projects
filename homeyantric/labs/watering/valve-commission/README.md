# Assembled valve commissioning (VC1, VC2 pump channel)

VC2 is this same image with a pump channel on GPIO7 added; see [Pump channel (VC2)](#pump-channel-vc2). Every VC1 command, the NVS record and the `VC1` line prefix are unchanged, so the VC1 page and older workbench builds still work.

Separate ESP-IDF 5.2.2 bench image; no production services, automatic correction or jig profile required. The default local bench page now serves this workflow. The previous servo-center firmware and records are untouched; use /jig.html for that UART-based tool.

## Operator workflow

Use the dedicated ESP32-S3, encoder installed and magnet detected. Retain the validated H024 IO1 SDA / IO47 SCL, 3.3 V AS5600 wiring and shared ground. GPIO4 is the servo signal, not a power source. Disconnect the pump; do not use this app to clear a binding valve. Verify free travel unpowered with the servo disengaged. Native USB Serial/JTAG, not the UART socket used by servo-center. Output is idle at boot; opening the page does not request a move.

1. For a new assembly only, index the unloaded servo at nominal 1500 us (logical 120 midpoint estimate), remove servo power and fit the horn on the nearest tooth with the chamfer toward the far end of the case. No jig measurements or reverse captures. If already indexed, skip.
2. With the valve assembled, use a known safe starting pulse for this hardware; visually align the hole at outlet 1, trim, then save. Repeat at outlet 5. Maintain continuous encoder tracking while moving between the two. No assumed pulse direction. All pulse commands, including trims, are bounded in duration (40 frames at 50 Hz); PWM off does not guarantee that a digital servo releases or stops instantly.
3. Test outlet 3, then 2 and 4 from both sides as needed. The firmware linearly interpolates the pulse estimate and the **signed, unwrapped encoder target** independently. A settled report describes encoder position, not verified hydraulic alignment. If visibly off, investigate geometry, play, or nonlinearity; no automatic retrimming.
4. Export the JSON record (enter assembly ID). The live teach points are RAM-only. A reset, invalid field, read failure, ambiguous half-turn or sample gap >150 ms invalidates them. JSON is an offline record, not a deployment profile. A future production workflow needs validated persistence and turn re-registration after restart.

The five outlet angles are 0/60/120/180/240; 0 is outlet 1. Different port patterns require design-specific angle tables, not merely dividing by outlet count. The firmware accepts measured endpoint encoder spans near 240 or 336 degrees for the current 1:1/28:20 gears (bench plausibility margin +/-20 degrees, not alignment acceptance). A shortest-path delta is not appropriate. Endpoint settling requires 400 ms within a three-count tracking band and a completed command. On a test move starting >24 counts off target, failure to reduce error by eight counts after 400 ms aborts output. This is a gross-motion check, not certified stall protection, and is not applied to uncalibrated manual moves. No current sensing. Keep the servo cutoff within reach.

## Build and validation

With IDF 5.2.2 active, from this directory:

    D=$(mktemp -d)
    idf.py -B "$D/build" -D IDF_TARGET=esp32s3 -D SDKCONFIG="$D/sdkconfig" build
    cc -std=c11 -Wall -Wextra -Werror -Imain -I../encoder-test/components/as5600/include tests/targets.c main/model.c ../encoder-test/components/as5600/as5600.c -lm -o "$D/targets"
    "$D/targets"
    python3 ../../servo-center/tests/commission-smoke.py

Serve the existing bench UI directory on loopback port 8765 as in the servo-center README. The VC1 page listens for protocol-specific telemetry before enabling motion. Old servo-center, H024 and coupled-bench images cannot operate it. Do not flash automatically: this standalone app uses the default single-app partition table and would replace the servo-center layout.

2026-12-09, Codex, base 833611ad: clean ESP32-S3 build passed (0x384c0 bytes / 0x100000 app slot). Host tests cover both signs, both design spans, zero crossings, rejected endpoints, and all five interpolated targets. Headless Chrome simulated commissioning and legacy jig smoke tests passed. No serial port opened, hardware flashed, motion command sent, or valve/pump tested for VC1. Next gate: approved install with servo supply off, verify passive telemetry and unloaded bounded waveform/fault handling before coupled teaching.

### Check approach dependence
After teaching the ends, select outlet 1 and wait for **settled**, then select 3. The target pulse input takes the width reported by the controller. The initial settled error is logged before you trim. Use +/-10, 20 or 50 us from the last acknowledged pulse (or type an exact value). At visual alignment, wait for settling and click **Record visual center**. Repeat via 5 then 3. The route describes the requested outlet sequence, not a measured direction of gear engagement. History compares the latest paired visual centers in encoder degrees and microseconds. No correction or motor command is issued by recording. Only the latest 12 rows are displayed; export the session to keep all results before disconnect, reset or refresh.

Use Initialize for physical horn indexing, Calibrate for teaching assembly endpoints, and Verify for checking outlets without reteaching. Navigation sends no USB commands. To physically reindex with endpoints present, export first and explicitly clear them in Calibrate. Routine assembly verification needs only visual alignment. Expand Design diagnostics under Verify for directional tests, trims and center measurements. Stale telemetry and missing live endpoints have distinct indicators. The latest complete calibration/test snapshot remains exportable in that browser tab after tracking loss; it is never restored as live encoder state.

### Held pulse and encoder stream (workbench closed loop)

Additive commands used by the [workbench](../../servo-center/ui/workbench/README.md) USB mode. The VC1 page doesn't use them, and its behaviour is unchanged.

| Command | Reply | Effect |
|---|---|---|
| `VC1 HOLD <us>` | `HOLD` | Continuous 50 Hz pulse train at 500–2500 µs, until OFF. Repeat it to change the width; the change starts on a frame boundary (queued in 2-frame transactions, so latency is 40–80 ms). Needs encoder tracking. `BUSY` during a MOVE/TEST burst; while holding, MOVE/TEST/FIRST/LAST reply `BUSY`. |
| `VC1 OFF` | `OFF` | Ends the hold after the queued frames finish, so no truncated pulse. Prints `VC1 EVENT HOLD_END`. |
| `VC1 PING` | `PONG` | Keeps the host lease alive. Any command counts. |
| `VC1 RATE <ms>` | `RATE` | `0` (off, the default at boot) or 20–1000 ms. Streams `VC1 E t_ms valid raw unwrapped status agc holding pulse`. |

**Safety:**
- **Lease:** with no command for 1 s, a hold ends (`VC1 EVENT LEASE_EXPIRED`); after 2 s the stream stops.
- **Tracking loss:** losing encoder tracking (a read error or a >150 ms sample gap) also ends the hold.
- **The browser runs the loop.** The positioning loop runs in the browser (`core.js`); the firmware only holds the commanded width and reports the encoder.

### Assembly calibration in controller memory

VC1 keeps one assembly calibration in NVS (namespace `vc1`, key `cal`) as a versioned record with a CRC-32. The workbench writes it at the end of commissioning and reads it on every connect, so the controller is the source of truth. The record stores the valve's outlet count N, the endpoints at outlet 1 and outlet N (PWM, raw encoder count, approach direction), the signed encoder span between them, the verified travel and the last verified PWM per outlet. The workbench derives the other outlets from the design's angle table. Text form, version 2 (13 + N integers): `2 status outlets ep1_us ep1_raw ep1_appr epn_us epn_raw epn_appr span_counts travel_min travel_max verified1..N saved_unix`, N from 2 to 8 (`VC_MAX_OUTLETS`). Version 1 firmware stored five outlets only (17 integers, no outlet field: `1 status ep1_us … ep5_appr span_counts travel_min travel_max verified1..5 saved_unix`). Version 2 firmware still accepts that form on `CAL SAVE` and still loads a version 1 record already in NVS (told apart by blob size, CRC checked); both are reported in the version 2 form. The workbench tries version 2 first and falls back to version 1 for five outlets, so it also works with older firmware; a three-outlet calibration needs version 2 firmware.

| Command | Reply |
|---|---|
| `VC1 CAL GET` | Prints `VC1 CAL <13+N integers> <crc>`, or `VC1 CAL NONE`, `CORRUPT` or `STORE_UNAVAILABLE`, then ACK `CAL`. Also printed at boot. |
| `VC1 CAL SAVE <13+N integers>` (or the 17-integer version 1 form) | Validates the record: version, outlet count 2–8 and a matching number of verified values, ranges, plausible span, both endpoints from one encoder session (`epn_raw ≡ ep1_raw + span`), travel covering both endpoints, verified PWM inside travel. Then writes it, commits, reads it back and compares, prints the stored line, and replies `CAL_SAVED`. Errors: `INVALID_CAL`, `STORE_ERROR`, `READBACK_MISMATCH`, `BUSY`. |
| `VC1 CAL CLEAR` | `CAL_CLEARED` |

**Rules:**
- **Writes only with the PWM off.** A flash write stalls the cache and could delay pulse refills, so SAVE and CLEAR reply `BUSY` while driving or holding. The workbench sends OFF first.
- **The firmware never erases NVS itself.** If NVS fails to initialise, it reports `STORE_UNAVAILABLE` and runs without a store.
- **VC1 does not use the record for motion.** The positioning loop still runs in the workbench. Production firmware is expected to read this record.

### Pump channel (VC2)

Bench wiring (owner, 2026-12-15): IRLZ34N low-side switch, gate from **GPIO7** through 220 Ω with a 10 kΩ gate-to-ground pulldown, 1N5822/SS34 flyback diode across the load (stripe to +), separate 5.25 V load supply, common ground, ESP32 on USB only. An active 5 V buzzer (or the passive buzzer, in tone mode) stands in for the pump. GPIO7 is a bench assignment, not a production pin allocation; it does not clash with the servo (GPIO4), AS5600 (GPIO1/47) or HX711 bench pins (GPIO5/6).

| Command | Reply | Effect |
|---|---|---|
| `VC1 PUMP RUN <ms>` | `PUMP_ON` | Gate on (steady) for 50–30000 ms. For the real pump or an active buzzer. |
| `VC1 PUMP TONE <hz> <ms>` | `PUMP_ON` | 50% square wave at 100–5000 Hz for 50–30000 ms, so a passive buzzer is audible. |
| `VC1 PUMP OFF` | `PUMP_OFF` | Pump off. |
| `VC1 PUMP GET` | `PUMP mode hz left_ms last_stop runs` | mode 0 off, 1 steady, 2 tone. last_stop: `NONE DONE CMD LEASE MOTION RESET`. |
| `VC1 VERSION` | `VC2` | VC1 builds reply `UNKNOWN`. |

Events: `VC1 EVENT PUMP_ON mode hz ms` and `VC1 EVENT PUMP_OFF reason ran_ms`. Rejections: `SERVO_ACTIVE`, `PUMP_ACTIVE`, `INVALID_DURATION`, `INVALID_TONE`.

**Rules (pump and servo never run together, owner requirement 2026-12-09):**
- **Off at boot.** GPIO7 is driven low before any other setup; the 10 kΩ pulldown holds the gate off through reset and flashing.
- **Refused while the servo pulse is on** (`SERVO_ACTIVE`, during a MOVE/TEST burst or a HOLD). Send `VC1 OFF` first.
- **A move stops the pump.** HOLD, MOVE or TEST while pumping stops the pump (`MOTION`) and replies `PUMP_ACTIVE`; the servo does not move. This is checked before encoder tracking, so it holds after a tracking loss too.
- **Timed on the board.** The loop stops the pump at the run time, and a one-shot `esp_timer` also forces the output low then, in case the loop is stalled.
- **Lease.** With no command for 1 s the pump stops (`LEASE`). A serial monitor without pings gets at most about 1 s.
- **All-stop.** `VC1 OFF` and `VC1 RESET` stop the pump too. CAL SAVE/CLEAR reply `PUMP_ACTIVE` while it runs.
- **No encoder needed.** Pump commands work without encoder tracking, so the MOSFET and buzzer can be checked off the valve. Dosing at an outlet is sequenced by the workbench (seat by encoder, OFF, pump, re-read).
- No speed PWM for the real pump, current sensing, flow sensing or no-flow protection. Keep pump current off the breadboard and the pump supply cutoff within reach.

2026-12-15, Claude, base d26a12f: ESP-IDF 5.2.2 build passed for ESP32-S3 (0x4b600 bytes / 0x100000 app slot; VC1 at the same base 0x42bd0). Host tests (`tests/targets.c`) add pump limits, servo interlock, one run at a time, run-time and lease stops. Headless Chrome workbench tests against a fake VC2 port and the simulator passed. Not flashed; no GPIO7 waveform, buzzer or pump tested. Next gate: flash with the pump supply off and confirm GPIO7 stays low through reset and boot, then buzzer runs, then the interlock and lease by hand.

