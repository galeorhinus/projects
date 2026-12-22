# HomeYantric Watering Controller: Calibration and Engineering Bench

A working browser prototype for commissioning and engineering the ESP32-S3 rotary selector valve controller.
All hardware is simulated. Nothing connects to a serial port.

## Repository integration

Served alongside VC1 at http://127.0.0.1:8765/workbench/. The Connect simulator button never opens USB. Under Design laboratory > Approach characterization, select an outlet and enter a pulse, then follow the manual USB test link. Only that outlet and requested pulse are prefilled; no profiles, limits, results, automatic sweeps or commands transfer. VC1 requires real endpoints and a separate operator command. Its lower approach is 200 us below the candidate; its higher approach uses the operator-verified maximum.

Imported from the editable source of homeyantric-bench.zip (SHA-256 `c0beb6292cf3ba88c1e339eca9b5df58be1c2c506467291ac4d2079009792c8d`). The redundant inlined HTML is not maintained here.

## Real hardware over USB (VC1)

Choose **Hardware → USB · real valve (VC1)** in the header, then **Connect USB** and pick the native USB Serial/JTAG port (VID/PID 303a:1001, the left port). The same `core.js` loop then drives the real servo: commissioning moves it, and Automatic verification seats each outlet by encoder (rough move, measure, correct, always finishing from the same direction).

- **Firmware:** VC1 with `HOLD`, `PING`, `RATE` and the `VC1 E` encoder stream ([VC1 README](../../../watering/valve-commission/README.md)). If the board runs an older VC1, Connect reports that the encoder stream is missing.
- **Safety:**
  - Connecting sends `OFF` and never moves the servo. Only a button you press moves it.
  - The browser pings every 250 ms. If the tab closes, the cable is pulled or the page stalls, the firmware ends the held pulse after 1 s and stops streaming after 2 s.
  - A firmware tracking loss also ends the pulse, and the running task stops with a fault.
  - Keep the servo power cutoff within reach, and connect the real pump only for a pump or dose test (VC2). Stopping the pulse does not guarantee that a digital servo stops instantly or goes limp.
