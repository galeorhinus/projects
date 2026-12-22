# PB-PPD-R02 — as-built Stage 1 reconciliation

Legacy key L001 R02; B-PPD-R01 / B001 R01. Electrical baseline [C-WTR-R01](../../circuits/C-WTR-R01/README.md) (C001 R01); logical terminal IDs retained with explicit pad mapping. Base `7d39a8f85f260d41f149de1c211c00674a00dc6a`, 2026-12-20, ChatGPT and owner. Status: provisional, Stage 1 assembled, unpowered checks only; not a complete as-built routing or release.

## Rationale

Physical board contains legacy wiring from earlier layout iterations. Owner chose to accommodate correct wiring instead of unnecessary desoldering. J2 was corrected in the preceding R01 checkpoint; no further jumper changes reported during R02 audit. Preserve R01 source and exports as historical reference. J3 placement and J6 physical contact order changed in the initial audit; subsequent C1 and D1 placement changes are recorded below.

## Revised Stage 1 placement

Physical coordinates (column,row), R01 drawing +6 columns/+1 row. Antenna up, USB down; solder-side view mirrored horizontally. The [machine-readable layout](layout.json) maps each terminal to a physical pad and records owner-reported continuity. Logical terminal numbers are not necessarily manufacturer connector contact numbers.

| Part | Physical pad order (top to bottom for connectors) | Net order | Status |
| --- | --- | --- | --- |
| J1 | (12,5–8) | GND, 3V3, IO5, IO6 | Retain installed; no new J1 tests |
| J2 | (12,10–12) | GND, V5, IO4 | Installed per photo; prior corrected wiring retained |
| J3 | (12,2–3) | GND, V5 | Installed; post-installation checks passed |
| J4 | (30,21–22) | V5, DRAIN | Installed; switched negative is not GND |
| J6 | (30,4–7) | 3V3, GND, IO1, IO47 | Installed; six post-installation checks passed |
| C1 | (28,12), (29,13) | V5 (+), GND (−) | Installed; 1000 µF 35 V prototype substitution |
| Q1 | (30,15–17) | GATE, DRAIN, GND | Installed; five checks passed |
| D1 | (28,20), (29,24) | V5 (K, stripe), DRAIN (A) | Installed; diode checks passed |
| R1 | (18,9), (18,13) | IO7, GATE | Retain 220 ohm |
| R2 | (20,13), (20,17) | GATE, GND | Retain 10 kohm |

**Connector compatibility:** J3 top pad corresponds to C001 J3 logical terminal 2; bottom to terminal 1. J6 top-to-bottom logical terminals 2,1,3,4. The R01 top-first J6 cable is not directly interchangeable. Verify actual connector orientation and label/re-pin the mating cable to the measured net order before connection. If external numbered pin assignments are changed rather than preserved through a documented cable/adapter mapping, the naming policy requires a separate circuit revision before release. No change to component values, GPIOs, circuit topology or firmware in this checkpoint.

## Wiring evidence and limits

J3 existing links at (13,2) and (13,3) reach GND and V5; exact bus landing rows not confirmed. Original right-side J3 pads stay unpopulated. J6 continuity establishes net order, not exact wire paths. Owner confirmed ground hub bridge at (29,9–12); initial contradictory C1 measurement superseded by repeated (29,12)–(12,2) continuity and (29,12)–(16,6) isolation. Initial audit retained C1 location; installation subsequently moved negative lead to (29,13). Three power rails pairwise no continuity. See layout.json for test pairs. Stage 2 connector placement and routes remain R01 reference only, not verified as built. No new complete net graph or physical short audit performed. Do not treat the R01 full-board drawings as R02 instructions.

## Next gate

Keep all power disconnected and carrier removed. Confirm connector clearance, current rating, wire gauge, actual cable polarity, R1/R2 resistance, component population and comprehensive active-net isolation including Stage 2 wiring. Installation now complete; see checkpoint below. Initial regulated current-limited 5V with carrier removed and peripherals disconnected; no 12V input. No simultaneous USB/external supply until backfeed isolation verified. Then individually qualify HX711, servo, encoder and pump using existing diagnostic firmware and owner-approved flashing only. Stage 2 connectors deferred. No powered qualification or release.

