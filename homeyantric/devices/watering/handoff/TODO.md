# Watering to-do list

Owner-agreed open items. Started 2026-12-14 (Claude). Tick items off with a date and a link to the record that closes them.

## Selector valve (HYW-24-0117 bench, VC1 + workbench)

- [x] **Decide the positioning tolerance from the port geometry, not from encoder resolution.** Done 2026-12-14 (owner approved): design profile `HY-RSV5-C@1.4.0` sets positioning and verification tolerance to **±2.0°** (was ±0.6°). Still worth measuring the real horn/rotor/gear play and checking as-printed parts, then revisit (for example, wider for outlets 2–4). Owner, 2026-12-14, first moves with 1.4.0: all outlets good; outlet 2 looks about 1° off by eye, which is within its ±9.5° full-flow window. Outlet 2 also sat at +0.59° by encoder in commissioning and +0.59° in the dose test, so check whether the offset is repeatable and in the same direction. From CAD (`lib/Design_D_v7_1z_Keyed_Selector_Assembly.scad` stator R13, `lib/Design_D_v7_1o_Rotor_Horn_Adapter.scad` rotor):
  - the rotor port at the sealing face is Ø4.5 (r 2.25) on PCD 28 (r 14);
  - each stator outlet is an elongated slot: an arc of r 14, Ø5.5 wide (r 2.75), swept ±7.5° for outlets 2–4 and ±3° for outlets 1 and 5.
  - The rotor port stays fully inside the slot while its centre is within 0.5 mm of the slot centreline. That gives **±9.5° (outlets 2–4) and ±5.0° (outlets 1, 5) with no restriction**, about 8× the current tolerance. Partial overlap beyond that still flows.
  - To check: whether the as-printed parts match the CAD (R13 stator, R09 rotor), gear backlash between rotor and encoder, and a sensible margin, for example ±2° acceptance.
  - Owner, 2026-12-14: visually the rotor lands close to the centre, but viewing through the barbs adds parallax.
- [ ] **Visual alignment method.** The owner will send photos of how alignment is judged through the barbs. Then decide how much to trust the encoder against the eye when they disagree.
- [ ] **Tune the closed loop.** In the first commissioning, outlets 2–4 needed 3–5 attempts, and 5 is the limit ([records](../../../labs/watering/valve-commission/records/README.md)). Use the Design laboratory: approach-distance sweep, then gain. A wider tolerance (first item) may remove most retries on its own.
- [ ] **Small direct moves are unreliable** (owner): servo inertia and friction stop small moves short. Make every commissioning trim use the standard approach, including the coarse buttons. Then re-teach outlet 1, which is currently 550 µs and was saved from a direct move.
- [ ] **Servo 20K-02:** confirm the model, rated pulse range and supply voltage. Outlet 1 at 550 µs is 50 µs from the 500 µs protocol floor.
- [ ] **Run positioning on the controller.** Port `core.js` `positionOutlet` to C, using the NVS calibration, so watering does not need a browser. Do this after tuning.
- [ ] **Position during pumping.** Pump and servo never run at the same time (2026-12-09 requirement), so the PWM is off while pumping. Measure encoder drift with the pump running and decide whether a re-check or re-seat is needed before and after each dose. Tool ready: VC2 firmware and the workbench **Outlet dose test** (merged 1fb3c518). Bench stand-in is an active 5 V buzzer, so use Steady output. 2026-12-14: interlock, lease and dose/dry-run cycle pass on the bench with the buzzer; next, capture the drift CSV and repeat with the real pump running.
- [ ] **VC2 pump MOSFET at real pump current:** IRLZ34N gate is driven at 3.3 V (Rds(on) rated at 4–5 V). Measure MOSFET temperature and drain voltage with the real pump before relying on it; keep pump current off the breadboard.
- [x] **VC2 small gap (fixed 2026-12-15, pump check moved ahead of the tracking check; build and host tests only, not reflashed):** if encoder tracking is lost while pumping, a HOLD/MOVE gets NO_TRACK and does not stop the pump (it still stops at its run time or the 1 s lease). Move the pump check ahead of the tracking check.
- [ ] **Untracked `controller/mechanical/trials/D006_R13/D006_R13_Horn_Adapter_T60.stl`:** commit, ignore or leave. Owner to decide.

