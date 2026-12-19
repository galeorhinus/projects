# Weighing platform diagnostic and calibration (WT1)

Standalone ESP-IDF 5.2.2 bench application for the optional reservoir weighing platform: one HX711 (HW-031) reading four salvaged half-bridge load cells, reported over native USB to a Web Serial dashboard. Bench only. It does not touch the servo (GPIO4), the AS5600 encoder (GPIO1/47), any pump output, production firmware, LAN RPC or discovery. Calibration lives in the dashboard; the firmware reports counts only.

See [VALIDATION.md](VALIDATION.md) for what has and has not been tested.

## Layout

| Path | Purpose |
|---|---|
| `components/hx711/` | Portable driver and acquisition monitor, no ESP-IDF or RTOS dependency (platform supplies GPIO, delay, critical section and clock). Intended for reuse by production firmware without the dashboard. |
| `main/weight_test.c` | ESP32-S3 glue: GPIO setup, 1 ms nonblocking poll loop, `WT1` serial protocol. |
| `main/Kconfig.projbuild` | Bench pins (DT 5, SCK 6), initial averaging (10) and data-ready timeout (500 ms). |
| `ui/` | Dashboard (`index.html`, `weight.js`, pure `model.js`, `style.css`). |
| `tests/` | Host C tests, Node model tests, headless-Chrome dashboard smoke test. |
| `tools/wt1_log.py` | Long-run logger for runs longer than the dashboard's 60 minutes. It only listens (it never sends a command), reconnects if the port drops, and writes each line to CSV as it arrives. It needs pyserial, which is included in the ESP-IDF Python environment. The dashboard can't connect while the logger has the port. |
| `captures/` | Run records. Raw logs (`*.csv`, about 5 MB per hour) are not committed; per-minute summaries (`*.minute.csv`) are. |
| `wiring.svg` | Electrical wiring diagram. |

## Wiring

![WT1 wiring](wiring.svg)

| Cable | HX711 | ESP32-S3 |
|---|---|---|
| Red | VCC | 3V3 |
| Black | GND | GND |
| Green | DT (DOUT) | GPIO5, input with internal pull-up |
| White | SCK (PD_SCK) | GPIO6, output, driven low at start |

GPIO5/6 are bench assignments, not released production pins. The build refuses pin choices that reuse GPIO4, GPIO1, GPIO47 or the same pin twice.

The bridge, as owner-reported on 2026-12-12: black joins sensors 1–2 and 3–4, white joins 1–3 and 2–4. The reds go S1 → A−, S2 → E−, S3 → E+, S4 → A+, with B+/B− open. The reported resistances are consistent with this ring: about 1 kΩ between opposite reds (1–4, 2–3) and about 750 Ω between adjacent reds. In a ring of 500 Ω arms, the opposite pairs see two 2 kΩ paths in parallel, and the adjacent pairs see 1 kΩ in parallel with 3 kΩ. Confirm the units and the final terminals with a meter before power.

**Supply note.** The HW-031 is powered at 3.3 V here. The excitation (E+ to E−) comes from the module's own analogue supply, so measure it instead of assuming a value. On the HW-031, E+ is the HX711's analogue supply (AVDD), which is also the ADC reference, so the reading is ratiometric: counts ≈ S × (load ÷ rated capacity) × 2³¹ at gain 128, independent of the excitation voltage. Lower excitation does not reduce counts per gram; it only lowers the signal relative to the HX711's fixed input noise. First calibration (2026-12-12): −345.1 counts/g, equivalent to about 1.61 mV/V for a 10 kg full scale. Stage A records the VCC and excitation you measure.

## Firmware behaviour