## 2026-12-21 — PB-PPD-R02 Stage 1 assembly checkpoint

Owner confirms J3, C1, Q1, D1, J4 and J6 installed and post-installation checks passed. J1/J2 previously installed. J3 and J4 use two-pin JST connectors (exact series/current rating not verified). C1 is a provisional 1000 µF 35 V substitution for 470 µF 10 V, + (28,12), − (29,13) because (29,12) was blocked by solder; three checks passed. Q1 IRLZ34N: five checks passed including approximately 220 Ω and 10 kΩ. D1 1N5822: cathode (28,20), anode (29,24), larger leads prompted solder-side mounting guidance; mechanical clearance unverified. Corrected in-circuit diode readings 0.200 V forward, 1.000 V reverse; earlier readings used wrong rail and are superseded. J4 five checks and J6 six checks passed. No new J1 test or comprehensive isolation audit. All results owner-reported, unpowered. C-WTR-R01 remains reference circuit; capacitor substitution is not a released BOM change. No firmware or shared interface changes. Stage 2 connectors deferred, existing wiring unaudited.

Next gate: verify cable polarity and ratings, inspect solder-side clearance, repeat rail isolation and active GPIO isolation (including possible legacy Stage 2 shorts), verify J1 and J2 isolation. Initial regulated current-limited 5 V only with carrier removed and peripherals disconnected. No simultaneous USB/external supply until backfeed isolation verified. Then individual subsystem tests; no powered qualification yet.

## 2026-12-21 — P01 unloaded power checkpoint

Owner reported 43/43 final pre-power checks passed: three rail isolation, 18 active GPIO-to-rail, 15 pairwise active GPIO isolation and seven visual/polarity checks. P01 used a 25 W USB-C charger and VBUS/GND breakout, measured 5.15 V before connection. Additional series current limiting omitted at owner request. Carrier removed and peripherals disconnected per test procedure. Owner reported J3 5.17 V, V5 rail 5.17 V, 3V3 rail 0 V, servo supply 5.17 V, MOSFET gate 0 V. P01 unloaded voltage test PASS; no current or loaded actuation measurement. Stage 2 connector installation deferred. Next P02: disconnect J3 and verify discharge, insert carrier in correct orientation, power through J3 only, check 5V/3V3 and gate state (firmware-dependent); no simultaneous USB and J3 until backfeed isolation verified. Existing firmware identity and subsystem qualification remain pending. No circuit or firmware changes.

## 2026-12-21 — P02/P03 and next firmware gate

Owner-reported P02 (carrier installed, no peripherals): J3 5.15 V, 3V3 3.309 V, J1 HX711 supply 3.327 V, J2 servo supply 5.13 V, Q1 gate-source 0 V (corrected DC voltage reading; initial resistance entry not a valid powered test). P02 PASS for unloaded voltage checks, not proof of boot-time waveform or loaded performance. P03 owner reports weight sensor works via J1; functional pass only, no calibration/accuracy data, firmware build or carrier identity captured. Another ESP32 under investigation measured 1.91/1.92 ohm 3V3–GND in opposite polarities unpowered, probe baseline 0 ohm; USB enumeration intermittently succeeded. Quarantine suspect board, no further power; identity relative to earlier failed-flash or P02 board unconfirmed. Screen replacement carriers unpowered before insertion. J6 proposed cable colors red 3V3, black GND, green SDA GPIO1, yellow SCL GPIO47; actual locking-tab orientation not confirmed. P04/P05/P06 pending. Owner requests combining WT1 and VC2 firmware to avoid reflashing; proposed VC3 integration plan in [firmware handoff](../../../../handoff/Firmware.md). No circuit, pin assignment or production release changes. Stage 2 deferred; no simultaneous J3 and USB until isolation verified.

## 2026-12-21 — reconstructed drawing for owner audit (Claude)

