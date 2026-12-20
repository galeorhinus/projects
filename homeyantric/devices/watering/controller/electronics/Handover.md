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

## 2026-12-18 — B003 R01 / L003 R01 compact custom PCB review (ChatGPT)

Base `45b7768c6921eb38845aada27bb78342cdec252f`. Owner agreed full 2×22 female sockets and compact custom board, with three possible assembly levels (bare, connector/header only, full). New [B003 R01](boards/B-CMP-R01/README.md), [L003 R01](layouts/FA-MIX-R01/README.md), [C001 R02](circuits/C-WTR-R02/README.md): 45.0 × 58.5 mm two-layer PCB, 25.4 mm header spacing, 17 used/27 isolated contacts, eight peripheral connectors, two diagonal M2.5 holes (2.7 mm NPTH). All 19 logical nets and GPIO/pin numbers unchanged; connector physical pin-1-at-top convention changes for outward-facing right JSTs, verify keying before cable assembly. R02 candidate parts AO4404B, S8050 B/E/C, SS34B-HF, 470 µF 10 V polymer and 0805 resistors. Actual editable KiCad PCB, placement preview, proposed BOM and generator saved. PCB DRC 0 violations/0 unconnected, 69 connected physical pad assignments compared with circuit map, not a schematic ERC/parity or hardware test. No final native schematic, Gerbers, approved fabrication/BOM/CPL or production release. Critical next gates: physical ESP32/socket/JST fit and antenna clearance, mounting and wire access, measured loaded/startup actuator currents, transient/thermal/fusing/backfeed design and full DFM/ERC. No production firmware, shared interface or mechanical CAD changes. Keep B001/B002 and C001 R01 unchanged; work on review branch.

## 2026-12-18 — independent 5V and variable-voltage design options (ChatGPT)

Base `17c83f5922482c28b119ffa5b38390e69b491d32`. Owner selected TPS552892 for the new Variable Voltage Design, while retaining the existing 5V Design; these are independent options, not an incremental upgrade. [Design options](Design_Options.md) links current C001 R02/B003 R01/L003 R01 (5V-only, existing routed review) and new C002 R01/B004 R01/L004 R01 (architecture selected; board and layout reserved only). Variable option nominal 5 V or 12 V input, direct protected VIN to appropriately rated pump, regulated 5 V for servo/logic/load(s), no bypass jumper; retain GPIO/external connector pin numbers except power voltage semantics J3/J4. Target 5 A output subject to converter and actual load qualification, exact passives, power protection, thermal/EMI and physical fit. No schematic/netlist, PCB layout or testing for C002/B004/L004 yet; no released shared interface, firmware or mechanical changes. Preserve both design families and independently revise them when changed.

## 2026-12-20 — electronics filename migration (ChatGPT)

Base `91f82f9318fac50bada377e7b77b16b229b87d8d`. Owner approved preferred identifier filenames and directories. Legacy C/B/L keys and exact revisions retained; no circuit, board copper, layout coordinates, firmware, manufacturing release or physical test changes. Renamed shared compact FA-MIX-R01 files consistently with the PCB review branch; identical PCB blob and generator inputs/rename as the tested compact review. Variable-voltage C002/B004/L004 R01 reservation remains in its original paths and unnamed. No variable-voltage schematic or routing work. See the [main migration register](https://github.com/galeorhinus/projects/blob/main/homeyantric/devices/watering/controller/electronics/Naming_Migration.md) and current main electronics handoff for the active physical build. This review branch has not been merged into main.
