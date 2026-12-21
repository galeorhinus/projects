# Electronics subsystem entry point

2026-12-06 | E001 | ChatGPT | base `2942a10c494135edd75eeba1436258614bb4cbec`. The existing canonical [Electronics.md](../../handoff/Electronics.md) remains the active handoff used by the master handoff; this file is its local entry point, not a competing record.

Read in order: [active electronics handoff](../../handoff/Electronics.md), [current electrical requirements and decisions](Current_Specifications.md), [development history](Development_Log.md), [shared interfaces](../../docs/Interface_Specifications.md), then the actual source and diagnostic instructions linked from the handoff. Next gate remains carrier/breakout wiring verification and operator-authorized H024 sensor-only test. No hardware schematic or firmware source from this conversation is missing from this folder; none was created here. Maintain electronics records in GitHub, not duplicate ChatGPT project files.

E002: [breadboard layout and logical wiring study](Watering_Breadboard_E002.scad) added. See the latest development log for validation limits and required photos/dimensions; do not wire from the unmapped physical view.

E002 photo supplement: see [carrier pin map and dimensions](Current_Specifications.md#e002-photo-evidence-supplement--2026-12-06). Actual carrier photos resolve the listing pinout discrepancy; breadboard geometry and electrical verification remain pending. E003 layout not yet released.

E003: [selectable 400/830 breadboard visual model](Watering_Breadboard_E003.scad) is the current breadboard study. See latest log and specifications for limits; E002 preserved. Candidate encoder lines are logical, not approved wiring. Next gate remains physical breadboard and breakout checks.

2026-12-09: [reduced-voltage pump trial](Current_Specifications.md#2026-12-09--reduced-voltage-pump-trial-owner-report) owner report supports investigation of single nominal 5 V rail. Existing nominal 12 V rating retained; qualify before changing design.

2026-12-09: [mutual exclusion requirement](Current_Specifications.md#2026-12-09--mutually-exclusive-actuator-operation) confirmed by owner; use non-overlapping motor operation in future power sizing and control logic. Verify servo holding and actual peak current before selecting supply.

2026-12-09: [quantitative pump baseline](Current_Specifications.md#2026-12-09--quantitative-reduced-voltage-pump-baseline): owner reports 750 g in 60 s at 5.25 V, no elevation; approximately 0.75 L/min. Current and actual-head flow remain pending.

2026-12-12 — HX711 bench wiring checkpoint: owner reports HX711 connected (3V3/GND/IO5 DT/IO6 SCK). See [bench specification](Current_Specifications.md#2026-12-12--hx711-bench-wiring-checkpoint); verify terminal wiring and perform sensor-only diagnostic next. No powered test or production GPIO change.

2026-12-12 — WT1 HX711 diagnostic implemented and compiled, not flashed ([lab](../../../../labs/watering/weight-test/README.md), [validation](../../../../labs/watering/weight-test/VALIDATION.md)). Uses the bench GPIO5/6 wiring unchanged. Next: confirm terminals and meter units, approve flashing (replaces VC1 on that board), measure VCC and excitation, then Stage A.

2026-12-12 — ESP32-S3 MAC 20:6E:F1:85:5E:AC: SPI flash unresponsive (invalid ID with USB only, rail 3.309 V, flash supply efuse-forced to 3.3 V). Not caused by the HX711 wiring. Board set aside; use another S3 for WT1. [Record](../../../../labs/watering/weight-test/VALIDATION.md).

2026-12-16 — independent electronics design versioning: see [registry](Design_Registry.json) and [policy](Design_Versioning.md). C001 R01 unchanged, B002 R01 photo-derived, L002 R01 reserved. Next verify actual board topology and design the new layout before cutting. Existing E005–E007 retained; not a production release.

## 2026-12-16 — B002 / L002 provisional layout (ChatGPT)

Base `d4569861d81399d599b6e15f94c05b00c3a4e55c`. B002 R01 photo-derived model (35 core columns × 55 rows; 2.54 mm pitch assumed) and L002 R01 provisional placement/routing on unchanged C001 R01 created. Proposed grid-centered cut 48.26 × 68.58 mm (inside 50 × 70 target; owner acceptance pending), core columns 3–21/rows 2–28. Header columns 5/15, 25.4 mm apart, three buses. Ten unused socket contacts must be physically absent; see layout. Generator logic run: 19 logical nets, 64 terminals, 36 ordinary and 9 heavy links, zero modeled shorts/split nets, unique holes. [Layout and caveats](layouts/PB-FHG-R01/README.md). Actual stock topology, board cut/edge copper cleanup, component envelopes, enclosure/connector/termination fit and loaded electrical qualification pending. Not a build drawing; no cutting, build, physical test or firmware/interface change.

## 2026-12-18 — Stage 1 HX711 wiring overlay (ChatGPT)

Base `45b7768c6921eb38845aada27bb78342cdec252f`. [Drawing](layouts/PB-PPD-R01/Stage1_HX711.svg).

Owner requested HX711 wiring on nominal 50 × 70 mm Stage 1 paired-pad protoboard (L001 R01/B001 R01; E006 cut 48.3 × 70 mm). J1 pins at full-stock column 6 rows 4–7: GND, 3V3, DT GPIO5, SCK GPIO6. Add three insulated jumpers (15,4)→(7,4), (9,6)→(7,6), (9,7)→(7,7), and solder bridge (8,5)↔(7,5). Existing 3V3 feed bridge (9,2)↔(8,2) and GND bus ties (10,23)↔(11,23), (12,23)↔(13,23), (14,23)↔(15,23) must already be installed. Coordinates are component-side full-stock column,row even on mirrored view. Lock notch outward, verify actual pin order and copper continuity. Original E006 net check plus four-net connectivity and separation check passed. No physical test, power-on or firmware change. No C/B/L revision increment: existing E006 connectivity and placement unchanged; B002/L002 and PCB options unaffected.

## 2026-12-18 — Stage 1 connector guides (Codex)

Base `b65726b2ffe027c511d69f460fef60c644b42a6f`.

Use the [Stage 1 guide generator](layouts/PB-PPD-R01/generate_stage1_guides.py) for the owner-selected J1, J2, J3, J4 and J6 verification set. The 15 insulated jumpers and 19 solder bridges passed the digital path checks. Next, disconnect power, remove the carrier and peripherals, discharge C1 and verify the copper and shared J3 paths before the other checks. Probe J6 pin 1 to (20, 2) with the carrier out. Check component fit and current paths before energizing.

## 2026-12-20 — electronics filename migration (ChatGPT)

Base `6144e57f7554e54bd5af2affc6879a1586708c64`. Owner approved preferred identifier filenames and directories. Legacy C/B/L keys and exact revisions retained; no circuit, board copper, layout coordinates, firmware, manufacturing release or physical test changes. Re-ran old and renamed HX711 SVG and Stage 1 guide generators: 27 endpoint checks, all 34-link omission tests pass, 15 insulated jumpers and 19 solder bridges. Old/new HX711 SVG bytes and text, rendered pixels, page counts and link counts of all six PDFs match. Outputs were scratch only; drawing coordinates still require +6 columns and +1 row on the owner's board. See the [main migration register](https://github.com/galeorhinus/projects/blob/main/homeyantric/devices/watering/controller/electronics/Naming_Migration.md) and current main electronics handoff for the active physical build. This review branch has not been merged into main.

## 2026-12-19 — physical L001 assembly checkpoint

Owner reports Stage 1 and Stage 2 wiring completed, only J1 HX711 connector installed. Remaining Stage 1 connector installation and subsystem checks are next; Stage 2 connectors deferred. Physical columns are drawing columns +6. No full continuity or powered validation confirmed. See [canonical electronics handoff](../../handoff/Electronics.md) for exact pin order, guide branch, safety gates, pump measurements and separate PCB work. Documentation only; base `b6cc58440096b4118f4d1082c692aed6cc524654`.

## 2026-12-20 — preferred electronics implementation naming (ChatGPT)

Base `35439ec79784d00894a0155f88cafc89c3825b72`. Owner approved PB (stock protoboard), HA (factory-fabricated PCB for hand assembly), FA (factory-assembled PCB), with descriptive three-letter technology codes and numeric Rnn revisions. [Naming policy](Design_Versioning.md) and [registry](Design_Registry.json) preserve old C/B/L IDs and paths. Active physical build is **PB-PPD-R01** (C-WTR-R01 / B-PPD-R01; C001 R01 / B001 R01 / L001 R01). PB-FHG-R01 is the separate L002 provisional layout. HA-THT-R01 is the HAND R01 through-hole digital review (L005); FA-MIX-R01 is the complete factory PCBA option on the mixed-technology compact PCB review (L003). C002/B004/L004 variable-voltage reservation has no preferred implementation code yet. No review branch merged, no hardware or design revision changed, no new tests.

Resume PB-PPD-R01 physical assembly using the [canonical electronics handoff](../../handoff/Electronics.md#2026-12-19--confirmed-physical-coordinate-offset-chatgpt) (confirmed column +6 / row +1 translation). J1 installed; J2 next, then remaining Stage 1 connectors and individual subsystem tests per existing safety gates; Stage 2 connectors deferred.

## 2026-12-20 — electronics filename and path migration (ChatGPT)

Base `4977f3b641bbb52575b91683f98f49b5348df699`. Owner approved renaming active files and revision folders to preferred PB/HA/FA, circuit and bare-board IDs. See [migration register](Naming_Migration.md) and [design registry](Design_Registry.json). Existing C/B/L keys, R01/R02 revisions, schematic/net topology, placement, copper, firmware and shared interfaces are unchanged. PCB review branches migrated independently, not merged or released. Original files are recoverable at the recorded pre-migration commits.

Digital checks: original and renamed paired-pad generators produced identical SVG and HTML; five-hole Node generator produced identical stock/front/back drawings, wire schedule and validation (19 nets, 64 terminals, zero modeled shorts/splits). Stage 1 generators passed 27 endpoint paths and all link-omission tests; all six old/new guide PDFs had identical text, rendered pixels, page and link counts. HA-THT KiCad ERC/DRC/parity and 64-terminal comparison passed; FA-MIX KiCad DRC matched the original (zero violations/unconnected with standard library table). Schematic generator executable AST unchanged and compiles; schemdraw is not installed here, so schematic rendering was not repeated. No physical test or design revision increment. 

Resume PB-PPD-R01, J2 servo next. Owner's physical drawing offset is +6 columns and +1 row; Stage 2 connectors remain deferred. Use the [renamed Stage 1 guide generator](https://github.com/galeorhinus/projects/blob/284e5a927483d3edc5bf008ebcca999a1d4fd51f/homeyantric/devices/watering/controller/electronics/layouts/PB-PPD-R01/generate_stage1_guides.py) and the canonical handoff's confirmed-coordinate section.

## 2026-12-20 — PB-PPD-R01 J2 servo wiring checkpoint (ChatGPT)

Base `71bc98082b0fabd11b074c4c812cb1abe11d34ff`. Owner found a legacy physical jumper (13,4)–(15,6), corresponding to drawing (7,3)–(9,5); the authoritative PB-PPD-R01 layout instead requires (7,11)–(9,5). Guided relocation of the (13,4) end to (13,12), retaining (15,6). Owner answered yes when asked whether all three J2 continuity checks passed after the jumper correction: (12,10)–(21,10) GND, (12,11)–(28,13) 5V, and (12,12)–(16,6) IO4. Physical coordinates use confirmed drawing +6 columns/+1 row. No numeric meter readings, explicit pairwise isolation results, connector soldering confirmation, or powered servo test yet; do not infer those from the continuity report. This corrects physical assembly to match the existing design, not a schematic or layout revision.

Next: confirm J2 header soldered and repeat continuity and isolation checks; install J3 two-pin power terminal at (30,8) 5V and (30,9) GND after power-off checks to (16,23) 5V and (16,24) GND, respectively. Verify 5V, GND and 3V3 rail isolation, actual component population/polarity and rated heavy supply/return paths before applying external regulated current-limited 5V. USB and external 5V must not be connected simultaneously until backfeed isolation is independently verified. Test servo unloaded with pump disconnected, following the existing diagnostic source and flash-approval gate. Stage 2 connectors remain deferred.