Base `d5b0e6e6`. [Front](PB-PPD-R02_front.svg) and [mirrored back](PB-PPD-R02_back.svg) drawn by [generate_layout.py](generate_layout.py) from layout.json and the R01 model (`../../PB-PPD-R01.py`), labelled with the board's printed column,row numbers. Owner correction 2026-12-21: the board has rows 1–24 (no row 25); with the +1 row offset the R01 drawing's row 0 is physical row 1 and its row 24 is off the board. Generator applies the R02 changes: J3 at (12,2–3) with links (13,2)→GND bus and (13,3)→5 V bus; J6 3V3/GND links swapped to rows 4/5; ground hub bridges in column 29 rows 9–12 instead of R01 column 30; C1 − at (29,13); D1 K at (28,20). Generator runs the R01 net check (no split nets, no shorts, no hole used twice) and confirms the model agrees with all 44 recorded continuity pairs plus the C1 +/− checks. Every other Stage 1 link and bridge is drawn at its R01 guide position. Drawing reconstructed from records, not from the physical board; not a build drawing until the owner audit below is complete.

Marked as unrecorded in the drawing (dotted, `?`): J3 bus landing rows (drawn at (21,2) and (28,3)); W27 hub-to-GND-strip landing (R01 position (15,24) would be physical (21,25), off the board; drawn at (21,23)); J6 3V3 and GND link start points and routes (drawn from (14,7) and (27,3), the R01 starts); how C1 − at (29,13) joins the hub (drawn as an inferred bridge to (29,12)). Also recorded as legacy, still present: R01 bridge B4 (29,8)–(28,8) from the old J3 position (harmless: pads unpopulated). Stage 2 wiring and R3/R4/R5/Q2 drawn faded at R01 positions; population and routes not audited.

Owner audit list:

1. J3 GND at (12,2), +5 V at (12,3); pads (30,8–9) empty.
2. Landing rows of the (13,2) link on bus 21, the (13,3) link on bus 28, and W27 (from (29,11) in the hub) on bus 21.
3. J6 links: where the 3V3 and GND wires start and which column-29 rows they reach (expected 3V3 row 4, GND row 5). Which wire came loose before the P04 encoder test, and where it was reattached.
4. Ground hub run (29,9–12); how C1 − (29,13) meets it.
5. Whether B4 (29,8)–(28,8) and B8 (29,20)–(28,20) are still present.
6. Q1 standing or folded flat; D1 on component or solder side.
7. W1–W27 Stage 1 links and B1–B22 bridges against the back view's lists.
8. Stage 2: which of R3, R4, R5, Q2 are fitted, and whether the Stage 2 links match R01.

Report differences as corrections to layout.json; regenerate with `python3 generate_layout.py`. No hardware change, test or power in this checkpoint.

## 2026-12-21 — planned J9 buzzer move to (30,1–2) (Claude, owner decision)

Owner: Q1 at (30,15–17) leaves no room for the J9 housing at the R01 position (30,19–20); place J9 at (30,1–2) instead. Recorded in layout.json `stage2.planned_changes` and drawn green (NEW) in both views. J9 keeps the C-WTR-R01 order: (30,1) pin 1 BZ− (switched Q2 collector, BUZC), (30,2) pin 2 BZ+ (V5); no connector-contract change. New link W28 (30,19)→(29,1) extends the existing W18 end through the free paired hole; if W18 is not installed, run Q2 collector (23,21) straight to (29,1). New bridge B27 (29,2)–(28,2) ties BZ+ to the 5 V strip. Pads (29–30,1–2) are unused in the records. The R01 net check passes with the change; the as-built continuity comparison excludes it. J9 sits about 13 mm right of the antenna keep-out.

Fit: if J9 and J6 are both JST-XH, the 2-pin housing (7.4 mm) spans roughly rows 0–3 and the 4-pin J6 housing (12.4 mm) starts just below row 3, about 0.3 mm apart, and J9 may overhang the top edge slightly. Dry-fit both housings before soldering. Owner decision: no revision increment. R02 is provisional and unreleased, the change is an unbuilt Stage 2 placement, and the circuit and pin order are unchanged (Design_Versioning: never reuse a *released* revision). If R02 is frozen or released before J9 is fitted, the move needs R03. Stage 2 connectors remain deferred; W28 runs over the J6/hub/Q1 joints on the solder side, so use insulated wire. Not built, not tested.

