# HomeYantric bench · Design D selector

This standalone ESP32-S3 calibration tool pairs one servo, one metal 25T disc and one production horn adapter with the assembly ID on its sticker. It uses GPIO4 at 50 Hz, Web Serial at 115200 baud and the physical v1.0i jig. The watering controller and pump are outside this app.

## Run the bench

From this directory:

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory ui
```

For the **simulation and design workbench**, open http://127.0.0.1:8765/workbench/. See the [workbench guide](ui/workbench/README.md) for the simulator-to-USB manual test workflow.

The default page is now [assembled valve commissioning](../watering/valve-commission/README.md), which requires different firmware. For this historical servo-center jig and hydraulic tool open http://127.0.0.1:8765/jig.html in desktop Chrome or Edge. Close any serial monitor, then use **Connect USB**. Use the same browser profile, host and port to recover local records. Create an assembly ID or load an existing assembly. Edits and captures autosave locally. Use **Back up draft** for recovery outside this browser; clearing site data removes local records.

Output starts disabled. **Disable PWM** drives the signal low and the servo may release its holding torque. Closing the browser or disconnecting USB communications does not itself send OFF; use Disable PWM before changing the mechanical setup. Power the servo from its rated supply, share ground with the ESP32, and keep the valve unloaded for initial setup.

New profiles and firmware start at 500–2500 µs with PWM off at boot. Existing profiles retain their saved limits. Before two marks are measured, the jig estimate assumes 2000 µs across 240°; the separate servo diagnostic uses nominal 270° travel. Set assembly-specific limits appropriate to the jig and servo. The firmware accepts limits inside its absolute 500–2500 µs envelope and rejects out-of-range raw or diagnostic commands. These absolute bounds are protocol limits, not measured travel. If a reference is unreachable within verified safe travel, keep a draft and review the indexing or assembly. Disable output before applying limits that exclude the held pulse. Limits persist in the browser profile; controller limits are volatile and re-synchronized when connected. Loading a different profile never moves the servo. If its limits differ, use **Apply limits** before moving.

## Index and measure

1. Mount the servo, command nominal center (1500 µs), and attach the temporary pointer to the metal disc.
2. Seat the disc coarsely on the servo spline near **logical 120°**, which is **240° on the shaft-up CAD jig**. Tighten the central screw with the pointer still installed. Keep the disc fixed on that spline throughout calibration and handoff.
3. Select a jig angle, move, trim to the mark and record from increasing PWM. Approach from the opposite direction and record from decreasing PWM. Repeat at all five marks. A recording is the PWM readback when the operator confirms alignment, not rotor position feedback.
4. For new assemblies the curve is piecewise linear through the five directional means. Controls accept intermediate logical angles without changing calibration. The ≥10 µs hysteresis flag is a review threshold. Complete and export JSON before changing the jig. Legacy v1 profiles keep their original primary-only curve; do not infer direction from old unlabeled readings.
5. Keep the disc on its spline when installing the keyed adapter. Select the physical assembly by sticker ID. Use the separate supplied **Servo 1** data set to try the bench without touching an existing record.

## Test a stator

Choose a stator and outlet. Universal provides one through six equal-spaced outlets; this is not a claim of physical compatibility. R10 preserves the historical mismatch, including the inaccessible outlet. R11 has manual logical targets 70/150/230°, hole CAD 50/330/250°, provisional reverse-direction transform with 120° phase, and a 10° end reserve. Servo 1's prior experimental predictions are notes, never commands.

Use **Move to target**, jog within calibrated travel, inspect through the barb and record each approach separately. Repeat for each physical assembly. Store test conditions in the notes. Experiment with phase, direction, per-outlet angles or reserve without editing the nominal stator; **Reset to nominal** discards overrides. Inverse logical position is an estimate from calibration, not an encoder reading. Errors are relative to the original nominal target, even under overrides. Travel margin reports distance from the measured alignment to the nearer endpoint of the servo curve, not verified clearance.

Custom stators and all alignment attempts are stored locally. Export bench JSON for a snapshot of assemblies, stators and runs and CSV for observation-level analysis. Comparison groups distinguish revision, approach, calibration curve, outlet count and overrides. Compare like conditions; repeated agreement across assemblies is evidence for the stator design, not automatic validation. Capture of hydraulic data never modifies a servo curve.

## Pump interlock

The installed servo-only firmware remains compatible. The default new firmware also disables the pump. Live testing requires a separately verified active-high driver, safe board-specific GPIO, external gate pull-down, suitable pump protection and a physical power cutoff. No pump speed PWM is implemented.

In a dedicated pump-enabled build, select **Selector bench pump (experimental)** in menuconfig and set the verified GPIO. No default pin is assumed. The commissioning operator must verify OFF at power-up and reset and test the cutoff with a dummy load before connecting a pump. Check capability, prepare the outlet (stop, move, settle), inspect alignment, then explicitly authorize one 100–3000 ms run. The controller enforces a minimum settle time and a local shutoff timer independent of USB. **Emergency pump stop** requires working serial communications; use the physical cutoff on link failure. A request to move during pumping stops the pump and rejects the move. No flashing or automatic pumping is required for calibration or manual alignment tests.

See [Profile format](PROFILE.md) for the production JSON, CSV, C arrays and NVS integration rules.

## Firmware and tests

With ESP-IDF activated, run `idf.py -B build -D IDF_TARGET=esp32s3 build`. This lab uses the HomeYantric 16 MB ESP32-S3 partition layout. Keep production watering firmware separate from the calibration app.

```sh
node tests/profile.test.js
node tests/hydraulic.test.js
python3 tests/browser-smoke.py
```

The browser test uses headless Chrome, a temporary browser profile and a mock serial controller; set `CHROME` to the executable path if necessary. It never selects a physical port.

Bench commands are newline-terminated: `@tag STATUS`, `PWM us`, `ANGLE tenths`, `LIMITS low high`, and `OFF` (prefix each command with its own `@tag `). Tags are 1–20 lowercase hexadecimal characters. Successful replies are `ACK tag enabled applied_us requested_us low high`. Disabled output reports applied_us=0. Rejections return `ACK tag ERROR`. The UI ignores mismatched replies and drops the session on timeout. Legacy untagged ANGLE/STATUS commands retain their SERVO replies when output is enabled; STATUS reports ERROR when disabled. The diagnostic angle is relative to electrical neutral and is never a selector calibration measurement.

Optional tagged commands on pump-enabled firmware: PCHECK (capability), PSTOP (off and prepare for a fresh PWM move), PRUN ms (one bounded timed run). Reply format is unchanged.