- [ ] **VC3 combined firmware (review branch `watering/vc3-combined-bench`, 2026-12-21):** built and host-tested; flashed 2026-12-21 on MAC 98:88:E0:04:4A:00. Owner to review; first flash on a known-good carrier, USB only, actuators disconnected, then P04–P06 one at a time. See [bench-vc3](../../../labs/watering/bench-vc3/README.md).
- [ ] **Outlet count as a product choice (branch `watering/outlet-count`, off the VC3 branch, 2026-12-21):** owner: "number of outlets is perhaps the most important product variation"; commission a three-outlet controller by choosing 3 outlets, verifying and saving. Workbench and version 2 calibration record (stores the outlet count) done, builds and tests pass, not flashed. Flashed 2026-12-22 (owner approved; now /dev/cu.usbmodem14301); the encoder answers. The controller holds a five-outlet calibration from 2026-12-21 21:37, loaded through the version 1 upgrade. Next: commission it again as 3 outlets and save, then check the record reads back `2 1 3 …`. Firmware positioning (item above) must read the outlet count and angle table, not assume five. Workbench now offers any count from 2 to 7 (owner, 2026-12-21); counts without an approved profile get a generated experimental one.
- [ ] **Check the stator geometry for 6 and 7 outlets before approving those profiles.** Even spacing over 240° on the r 14 port circle: 6 outlets 48° (11.7 mm between slot centres), 7 outlets 40° (9.8 mm). With straight Ø5.5 slots that leaves 6.2 mm and 4.3 mm of land, against the Ø4.5 rotor port. With the current swept slots (±7.5°) a 7-outlet stator leaves only about 2.5° (0.6 mm) of land, so its slots would need a shorter sweep, which narrows the full-flow window and sets the tolerance. Also check the seal between neighbouring outlets.

## Weighing platform

- [ ] Find and fix the jug/cap/funnel leak (about 1 g/min, 2026-12-13).
- [ ] Set the overload stop screws so they clear a full jug by a small gap. They had been shunting load.
- [ ] Low-water level: run the pump at 12 V with the final reservoir intake until it sucks air. Warn 500 mL above that level.
- [ ] WT1 Stage B (corner press) and Stage D (corner loading) tests on the rebuilt platform. 2026-12-18: the workbench **Weighing** tab labels them by position (front/back, left/right) because the four cells form one bridge and the old sensor numbers were lost in the rebuild. Re-zero and recalibrate under a new platform ID first.
- [ ] Rebuilt platform (owner, 2026-12-17: platform changed, wires resoldered). Quick read 2026-12-17 (Claude): WT1 streaming at 10 Hz, 0 invalid, 0 saturated, σ about 35 counts, about 34 counts drift in 30 s; reading moved about 20 000 counts between two reads a minute apart (cause not known). Old calibration (factor −345.05, tare 200464) no longer applies. Not yet checked with a known weight.
- [ ] Weighing UI next steps (discussed 2026-12-18): store the calibration on the weighing board (firmware change and flash approval), water as mL remaining with the low-water line, one-click re-zero with the empty jug in production.

## Flow sensor

Owner's sensor (label photo, 2026-12-18): **GREDIA GR-R401, Water Flow Sensor G1/4"**. F = 98 × Q ±3 % (F in Hz, Q in L/min), so about **5880 pulses per litre (5.88 per mL)**. Working range 0.3–6 L/min; water pressure ≤ 0.8 MPa. Red VCC (+), black GND (−), yellow signal; flow direction arrow on the body. Same pulse constant as the YF-S401 named earlier as the candidate.

- [ ] Measure the signal level at the supply used (5 V): the E006/C001 proposal brings it to IO9 through a 10k/20k divider. Confirm the high level and whether the output is open-collector before connecting it to the ESP32.
- [ ] Flow range: the pump gave about 0.75 L/min with no lift (about 73 Hz). At the real lift the flow may approach the sensor's 0.3 L/min lower limit, where the ±3 % does not hold. Check at the real head.
- [ ] Flow tab in the workbench: count pulses (PCNT on IO9) in the valve firmware; calibrate pulses per mL against the weighing platform (weight lost while pumping); add delivered volume to the dose test.

## Answered 2026-12-14 (owner)

- **O-rings:** fitted in all recent valve tests.
- **Servo:** "20o-02" in the 9 December session was a typo for **20K-02**.
- **Movement on its own after pauses:** no longer occurs. Attributed to miswiring.
