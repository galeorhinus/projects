# Valve commissioning records

Workbench exports from real hardware, kept as the history of each physical assembly. They are not deployment profiles. The controller's own copy of the calibration lives in VC1 NVS (see the [VC1 README](../README.md#assembly-calibration-in-controller-memory)).

## 2026-12-14 — HYW-24-0117, first closed-loop commissioning (owner, workbench USB mode, VC1 `59817448`)

Valve board MAC fc:01:2c:d1:33:3c. Design profile HY-RSV5-C@1.2.0: 100 µs approach, ±0.6° tolerance, gain 0.8, max 40 µs per correction, up to 5 attempts.

- **Endpoints:**
  - outlet 1: 550 µs, raw 3584, approached direct;
  - outlet 5: 2400 µs, raw 2253, approached from lower PWM;
  - encoder span 243.0° (direction +1);
  - travel 500–2500 µs.
- **Verification passed:**

  | Outlet | Final pulse | Encoder error | Attempts |
  |---|---|---|---|
  | 1 | 550 µs | +0.44° | 1 |
  | 2 | 1076 µs | +0.59° | 3 |
  | 3 | 1528 µs | −0.04° | 4 |
  | 4 | 1967 µs | −0.51° | 2 |
  | 5 | 2400 µs | −0.53° | 1 |

- **Visual check:** the owner confirmed outlet 3 as aligned and reported that the run "worked perfectly".
- **History:** 15 positionings and 0 faults. Outlet 3 twice needed **5 attempts**, the maximum for this profile; outlets 2 and 4 often needed 3–5. Several final errors sit near the ±0.6° edge. The loop works, but it is close to its retry limit. The next step is to tune approach distance, gain and tolerance with the Design laboratory experiments.
- **Labelling bug:** `learned.json` is marked `simulated: true`. The workbench version used reset the learned data with the simulator's default label when saving. The data is from hardware; this was fixed in `40f556b0`.
- **Stored on the controller:** written to VC1 NVS with the owner's approval on 2026-12-14, CRC 496ddcc3, confirmed by read-back. It matched the browser copy after reconnecting and survived a power cycle (owner).

## 2026-12-14 — HYW-24-0117, outlet dose test with the buzzer stand-in (owner, workbench USB mode, VC2 `1fb3c518`)

[`2026-12-14-HYW-24-0117-dose-buzzer.csv`](2026-12-14-HYW-24-0117-dose-buzzer.csv): 8 doses. Outlet 4 got a 20 s dose; then outlets 1 and 5; then a 1–5 cycle at 5 s each. Steady output drove an active buzzer through the GPIO7 MOSFET, so there was **no water, pressure or pump vibration**. Each dose seated the outlet by encoder, turned the servo pulse off, waited 400 ms, pumped, then re-read.

- **All 8 passed.** Every run reached its time (`DONE`).
- **Drift with the servo off was within one encoder count:** |drift| ≤ 0.035° and peak excursion ≤ 0.088°. One AS5600 count is 0.088°.
- **Turning the pulse off moved the valve by at most one count.** Seat error and error after the dose differ by 0 to 0.088°.
- **This is a baseline, not the answer to "position during pumping".** With nothing pushing on the valve, the unpowered 20K-02 and the valve stay put. Repeat with the real pump and water, where pressure and vibration act on the rotor.
- **Seating needed up to 4 attempts** (outlet 4) with the ±0.6° tolerance, the same pattern as the commissioning run. See the tolerance item in the [to-do list](../../../../devices/watering/handoff/TODO.md).
