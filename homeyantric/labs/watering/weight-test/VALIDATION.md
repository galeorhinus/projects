# WT1 validation record

## 2026-12-12 — implementation checkpoint (Claude, base `3ebbd722`)

Tests run on the MacBook, ESP-IDF v5.2.2 at `~/esp/esp-idf`, Apple clang, Node v11.6.0, Google Chrome headless.

| Check | Result |
|---|---|
| Clean ESP32-S3 build (`idf.py -B <tmp> -D IDF_TARGET=esp32s3 build`) | PASS: 0 compiler warnings. `weight_test.bin` 0x2e040 bytes (188,480) in a 0x100000 app partition, 82 % free. |
| Host C tests `tests/test_hx711` (`-Wall -Wextra -Werror`) | PASS. Simulated HX711: exactly 25 pulses, SCK left low, whole transfer inside one critical section with no pulse outside it, longest simulated high phase under 50 µs (the 100 µs power cycle is the only long high). Sign extension of 0, 1, `0x7FFFFF`, `0x800000`, `0xFFFFFF` and mixed words. Stuck-low DOUT flagged. Monitor: 4 settling samples excluded, moving average with rounding, eviction, 10.000 Hz rate, valid-sample age, saturation excluded and counted, `STUCK` state, one timeout per elapsed period, resettling after timeout, restart with and without clearing counters, configuration bounds. |
| Node model tests `tests/model.test.js` | PASS. Protocol parsing and rejection of malformed lines; sample standard deviation; steadiness guard (noise accepted, step and ramp rejected); positive and negative factors; noise-level calibration rejected; linearity fit; press direction, distinctness and agreement; corner deviations; drift slope; calibration record validation; CSV quoting. |
| Headless-Chrome dashboard smoke `tests/dashboard-smoke.py` (synthetic telemetry, no serial port; 3 consecutive passes) | PASS. Offline gate; uncalibrated counts display; `WT1 AVG` command; Stage A snapshot; Stage B three agreeing sensors and one reversed sensor flagged as a mismatch; capture aborted by `EVENT TIMEOUT` with nothing changed; tare; capture rejected when the weight is placed mid-capture; negative factor (−43 counts/g) giving 500.0 g / 0.500 kg; return to zero; 1000 g linearity point keeps the factor; calibration unchanged in memory and localStorage across a simulated disconnect, device restart and sequence reset; corner table; recording kept after stop and CSV rows with grams and notes; 15 s stability run; saturated conversion hides the weight; clear and restore previous. |
| Existing benches (`servo-center/tests/commission-smoke.py`, `browser-smoke.py`) | PASS. Not modified. |

**Not done.** No serial port opened, no board flashed or erased, no powered HX711, excitation measurement, ADC reading, load response, calibration or timing measurement on hardware. Real SCK pulse widths and the critical-section duration have not been measured with a logic analyser. Compile and simulation results are not evidence of hardware operation.

**Next gate (operator approval).**
1. Confirm the bridge terminals and meter units, and disconnect the pump and servo.
2. Approve flashing WT1 to the named ESP32-S3. Flashing replaces its current firmware: VC1 must be reflashed afterwards to resume valve work.
3. Passive serial check: `INFO`, about 10 Hz `S` lines, `H` state `OK`.
4. Stage A with measured VCC and excitation.