- **Separate records:** calibration, learned data, experiments, history and faults are stored per mode (`hy.bench.v1.*` for the simulator, `hy.bench.hw1.*` for hardware), so a simulated calibration never drives the real servo. Design profiles are shared. Records from hardware are marked `simulated: false`.
- **Calibration lives on the controller:** Commissioning **Save** turns the PWM off, writes the record to VC1's NVS and confirms it by read-back; the browser keeps a copy. On every connect the workbench reads the controller's record. If the browser has none, or a different one, the controller's wins and the old browser copy is kept under `…assemblyCalibration.browserBackup`. Diagnostics has **Read from controller**, **Write to controller** (for example, to store a calibration made before this feature) and **Clear on controller**. The full commissioning record (errors, attempts, visual check, history) stays in the browser; export the snapshot JSON to keep it.
- **Timing:** hardware runs in real time. The sim-speed and sim-assembly selectors are hidden.
- **`js/usb.js`:** implements the simulator interface over Web Serial. It unwraps the encoder angle on the host from the single-turn reading at 50 Hz, so the session angle survives a firmware tracking reset.
- **Pump channel (VC2):** connecting reads `PUMP GET`; on VC1 firmware the pump controls say the channel is missing. The header **Pump** readout shows the live output and time left. **Disable PWM** is an all-stop: it stops the servo pulse and the pump. See [Pump and dose test](#pump-and-dose-test-vc2).
- **Test:** `tests/workbench-usb-smoke.py` drives USB mode against a fake VC1 port backed by the simulator model. It covers connect, commissioning with all five outlets closed-loop, separate storage, lease expiry and disconnect. It is not a hardware test.

## Design profile 1.4.0: ±2° tolerance (2026-12-14)

`HY-RSV5-C@1.4.0` is the approved default. It is identical to 1.2.0 except positioning and verification tolerance are **±2.0°** instead of ±0.6°.

- **Why ±2°:** the CAD port geometry keeps the Ø4.5 rotor port fully open within ±9.5° (outlets 2–4) and ±5.0° (outlets 1 and 5). ±2° leaves room at the end outlets for horn/rotor/gear play (about 1°), endpoint teaching by eye (about 1°) and print error (about 0.8°).
- **Existing browsers:** on first load, the browser adds 1.4.0 and makes it active if 1.2.0 was active. 1.2.0 stays in the list. If you choose it again, it is not switched back.
- **Saved calibration is unaffected:** tolerance is not part of the calibration record in VC1 NVS.

## Pump and dose test (VC2)

Under **Controller diagnostics**. Works the same in the simulator and over USB.

- **Pump channel:** choose **Steady** (real pump or an active buzzer, the default) or **Tone** (passive buzzer, 100–5000 Hz), set a run time (50 ms–30 s) and press **Run pump**. The controller refuses a run while the servo pulse is on, stops the pump if a move is requested, and stops it within 1 s if the browser stops pinging. It times every run itself.
- **Outlet dose test:** seats the chosen outlet with the normal encoder positioning routine, turns the servo pulse off, waits the release time, runs the pump for the dose time with the output set above, then compares the encoder before and after. **Dry-run cycle** does outlets 1 to 5 in order. In tone mode each outlet gets its own pitch (C6, E6, G6, C7, E7) so you can hear which one is dosing. A dose passes when the run reaches its time and the drift stays within the allowed drift. This measures the open TODO item *position during pumping*.
- **Dose results** are stored per mode with the rest of the history (`hy.bench.v1.doseTests` / `hy.bench.hw1.doseTests`), included in the controller snapshot and copyable as CSV.
- The simulator lets the unheld horn creep slowly while the pump runs (more on the *Large gear backlash* assembly), so drift shows up there too. That creep is a model, not a measurement.
- **Tests:** `tests/workbench-pump-smoke.py` (simulator) and the pump section of `tests/workbench-usb-smoke.py` (fake VC2 port). Neither opens a device.

## Weighing tab (WT1, 2026-12-18)

The weighing platform's own page (`labs/watering/weight-test/ui`, port 8766) now also lives here as the **Weighing** tab. It talks to the separate weighing ESP32 running WT1 firmware. No firmware change was needed.

- **Same connection as everything else:** the tab reads the weigh sensor through **Connect controller** in the header (see "One connection" below); it has no connect button of its own. A controller without a weigh sensor (VC1, VC2) is reported as such. The header's **Weight** readout shows the live weight (or counts) from every tab.
- **Calibration belongs to a platform ID.** Enter the platform ID (for example `W2.7-01`). Grams are shown only while that ID matches the stored calibration's. Zeroing a platform with a different ID starts a new calibration and keeps the old one restorable. Change the ID whenever the platform is rebuilt or rewired, so a stale calibration never shows a weight.
- **Corner press test by position, not sensor number.** The four load cells form one bridge on one HX711 channel; the board cannot tell them apart. The test is a top view of the platform: front left, front right, back left, back right (front = the side facing you). A corner that moves the reading the other way is marked red: its cell is wired in reverse.
- **Stages** as in the weighing lab: A electrical, B corner press test, C calibrate (zero, known weight, return to zero, linearity), D corner loading (centre plus four corners), E stability. Graph windows of 1, 5 or 15 minutes.
- **Storage:** `hy.weight.calibration` (+ `.previous`), `hy.weight.session`, `hy.weight.platform` in this browser for this address. The old :8766 page keeps its own `wt1.calibration`; bring one across with a calibration file.
- **`js/wt-model.js` is a byte-for-byte copy of `labs/watering/weight-test/ui/model.js`** (protocol parsing, statistics, calibration maths, tested by `labs/watering/weight-test/tests/model.test.js`). Change the lab copy and copy it across; the smoke test fails if they differ.
- **Test:** `tests/workbench-weight-smoke.py` drives the tab against a fake WT1 board (and a fake valve board) in headless Chrome. No device is opened.

## Outlet count is a product choice (2026-12-21, branch `watering/outlet-count`)

Commissioning starts with **Which valve?**: one button per outlet count from 2 to 7 (one outlet needs no selector; 7 is the owner's working maximum, and the controller record has room for 8). Counts 3 and 5 have approved profiles. Any other count is marked * and, when chosen, gets a generated **experimental** profile `HY-RSV<N>-C@1.4.0-exp`: outlets evenly spaced over 240° (outlet k at 240·(k−1)/(N−1)), the 1.4.0 parameters, approach from above for outlet 1 and from below for the rest, spot check on the middle outlet. Its ±2.0° tolerance is copied from the five-outlet valve, not derived from a stator of that count, because none has been built; approve or edit it in the Design laboratory once one exists. A controller holding a calibration for a count with no profile gets the same generated profile on connect. Choosing one makes that profile active; changing it after teaching clears the saved endpoints. The operator teaches outlet 1 and the last outlet; the others are placed from the profile's `nominalOutletAnglesDeg` (not by dividing evenly), verified closed-loop, and saved. Everything that listed outlets 1–5 now follows the valve in use: the calibration's outlet count if one is loaded, otherwise the active profile's (manual outlet buttons, lab and dose pickers, run-all and dry-run cycles, the selector drawing, learned table). New approved profile **HY-RSV3-C@1.4.0** for the C02k three-outlet stator: 0/120/240°, the same rotor, drive, ports and parameters as HY-RSV5-C 1.4.0, spot check on outlet 2. It is approved so it can be chosen at commissioning; no three-outlet assembly has been verified on hardware yet. The profile editor warns when outlet count, angle list, per-outlet approach directions and spot-check outlet disagree, and such profiles are not offered at commissioning.

The controller record is now version 2 and stores the outlet count (see the [valve-commission README](../../../watering/valve-commission/README.md#assembly-calibration-in-controller-memory)). On connect, the workbench picks the profile that matches the controller's outlet count and makes it active. Saving falls back to the version 1 record for five outlets on older firmware; a three-outlet save on older firmware is refused with a message to flash the new VC3 build. Calibrations stored in a browser before this change (`endpoints.outlet5`) are migrated to `endpoints.last` on load. Test: `tests/workbench-outlets-smoke.py`.

## Coming back to a commissioned controller (2026-12-22, owner request)

Owner: "I saved the calibration. When I come back to it - it should let me get to verification." When a calibration is loaded (read from controller memory on connect, or kept in this browser) and commissioning has not been started, Product commissioning shows **This controller is commissioned: N outlets** with the profile, endpoints, span and save time, and two buttons. **Verify it** puts that calibration into the wizard as it stands (endpoints marked saved, steps 1 and 2 done) and opens step 3; verification, the visual spot check and the summary then run as usual, and saving writes the record again with the new verified PWMs and save time (endpoints unchanged). **Commission again** hides the panel and starts at step 1. Test: step 5b of `tests/workbench-outlets-smoke.py`.

## One connection for the controller (2026-12-22, owner request)

Owner: "connect controller should be fine. If it has the weigh sensor or the encoder is immaterial". The header has one **Connect controller** button (Hardware: USB · controller). After opening the port, the workbench asks `VC1 VERSION` and works out what the controller has:

| Controller | Valve | Pump | Weighing |
|---|---|---|---|
| VC3 | when the encoder answers | yes | yes |
| VC2 | when the encoder answers | yes | no weigh sensor |
| VC1 | when the encoder answers | no | no weigh sensor |
| WT1 alone (no VC1 replies, WT1 lines seen) | no | no | yes |

A missing or lost encoder no longer refuses or closes the connection. The header Encoder readout says **not answering**, the reason (check the J6 wires) appears under the button, valve moves, commissioning and calibration-record buttons say why they are off, and a servo that was holding is turned off with an ENCODER_LOST fault. The pump and weighing keep working. The link closes only when the port closes or the controller sends nothing for 3 s. The Weighing tab's own connect button and second serial port are gone. Tests: `workbench-vc3-smoke.py` (VC3 with and without the encoder, the encoder dropping out mid-session), `workbench-weight-smoke.py` (WT1 board through Connect controller, VC2 reported as having no weigh sensor).

## VC3: valve and scale on one board (2026-12-21, review branch)

With the integrated controller board, one ESP32 runs [VC3](../../../watering/bench-vc3/README.md): VC2 plus WT1 on one USB port. Connect the valve link as usual; when the board answers `VC1 VERSION` with VC3, the Weighing tab uses the same connection (`USBHW.wt1` receives the `WT1 ...` lines, `USBHW.sendRaw` sends its commands) (superseded 2026-12-22 by "One connection for the controller" above). Test: `tests/workbench-vc3-smoke.py` (fake VC3 port).

## Files

| File | Purpose | Port to firmware? |
|---|---|---|
| `index.html` | Markup for the three areas | No (UI) |
| `css/app.css` | Styles | No |
| `js/sim.js` | **Simulated hardware**: servo, valve rotor, AS5600, USB link, serial log, virtual clock | No |
| `js/usb.js` | **Real hardware link**: the same interface over Web Serial to VC1 (HOLD/OFF/PING/RATE, encoder stream, real-time clock) | No |
| `js/core.js` | **Controller logic**: calibrated encoder frame, derived targets, standard approach, settle detection, iterative positioning, learning, profile schema | **Yes**. This is the algorithm reference |
| `js/charts.js` | Small dependency-free SVG chart helper | No |
| `js/app.js` | UI wiring for commissioning, lab and diagnostics | No |
| `js/wt-model.js` | WT1 protocol, statistics and calibration maths; copy of the weighing lab's `model.js` | No |
| `js/weight.js` | Weighing tab: its own WT1 Web Serial link and UI | No |


Open `index.html` in any modern browser. No build step and no server. Fonts load from Google Fonts when online and fall back to system fonts offline.

`core.js` talks to hardware only through `sim.setPwm(us)`, `sim.disablePwm()`, `sim.readEncoder()`, `sim.telemetry` and `sim.clock.sleep(ms)`. A real implementation swaps the simulator for a Web Serial adapter with the same five members.

---

## 1. Navigation and workflow

The **header** is always visible. It holds the link status with a Connect button, the motion state, the live PWM and encoder readouts, the pump interlock, two simulation-only selectors (assembly variant and sim speed) and **Disable PWM**. Disable PWM cancels any running task and sends `SERVO OFF`. A striped bar under the header says that all values are simulated.

Three areas, routed by URL hash (`#commission`, `#lab`, `#diagnostics`):

### Product commissioning (`#commission`): four-step wizard, 1–2 minutes of operator time

1. **Initialize.** Choose the valve (outlet count). Command 1500 µs and fit the indexed horn adapter as drawn. This step can be skipped when the assembly is already indexed.
2. **Calibrate endpoints.** The servo moves to the design nominal for outlet 1 (650 µs). The operator adjusts with coarse (±50/100 µs) or fine (±5/10 µs) buttons, or types a PWM value, then presses **Save outlet 1 position**. Repeat for the last outlet (outlet N, starts at 2400 µs). Fine moves use the standard approach by default (retreat by the profile distance, then approach from the profile direction). The side panel shows the selector, the PWM command, the raw encoder value and a *simulated* visual offset. On real hardware the operator looks at the valve instead. After both saves, the targets between are **derived** from the design's angle table (never taught) and the span is checked against the design.
3. **Automatic verification.** Each outlet is driven with the approved positioning routine, pump off. The table shows target encoder position, measured position, error, attempts, final PWM and result. Then there is a separate **visual spot check** (the profile's spot-check outlet: 3 on five outlets, 2 on three): the operator answers Aligned or Not aligned. Encoder verification and visual acceptance are recorded as different things.
4. **Finish.** A summary shows endpoints, span, travel, outlets verified, worst error, attempts, visual check and operator time. **Save calibration** writes it (simulated NVS write plus browser storage). If any check failed, the assembly is flagged as an **exception**: the save stores an exception record, and **Investigate in Design laboratory** opens D with the failing outlet selected.

### Design laboratory (`#lab`): five sections

* **A · Manual control.** Direct PWM entry, step buttons (1–100 µs), outlet shortcuts, and **Direct** or **Standard approach** mode (direction and distance). Readouts: raw count, raw angle, unwrapped angle, logical valve angle (when calibrated), magnet/AGC, last commanded PWM, settling status, last move size, and the simulated rotor angle (ground truth, simulation only). Observed-alignment buttons record what the engineer sees, separately from the measured data. Telemetry shows encoder angle and PWM command on one time base.
* **B · Approach characterization.** Three experiment types: approach-distance sweep, repeatability at one distance, and PWM→encoder curve. The target can be an outlet or any PWM. Settings: lower and/or higher approach, distances (default 10, 25, 50, 75, 100, 150, 200, 300 µs), repetitions, a random preceding move (to vary history), drive duration, settle window and band, motion timeout, verified travel limits, and stall threshold. The **planned movement sequence** is shown before you start. It flags retreat points outside travel and estimates duration. Start and Cancel; live telemetry; trial table; tag the last trial's observed alignment.
* **C · Experimental results.** Pick a stored run. You get: final angle vs approach distance (per direction, mean ± σ, observed markers, outlet target line); repeatability (σ and peak-to-peak) vs distance with the σ limit; error histogram by direction; PWM→encoder curve for both directions with a linear reference; and aligned run telemetry. A statistics table gives n, moved, failure rate, mean, σ, min, max, p-p, settle time and observed alignment. Set the acceptance criteria (max failure rate, max σ) and the app reports the **smallest reliable approach distance**: the smallest distance where it and every larger distance pass. One click writes it into an experimental profile.
* **D · Positioning algorithm.** Every parameter is editable: direction, approach distance, gain, max correction per iteration, tolerance, drive and settle time, band, timeout, retries, minimum verified movement and stalls before fault. Run one outlet, all five, or 10 random. You can start from learned PWM. The iteration table and the convergence chart (error per iteration with a tolerance band, plus PWM per iteration) show every step. Parameters can load from the active profile or save to an experimental one. Without a calibration you can record a quick bench calibration.
* **E · Design profiles.** List, select, compare (differences are highlighted), edit (experimental only), duplicate as experimental, approve as a new version, set active, delete, import JSON, copy or download JSON. Approved profiles are read-only.

### Controller diagnostics (`#diagnostics`)

* Identity, encoder health and the serial log.
* The three persistent categories, colour-coded: **Design profile** (black), **Assembly profile** (orange) and **Learned operational data** (blue).
* Learned PWM per outlet next to the linear estimate and the verified PWM. **Run 10 simulated watering cycles** shows operational adaptation.
* Positioning history, fault history and JSON export for each category or the full snapshot.

---

## 2. States and transitions

### Link
`disconnected` → (Connect) → `connected` → (Disconnect, or cable loss) → `disconnected`.
Losing the link during a task raises fault `LINK_LOST` and stops the task.

### Motion state (header pill)

| State | Meaning | Entered when | Leaves to |
|---|---|---|---|
| `disconnected` | No link | link closed | `disabled` on connect |
| `disabled` (PWM off) | No PWM output, servo limp | connect, Disable PWM | `moving` on any command |
| `moving` | PWM changed, inside drive duration | `setPwm` | `settling` |
| `settling` | Watching the encoder for a stable window | drive time elapsed | `idle`, `verified`, `fault`, or `moving` (next step of an approach) |
| `idle` | Holding PWM, not verified against a target | manual move done | `moving` |
| `verified` | Positioning reached tolerance | `positionOutlet` ok | `moving` |
| `fault` | Positioning or motion failed | see codes | `moving` on next command (a firmware design may latch, see `safety.latchFaults`) |

Disable PWM goes from any state to `disabled` and cancels the task.

### Fault codes
`SETTLE_TIMEOUT` (no stable window before the motion timeout), `NO_MOVEMENT` (final approach moved less than the minimum verified movement N times in a row), `RETRIES_EXHAUSTED`, `TRAVEL_LIMIT` (target, retreat or correction outside verified travel), `LINK_LOST`.

### Commissioning wizard
`1 Initialize` → (command 1500 µs or skip) → `2 Endpoints` → (both saved, draft calibration built) → `3 Verification` → (all outlets run, then visual check or skipped if that outlet failed) → `4 Finish (pass | exception)` → Save → optional restart.
You can go back to a completed step from the stepper. Saving new endpoints throws away any earlier verification.

### Positioning algorithm (`core.js → Controller.positionOutlet`)
```
pwm ← learned[k] ?? verified[k] ?? linear(ep1, ep5, k)
loop i = 1 … maxRetries+1:
    plan approach: retreat = pwm ∓ distance (direction from profile; auto flips if outside travel)
    move(retreat) → settle;  move(pwm) → settle      # final approach distance is always `distance`
    meas = calAngle(raw)
    err  = meas − target
    if final approach moved < minVerifiedMove: noMove++ → fault NO_MOVEMENT after maxNoMove
    if not settled: fault SETTLE_TIMEOUT
    if |err| ≤ tolerance: success
    corr = clamp(−gain · err · (µs/°), ±maxCorrection), at least 1 µs
    pwm += corr   (fault TRAVEL_LIMIT if outside travel)
fault RETRIES_EXHAUSTED
```
Settling: after `driveMs`, sample the encoder every 20 ms. The move is settled when the peak-to-peak over the last `windowMs` is ≤ `bandDeg`. Settle time is reported as the time from the command until the encoder last left a ±band/2 window around its final value.

---

## 3. JSON structures

All documents carry a `schema` string with a version number. Units are in the field names (`Us`, `Deg`, `Ms`).

### Design profile `hy.design-profile/1`. Shared by every unit of a mechanical design.
```json
{
  "schema": "hy.design-profile/1",
  "id": "HY-RSV5-C@1.2.0",
  "designId": "HY-RSV5", "revision": "C", "version": "1.2.0",
  "status": "approved",                 // "approved" | "experimental"
  "approvedFrom": "HY-RSV5-C@1.3.0-exp", // present when promoted
  "name": "Five-outlet rotary selector, rev C",
  "createdAt": "2026-11-28T10:00:00Z",
  "notes": "…",
  "mechanics": {
    "outletCount": 5, "nominalOutletAnglesDeg": [0, 60, 120, 180, 240],
    "encoderGearRatio": 1.0, "encoderDirection": -1,
    "servoPwmAbsMinUs": 500, "servoPwmAbsMaxUs": 2500, "overtravelUs": 100
  },
  "approach": { "distanceUs": 100, "preferredDirection": "auto",
                "perOutletDirection": ["higher","lower","lower","lower","lower"], "driveMs": 250 },
  "settling": { "windowMs": 300, "bandDeg": 0.2, "timeoutMs": 2500 },
  "positioning": { "toleranceDeg": 0.6, "correctionGain": 0.8, "maxCorrectionUs": 40,
                   "maxRetries": 4, "minVerifiedMoveDeg": 0.3 },
  "commissioning": { "verifyToleranceDeg": 0.6, "spotCheckOutlet": 3,
                     "expectedSpanDeg": 240, "spanToleranceDeg": 12 },
  "safety": { "pumpInterlockDuringMotion": true, "maxConsecutiveNoMove": 2,
              "motionTimeoutMs": 3000, "latchFaults": true }
}
```

### Assembly calibration `hy.assembly-calibration/1`. Unique to each physical controller.
```json
{
  "schema": "hy.assembly-calibration/1",
  "serial": "HYW-24-0117", "designId": "HY-RSV5", "designRevision": "C",
  "profileId": "HY-RSV5-C@1.2.0", "outletCount": 5,
  "createdAt": "…", "savedAt": "…",
  "status": "commissioned",             // "draft" | "commissioned" | "exception" | "bench"
  "encoder": { "direction": -1, "refRawDeg": 205.40, "refRawCount": 2337 },
  "endpoints": {
    "outlet1": { "pwmUs": 657,  "rawCount": 2337, "rawDeg": 205.40, "approach": "higher" },
    "last":    { "outlet": 5, "pwmUs": 2400, "rawCount": 3702, "rawDeg": 325.37, "approach": "lower" }
  },
  "spanDeg": 240.03,
  "travel": { "minPwmUs": 557, "maxPwmUs": 2500, "verified": true },
  "derivedTargets": [
    { "outlet": 1, "logicalDeg": 0,   "targetCalDeg": 0.0,    "targetRawCount": 2337, "pwmEstimateUs": 657 },
    { "outlet": 3, "logicalDeg": 120, "targetCalDeg": 120.02, "targetRawCount": 971,  "pwmEstimateUs": 1529 }
  ],
  "verification": {
    "at": "…", "result": "pass", "toleranceDeg": 0.6,
    "outlets": [ { "outlet": 1, "result": "ok", "code": null, "finalPwmUs": 657,
                   "measuredCalDeg": 0.09, "errorDeg": 0.09, "attempts": 1 } ],
    "visualCheck": { "outlet": 3, "result": "aligned", "source": "operator", "at": "…" }
  }
}
```
`derivedTargets` is shortened here. The real document has all five outlets.

### Learned operational data `hy.learned-operational/1`. Acquired automatically.
```json
{
  "schema": "hy.learned-operational/1", "serial": "HYW-24-0117", "updatedAt": "…",
  "outlets": [ { "outlet": 3, "learnedPwmUs": 1524, "samples": 3, "successes": 3, "faults": 0,
                 "meanAttempts": 1.0, "lastErrorDeg": 0.40 } ],
  "reliability": { "moves": 10, "successes": 10, "faults": 0, "firstTrySuccesses": 10 },
  "correctionHistory": [ { "at": "…", "outlet": 3, "result": "ok", "code": null, "attempts": 1,
                           "startPwmUs": 1524, "finalPwmUs": 1524, "finalErrorDeg": 0.40 } ]
}
```
Learned PWM update: the first success sets the value, then `learned = round(0.7·learned + 0.3·final)`. The history keeps the last 100 entries.

### Experiment result `hy.experiment-result/1`
```json
{
  "schema": "hy.experiment-result/1", "id": "EXP-MXHTHCV2", "type": "sweep",   // sweep | repeat | curve
  "status": "complete", "createdAt": "…", "durationMs": 82000, "simulated": true,
  "controller": { "serial": "HYW-24-0117", "firmware": "0.9.3-sim" }, "simVariant": "nominal",
  "profileId": "HY-RSV5-C@1.2.0", "calibration": { "status": "commissioned", "spanDeg": 240.03 },
  "angleFrame": "calibrated",           // or "session-unwrapped" without a calibration
  "config": { "dists": [10,25,50,75,100,150,200,300], "dirs": ["lower","higher"], "reps": 6,
              "target": 1964, "targetOutlet": 4, "pre": 250, "driveMs": 250, "windowMs": 300,
              "bandDeg": 0.2, "timeoutMs": 2500, "travel": { "minPwmUs": 557, "maxPwmUs": 2500 },
              "stallDeg": 0.3 },
  "trials": [ { "n": 1, "distanceUs": 100, "direction": "lower", "rep": 1, "prePwmUs": 2101,
                "retreatPwmUs": 1864, "targetPwmUs": 1964,
                "finalAngleDeg": 180.17, "finalRawDeg": 25.23, "targetCalDeg": 180.02,
                "approachMoveDeg": 13.6, "moved": true, "settled": true, "settleMs": 190,
                "observed": null,               // "aligned" | "short" | "past" | null (operator)
                "tStartMs": 0, "tEndMs": 1650 } ],
  "curve": [ { "direction": "lower", "pwmUs": 775, "angleDeg": 16.9, "rawDeg": 188.5,
               "settled": true, "settleMs": 210 } ],
  "telemetry": [ [0, 1964, 181.2] ]      // [tMs, pwmUs|null, encoderUnwrappedDeg], downsampled
}
```
Each trial keeps commanded values (`…PwmUs`), measured values (`final…Deg`, `approachMoveDeg`, `settleMs`) and the operator observation (`observed`) as separate fields. Summary statistics are derived when needed and are not stored.

### Proposed serial commands (as shown in the simulated log)
`HELLO` → `HY-WC FW=… DESIGN=… SN=…` · `SERVO PWM <us>` → `OK PWM=<us> PUMP=OFF` · `SERVO OFF` · `ENC?` → `ENC RAW=<0..4095> DEG=<f> MD=<0|1> AGC=<n>` · `PUMP OFF` → `OK PUMP=OFF INTERLOCK=CAL` · `CAL SAVE {json}` → `OK NVS WRITE cal.v1 CRC=…`.

---

## 4. Assumptions and design decisions

1. **Calibrated encoder frame from raw counts.** `cal = ((dir·(raw − refRaw) + 60) mod 360) − 60`. It is 0° at outlet 1 and increases toward outlet 5. It does not depend on mounting offset, gear reversal or the 0/360 wrap, and it survives power cycles. The unwrapped angle is only continuous within a session, so it is shown for engineering but never persisted. The span must stay under 300°.
2. **Encoder direction and span are measured, not assumed.** They come from the session-continuous difference between the two endpoints. A 1:1 mesh reverses direction, so the default profile has `encoderDirection: -1`.
3. **Intermediate targets are linear in encoder angle and in PWM estimate.** The encoder target is exact by geometry. The PWM estimate is only a starting point, because the servo transfer is not perfectly linear. The closed loop absorbs the error.
4. **The final approach always covers exactly `distanceUs`.** Corrections change the target, never the approach length. Retreat points outside verified travel flip direction (`auto`) or raise `TRAVEL_LIMIT`.
5. **Per-outlet default directions.** Outlet 1 is approached from higher PWM, because there is no room below it. The others are approached from lower.
6. **Verified travel** is the span of the endpoints plus `overtravelUs`, clamped to the servo's absolute limits. It is marked verified only when all outlets pass.
7. **Encoder verification and visual acceptance are separate.** The encoder proves repeatable positioning. One visual spot check proves that encoder targets line up with real ports. Commissioning passes only if both pass.
8. **PWM estimate order in operation:** learned → verified at commissioning → linear. Operation does not need manual recalibration.
9. **Experimental vs approved profiles.** Approved profiles cannot be edited. Changes are made in an experimental copy and promoted as a new minor version. Commissioning uses the *active* profile, and the UI warns when it is experimental.
10. **Simulation model (sim.js), not a claim about real hardware:**
    * Assembly offset, gain error and a sinusoidal non-linearity.
    * A breakaway friction threshold re-sampled for each command, mean about 2.6°, so 10–25 µs commands often stall or creep.
    * Stop-short that grows and gets noisier after short moves.
    * Horn→encoder backlash of 0.55° and horn→rotor play of 0.9° as dead zones.
    * Encoder noise of 0.04° and 12-bit quantisation.
    * Variants for high friction, large backlash, a binding zone near outlet 3 and a weak magnet.
    * The numbers are placeholders to tune against bench data.
11. **Virtual clock.** Timing values (drive, settle, timeout) are in controller time. Sim speed runs experiments faster without changing results.
12. **Storage.** Everything persists in `localStorage` under `hy.bench.v1.*`. If storage fails, the app keeps working in memory. Stored experiments are capped at 10 runs with downsampled telemetry.
13. **Not implemented in the prototype:** Web Serial, firmware-side fault latching, pump control, authentication and multi-unit fleet views.