- **Conversion:** Channel A, gain 128: 24 data clocks plus 1 extra clock per conversion. Values are signed 24-bit two's complement.
- **Clock timing:** each SCK high phase is about 1 µs plus GPIO overhead. All 25 pulses run inside a critical section of about 60 µs, so an interrupt cannot stretch a high phase toward the HX711's 60 µs power-down threshold. The only deliberate long high is `WT1 RESTART`, a 100 µs power cycle.
- **Polling:** the loop polls DOUT every 1 ms (FreeRTOS tick 1 kHz), with at least 10 ms between reads. Nothing blocks waiting for data. If DOUT is stuck low, the minimum gap stops it flooding the USB link.
- **Settling:** after boot, `RESTART` or a timeout, the first 4 conversions are flagged as settling (the datasheet's 400 ms at 10 SPS) and kept out of the average.
- **Saturation:** a value of `0x7FFFFF` or `0x800000` is counted as saturated and kept out of the average and the valid-sample age.
- **Stuck DOUT:** if DOUT is not high again after the 25th clock, the sample is counted invalid and the state becomes `STUCK`.
- **Timeout:** each full timeout period (default 500 ms) without a ready conversion counts one timeout, sets the state to `TIMEOUT`, and clears the average and rate.
- **Rate:** the sample rate is measured over the last 16 ready intervals. Expect about 10 Hz with RATE tied low on the module, or 80 Hz if it's tied high.
- **Boot pins:** GPIO6 floats until the app configures it. If the HX711 sees SCK high for more than 60 µs during reset, it powers down and restarts, which is harmless and followed by settling.
- **USB output:** without a host reading, USB Serial/JTAG output may block briefly. The HX711 holds a conversion until it's read, so no data is corrupted.

## Build and host tests

With ESP-IDF 5.2.2 exported (`. ~/esp/esp-idf/export.sh`), from this directory:

    D=$(mktemp -d)
    idf.py -B "$D/build" -D IDF_TARGET=esp32s3 -D SDKCONFIG="$D/sdkconfig" build
    cmake -S tests -B "$D/host" && cmake --build "$D/host" && "$D/host/test_hx711"
    node tests/model.test.js
    python3 tests/dashboard-smoke.py

## Flashing (operator approval required)

Do not flash automatically. This app uses the default single-app partition table and **replaces whatever is on the board**, including VC1 valve-commission or servo-center firmware. Reflash those from their own labs afterwards.

1. Physically disconnect the pump, the servo signal and power, and keep the bench on USB power only.
2. Connect the board's native USB port, not the UART port.
3. Find the port with `ls /dev/cu.usbmodem*`.
4. Flash and verify: `idf.py -B "$D/build" -D SDKCONFIG="$D/sdkconfig" -p /dev/cu.usbmodemXXXX flash`.
5. Optionally, check passive output with `idf.py -p … monitor`. Expect `WT1 INFO 1 5 6 10 500`, then `WT1 S …` lines at about 10 Hz and `WT1 H …` every 500 ms. Close the monitor before using the dashboard.

## Dashboard

The same dashboard is now also the **Weighing** tab of the calibration workbench (`labs/servo-center/ui/workbench/#weight`), with corner tests labelled by position and the calibration tied to a platform ID. See its README. It uses a byte-for-byte copy of `ui/model.js` (`workbench/js/wt-model.js`); keep the two identical. This page stays as the reference.

    python3 -m http.server 8766 --bind 127.0.0.1 --directory ui

Open http://127.0.0.1:8766/ in desktop Chrome or Edge and click **Connect USB**. Use the same host and port every time: the calibration is stored per browser origin.

- **Main display:** large weight in g and kg, shown only when calibrated and the latest conversion is healthy, fresh, settled and unsaturated. Otherwise it shows counts marked **UNCALIBRATED · counts only**, or a fault such as **SATURATED**, **Stale** or **Sensor TIMEOUT**. It also shows raw and filtered counts, tare, factor, rate, time since the last valid sample, device counters and firmware info.
- **Graph:** last 60 s, raw or weight. Thin line is each conversion, thick line is the device moving average, and red bars mark saturated samples.
- **Statistics:** min, max, mean, standard deviation, peak-to-peak and n over 10, 30 or 60 s, plus device timeouts, invalid and saturated counts. These use settled, unsaturated raw conversions, not the moving average.
- **Controls:** connect or disconnect, start or stop recording, export CSV, export session JSON, new session, averaging (1–64, sent as `WT1 AVG`), Restart ADC, Clear counters, and the calibration controls below.

### Calibration and persistence

The model is `grams = (counts − tare) / factor`, where `factor` is counts per gram and may be negative.

- **Tare (5 s)** captures the mean of the empty platform.
- **Capture calibration point (5 s)**: the first point sets the factor from the known weight. Later points are linearity checks only. **Use least-squares factor** fits a line through the tare and adopts it only when you click it.
- **Reset tare** returns the tare to the reference zero captured with the calibration, or clears it if there's no calibration.
- **Clear calibration** removes the factor and points.
- **Capture rules:** captures that set or check a level (tare, point, zero, corners) need about 60 % of the expected samples. They also need the two halves of the capture to agree within max(5 σ, 20 counts), with σ estimated from successive differences. A capture taken while a weight is being placed is rejected, and nothing changes. A timeout, an invalid sample or lost telemetry also aborts a capture.
- **Where it's stored:** the record is in browser `localStorage`, key `wt1.calibration`, for that origin (`127.0.0.1:8766`). The firmware holds no calibration, so reconnecting, resetting or reflashing the ESP32 never changes it. Only the explicit buttons above, **Load calibration file** and **Restore previous** change it. Before anything replaces or clears a factor, the old record is copied to `wt1.calibration.previous`.
- **Saving outside the browser:** **Save calibration file** downloads the record. Clearing site data deletes the browser copy, so keep the file.

Calibration record (`schema: "WT1-calibration-1"`):

    { "schema":"WT1-calibration-1", "platform":"W1.4-01", "tare":-81234.5, "zero":-81234.5,
      "factor":-43.0123, "points":[{"at":"…","grams":500,"delta":-21506.2,"sd":2.1,"n":49}], "updated":"…" }

The session (`wt1.session`, exported as JSON) holds Stage A–E results and operator notes. **New session** starts a fresh one without touching the calibration.

### CSV export

Rows are recorded only between **Start** and **Stop recording**, kept in memory, and exported with **Export CSV**. Columns:

| Column | Meaning |
|---|---|
| `host_time` | Browser ISO time |
| `device_ms` | ESP timer at read (ms since boot) |
| `seq` | Device sample sequence (restarts at boot) |
| `raw` | Signed 24-bit counts |
| `filtered` | Device moving average (blank if none yet) |
| `avg_window` | Samples in the average |
| `flags` | 1 saturated, 2 settling, 4 stuck DOUT |
| `tare_counts`, `counts_per_gram` | Calibration in force (blank if none) |
| `grams` | From `filtered` (blank if uncalibrated) |
| `note` | Operator or stage annotations (rows with only `host_time` and `note`) |

## Serial protocol (WT1, protocol 1)

Native USB Serial/JTAG uses lines ending in `\n`; the baud rate is ignored. Device to host:

| Line | Fields |
|---|---|
| `WT1 INFO p dt sck avg timeout_ms` | Protocol version, pins and configuration. Sent at boot and in reply to `INFO`, `AVG` and `TIMEOUT`. |
| `WT1 S seq t_ms raw filtered filled flags` | One line per conversion. `filtered` is the rounded mean of `filled` settled, unsaturated samples. |
| `WT1 H t_ms state rate_mHz age_ms valid timeouts invalid saturated avg timeout_ms` | Every 500 ms. `state` is `WAIT`, `OK`, `TIMEOUT` or `STUCK`. `age_ms` is `-1` before the first valid sample. |
| `WT1 EVENT TIMEOUT` | A timeout period elapsed. |
| `WT1 ACK result` | `INFO`, `AVG`, `TIMEOUT`, `RESTART`, `CLEAR`, `INVALID` or `UNKNOWN`. |

Host to device: `WT1 INFO`, `WT1 AVG n` (1–64, clears the average), `WT1 TIMEOUT ms` (200–10000), `WT1 RESTART` (HX711 power cycle and settle), `WT1 CLEAR` (clear counters, average and rate). No command moves anything.

## Guided commissioning

The stages are tabs on the dashboard. Nothing in them declares the platform qualified.

**A. Electrical (platform empty)**
1. Before power: confirm the bridge terminals as above, B+/B− open, pump and servo disconnected, USB power only.
2. Measure VCC–GND and E+–E− at the HX711 and enter both values.
3. Watch the indicators: firmware responding, HX711 `OK`, rate (≈10 Hz), saturation, timeouts and invalid samples, and unloaded noise.
4. **Record 10 s snapshot.** A raw value pinned at ±8388607 or a `STUCK` state means wiring or bridge trouble: power off before investigating.

**B. Sensors (one at a time)**
1. **Test sensor N** runs a 3 s hands-off baseline, a 5 s gentle press over sensor N, then 5 s released.
2. Each test records the baseline, the signed peak change, its direction, the return residual, and whether the response is distinct from noise (more than max(10 σ, 20) counts).
3. The four sensors share one bridge, so the sensor number is your annotation, not a separate measurement.
4. All distinct responses should change in the same direction. A mismatch points to that sensor's termination: fix it before calibrating.

**C. Calibrate**
1. Tare the empty platform.
2. Place a small known weight at the centre, enter its mass and capture a point.
3. Remove it and **Check return to zero**.
4. Add other known weights for linearity. The table shows each point's error against the active factor and against the least-squares fit.

**D. Corners**
1. Use one known weight. Capture it at the centre and at each sensor corner, repeating positions to see repeatability.
2. The table reports each position's mean, repeat range, deviation from the centre (g and %) and deviation from the known mass.
3. Only captures made with the current factor are compared.

**E. Stability**
1. Run an unloaded recording (zero drift) or a constant-load recording (creep: place the weight first) for 1 to 60 minutes, or until stopped.
2. Results: start-to-end change between the first and last 10 s windows, least-squares slope per minute, standard deviation, peak-to-peak and timeouts during the run.
3. Keep the bench undisturbed and note the temperature.
4. For runs longer than 60 minutes, close the dashboard and use the logger:
   `caffeinate -i -s python3 -u tools/wt1_log.py --port /dev/cu.usbmodem14301 --out captures/<run>.csv --factor <counts/g> --tare <counts> --summary 60`
   `caffeinate` stops the Mac sleeping. Stop the logger with Ctrl-C or SIGTERM.

**Limits.** Use small known weights. The original scale's 10 kg rating is a gross limit, not this printed platform's capacity. Don't load a filled reservoir until mechanical clearance, stability, sensor retention and the overload stops are qualified.

## Future production reuse

`components/hx711` has no ESP-IDF or RTOS dependency, so production firmware can import it as is, as VC1 imports the AS5600 driver. Production then needs:

- tare and calibration stored in NVS, with a version and platform identity;
- a no-platform or fault state built from `TIMEOUT`, `STUCK` and saturation, so watering keeps working without the scale.

Later layers: empty-reservoir tare, remaining grams and mL, low-water threshold, percentage, consumption per watering cycle, and a cross-check against the flow sensor. None of that is implemented here, and no RPC or discovery contract changes.
