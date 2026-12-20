# Controller electronics — development log

## E001 — 2026-12-06 — conversation migration (ChatGPT)

Base `2942a10c494135edd75eeba1436258614bb4cbec` (H024). Documentation-only checkpoint; no part, electrical hardware, firmware or CAD revision increment. Existing repository handoffs and actual source take precedence over historical summaries.

| Period | Decision / observation | Evidence status |
| --- | --- | --- |
| Before 2026-11-30 | 12 V manual pump switch, parallel active buzzer and red LED, 22/28 AWG leads discussed; RGB LED test; flow and load-cell alternatives considered | Recovered historical context; not final schematic |
| 2026-11-30 | User corrected earlier two-pump proposal: exactly one pump per unit | Confirmed requirement |
| 2026-11-30 | User corrected fixed-three-outlet assumption: count variable, single direct outlet may have no selector; each ESP32 advertises its location and is controllable | Confirmed requirement |
| 2026-11-30 | Universal controller, common configurable firmware, autonomous schedules, common API proposed | Assistant proposals only; preserve existing discovery/RPC |
| 2026-12-01 | User considered passive buzzer and asked about sound/ringtones/music; assistant compared PWM piezo, I2S MAX98357A and UART DFPlayer, preferring I2S plus miniature speaker | Exploration; no selection or test |
| 2026-12-06 | Reconciled with hiBCTR S3 N16R8, H021 geometry and H024 diagnostic candidate GPIO1/47 | Repository inspection; no hardware or build test |

Discrepancies: earlier three-outlet/25 kg 180° servo/52×66 packaging assumptions are not current mechanical authority; separate-pump proposal superseded; historical active buzzer is distinct from newly considered passive buzzer; I2S option is not a confirmed BOM item. Production Kconfig and peer discovery parse only 1–4 outlets although H021 CAD has five; no production selector commands or real pump actuation. Do not alter firmware or dimensions to reconcile documentation. See [current specifications](Current_Specifications.md) and [active electronics handoff](../../handoff/Electronics.md) for next gates. No schematic, netlist, PCB, new source code or test log to migrate from this chat. Other subsystem source remains in its existing owner directory.

## E002 — 2026-12-06 — dual-breadboard layout concept (ChatGPT)

Reviewed base `4b41c37fdc11baf330695da10c92c31553be7d11`; documentation and visual CAD only. [Watering_Breadboard_E002.scad](Watering_Breadboard_E002.scad) represents two generic 30-row terminal blocks, outer rails and one retained central dual power-rail strip, 2.54 mm pitch, 15.24 mm provisional facing-hole separation and the measured 25.40 mm header-row spacing (2×22). Estimated PCB 28×60 mm, not a measured envelope. Assumes two exposed holes per pin on the outer side with defaults. Geometry is a diagram, not a fabrication model; rails/contact marks are illustrative, not conductive geometry. Default physical mapping intentionally blank; set each [side, zero-based row from antenna] only after verifying carrier and breakout. Logical diagram shows USB-powered H024 encoder connections, candidate IO1/47, with pull-up/DIR checks and actuators disconnected. Other subsystem connections are placeholders only. Local OpenSCAD CSG evaluation and top-view preview passed; a synthetic four-pin map evaluated as a software check, not a pinout or hardware result. Initial headless preview failed without X server; rerun with Xvfb succeeded. No wiring, assembly fit, netlist/ERC, flash or physical test. Next: actual breadboard dimensions/rail continuity, top-view photo or exact labeled carrier pinout and AS5600 connector order. Keep pump and servo current outside breadboard. No production interface changed.

### E002 supplement — actual carrier photographs (2026-12-06, ChatGPT)

Base `4c2d038d48c9c6482a5441013c1e1ae92f2d360a`. Owner supplied caliper and top-view carrier photographs. Overall length reads approximately 63.79 mm, superseding the listing's nominal 62.74 mm for this board; PCB width/length 28/57 mm remain listing values. The physical silkscreen matches the listing's second pinout, not its colored DevkitM-1 diagram. Record reconstructed 44-pin map and candidate H024 endpoints in Current_Specifications.md; prior hiBCTR vs AYWHP listing identity unresolved. No source change or electrical validation; actual breadboards and AS5600 breakout order still required before next wiring layout revision. Do not infer antenna/USB offsets or change mechanical D015 from overall length alone.

## E003 — 2026-12-06 — selectable breadboard sizes (ChatGPT)

Base `d55cab103a65ab1af1bc05ffb5f6941af0e7ca59`. User confirmed ownership of one 400-point pair and one 830-point pair. New [visual CAD source](Watering_Breadboard_E003.scad) retains E002 as history, uses 830 default, 400 selectable; displays reconstructed 44-pin carrier and candidate H024 wiring to logical terminals. Corrects top-view orientation so antenna is up without swapping left/right. Generic rail hole grouping and seam, component envelopes and cable routes are illustrative. Local OpenSCAD CSG evaluation passed for both sizes; top-view 830 layout preview rendered and inspected. No physical fit, electrical test, netlist/ERC or firmware change. Verify actual board seam/rail continuity, actual accessible terminal holes, antenna clearance, breakout labels/order and pull-ups/DIR before energizing; keep high-current circuits off breadboards.

### E003 supplement — mobile review (2026-12-06, ChatGPT)

Owner reports E003 opens/renders successfully in TapSCAD and looks good. User-reported mobile visual compatibility only; app version, view and breadboard-size settings not specified. No physical fit, electrical validation or wiring approval inferred. Continue using self-contained colored OpenSCAD models for mobile design review.

### 2026-12-07 — proposed single-sided H024 encoder bench (ChatGPT)

Owner reports servo disconnected and encoder gear can be turned manually; dual breadboard not yet assembled. Propose using left header only: 3V3 L1, GND L22, GPIO5 L5 SDA, GPIO6 L6 SCL (one-based from antenna, photographed carrier). H024 Kconfig permits configurable SDA/SCL and diagnostic.c allowed_pin accepts 5/6. This is a temporary dedicated lab override, not a production pin allocation or new firmware revision. Verify actual carrier routing, breakout 3.3 V compatibility, existing pull-ups/DIR, and support board overhang; use 3.3 V pull-ups (4.7 kΩ each if absent, subject to bus verification). USB only, pump and servo power disconnected. Use dedicated spare S3 or approved recovery plan before flashing H024; UART console 115200, record raw, MD/ML/MH, AGC, magnitude, wrap and both rotation directions. No physical readings, wiring completion or flash confirmed. Retain H024 defaults IO1/47.

## H024 bench preflight - 2026-12-07 (Codex, base 68fafb5d)

Owner reports the dual breadboards are assembled, both header rows accessible, the AS5600 installed in Design D, the uncoupled encoder gear manually movable, and the E003 wiring view checked in TapSCAD. This supersedes the single-sided GPIO5/6 proposal for this test. Use GPIO1/47; keep pump and servo disconnected. This confirms access and intended routing, not electrical continuity or sensor operation.

Next gate: document actual breakout supply compatibility, isolated pull-ups, DIR strap, pin continuity, USB-powered sensor voltage and idle bus levels. Confirm the diagnostic target and recovery plan, then obtain specific flash approval. Capture tagged CSV in labeled phases: hold still for 10 s, rotate slowly through zero in each direction, then return to a fixed witness mark at least three times from each side. Compare stationary peak-to-peak (continuous counts), signed travel and wrap continuity, field flags/AGC/magnitude, error count, and circular return-to-mark spread. Do not combine tracking segments or interpret encoder angle as valve angle.

**Electrical preflight (2026-12-07, owner measurements; Codex, base 469c8e0d):** SDA-to-VCC and SCL-to-VCC each 9.9 kOhm unpowered; DIR strapped to GND. At the USB-powered breakout: VCC 3.33 V, SDA about 3.23 V, SCL about 3.28 V relative to GND. Consistent with idle-high bus; not a rise-time measurement or device ACK. Mac passively enumerates the native USB Serial/JTAG port. Target marking and explicit flash approval pending; no serial capture or actuation.

### 2026-12-09 — owner-reported reduced-voltage pump test (ChatGPT)

Base `ad723045baac1336d20c2107e267815b9eb6fe1a`. Owner reports 12 V 385 diaphragm pump works at approximately 5.25 V with decent flow at ~9 ft lift. Record qualitative success and single nominal 5 V power architecture as a proposal; see [specifications](Current_Specifications.md#2026-12-09--reduced-voltage-pump-trial-owner-report) for qualification gates. No quantitative flow/current, loaded voltage, endurance or complete selector system test supplied. No design or shared interface change.

### 2026-12-09 — mutually exclusive motor operation (ChatGPT)

Base `be4b273b0dad7f831305e9d8aac2ae0ab3b40e73`. Owner confirmed pump and servo will never run simultaneously. Record interlock requirement and revised conditional supply budget in [specifications](Current_Specifications.md#2026-12-09--mutually-exclusive-actuator-operation); holding current and ability to remove servo power safely remain unverified. USB-C 5 V/3 A candidate, not selected; no current measurements or implementation.

### 2026-12-09 — quantitative reduced-voltage pump baseline (ChatGPT)

Base `6088b9dfad4511c515c5b2fc8068ed89c04e0996`. Owner reports 750 g of water delivered in 60 s at 5.25 V, with no elevation. Approximately 750 mL/min (0.75 L/min, 45 L/h), assuming water density near 1 g/mL. The 12 V rated pump is operated at 43.75% of nominal voltage. Development supply previously identified by owner as 5.25 V / 3.5 A; this is its rated capacity, not measured pump current. Tubing, sensor/selector inclusion, priming state, terminal voltage under load, current and repeatability not specified. No quantified elevated-head performance yet; earlier ~9 ft lift report remains qualitative. Next: repeat at actual head, then with flow sensor and selector as applicable; measure startup/running current and terminal voltage, qualify 5.0 V operation for candidate USB-C supply. No production rating or interface changes. User-reported physical test; no independent measurement or firmware test.

## 2026-12-12 — HX711 bench wiring checkpoint (ChatGPT)

Base `4dad6e4ce62535d2282131c2ae6804304d484233`. Owner reports four salvaged three-wire sensors wired to HW-031 HX711 and completion of proposed ESP32-S3 bench connections: red VCC=3V3, black GND, green DT=GPIO5 (input), white SCK=GPIO6 (output, idle low). GPIO5/6 are bench assignments, not finalized production pin allocation. Preserve encoder GPIO1/47 and servo GPIO4. Sensor resistance report: red-white and red-black 0.5, black-white 1 (interpreted as kΩ, meter units not explicitly confirmed), consistent with red center tap. Owner reports black junctions 1–2 and 3–4; white junctions 1–3 and 2–4. Recommended corrected red map: 1=A−, 2=E−, 3=E+, 4=A+; verify actual final termination before power. With HX711 soldered to bridge, owner reports 1–4 and 2–3 at 1 kΩ, other four pairs 0.75 (reported as ohm, interpreted as kΩ; confirm range). These in-circuit readings are consistent with intended ring, not isolated bridge certification or proof of load response. No powered excitation, ADC, calibration or loaded mechanical results yet. Next: USB-only bench with pump/servo disconnected; verify 3.3 V module supply, excitation, raw signed ADC readings and same-direction response of all four individual sensors; tare, known small weights, corner response, noise and repeatability. Respect existing mechanical load qualification gate and donor scale gross 10 kg rating; no filled-jug use before qualification. Proposed separate diagnostic with Web Serial, raw ADC, tare/calibration and graph; no firmware implementation or flash yet.

## 2026-12-12 — WT1 HX711 diagnostic implementation (Claude)

Base `3ebbd722`. Implemented [labs/watering/weight-test](../../../../labs/watering/weight-test/README.md): portable hx711 component (driver plus acquisition monitor), ESP32-S3 WT1 firmware, Web Serial dashboard with guided Stages A–E, and calibration persisted in the browser. Clean ESP-IDF 5.2.2 S3 build with 0 warnings (0x2e040 bytes); host C, Node model and headless-Chrome smoke tests passed ([validation](../../../../labs/watering/weight-test/VALIDATION.md)). No flash, serial session, power-up or measurement. Next: operator confirms terminals and approves flashing, then a passive check and Stage A with measured VCC and excitation.

## 2026-12-16 — independent electronics design versioning (ChatGPT)

Base `850812ab189af7ca03a2932df5ff1e12ca014a91`. Owner approved independent C (circuit), B (bare board), L (layout) and optional A (assembly release) identifiers. [Policy](Design_Versioning.md) and [registry](Design_Registry.json). C001 R01 = E007/E006 v7 electrical proposal; B001 R01 = E005 paired-pad board; L001 R01 = E006 layout; B002 R01 = new 100 × 150 mm five-hole stock board (photo-derived, unverified); L002 R01 reserved for C001 on B002, target 70 × 50 mm. Existing E files and paths preserved. Logical netlist extracted from E006 PARTS and E007 U1 definitions (17 U1 terminals, 17 other parts; checked all extracted counts and no singleton nets, not a full independent electrical validation). No changed circuit values, GPIO, CAD, firmware or physical tests. No L002 routing or board cut model yet. Existing source checkers not rerun; no build approval.

## 2026-12-16 — B002 / L002 provisional layout (ChatGPT)

Base `d4569861d81399d599b6e15f94c05b00c3a4e55c`. B002 R01 photo-derived model (35 core columns × 55 rows; 2.54 mm pitch assumed) and L002 R01 provisional placement/routing on unchanged C001 R01 created. Proposed grid-centered cut 48.26 × 68.58 mm (inside 50 × 70 target; owner acceptance pending), core columns 3–21/rows 2–28. Header columns 5/15, 25.4 mm apart, three buses. Ten unused socket contacts must be physically absent; see layout. Generator logic run: 19 logical nets, 64 terminals, 36 ordinary and 9 heavy links, zero modeled shorts/split nets, unique holes. [Layout and caveats](layouts/PB-FHG-R01/README.md). Actual stock topology, board cut/edge copper cleanup, component envelopes, enclosure/connector/termination fit and loaded electrical qualification pending. Not a build drawing; no cutting, build, physical test or firmware/interface change.


## 2026-12-18 — Stage 1 HX711 wiring overlay (ChatGPT)

Base `45b7768c6921eb38845aada27bb78342cdec252f`. [Drawing](layouts/PB-PPD-R01/Stage1_HX711.svg).

Owner requested HX711 wiring on nominal 50 × 70 mm Stage 1 paired-pad protoboard (L001 R01/B001 R01; E006 cut 48.3 × 70 mm). J1 pins at full-stock column 6 rows 4–7: GND, 3V3, DT GPIO5, SCK GPIO6. Add three insulated jumpers (15,4)→(7,4), (9,6)→(7,6), (9,7)→(7,7), and solder bridge (8,5)↔(7,5). Existing 3V3 feed bridge (9,2)↔(8,2) and GND bus ties (10,23)↔(11,23), (12,23)↔(13,23), (14,23)↔(15,23) must already be installed. Coordinates are component-side full-stock column,row even on mirrored view. Lock notch outward, verify actual pin order and copper continuity. Original E006 net check plus four-net connectivity and separation check passed. No physical test, power-on or firmware change. No C/B/L revision increment: existing E006 connectivity and placement unchanged; B002/L002 and PCB options unaffected.

## 2026-12-18 — Stage 1 connector guides (Codex)

Base `b65726b2ffe027c511d69f460fef60c644b42a6f`.

Added a [verification guide generator](layouts/PB-PPD-R01/generate_stage1_guides.py) for J1, J2, J3, J4 and J6. The C001 pin nets and 27 L001 endpoint paths passed digital checks. Removing any single one of the 34 links caused at least one path check to fail. Reviewed portrait exports at 390 px width and with a second renderer. Individual pages matched their sections apart from navigation footers. Checked 64 printable fields, a checkbox save and reload, and 29 internal links in the combined PDF. No physical checks, power tests or firmware changes.

## 2026-12-20 — electronics filename migration (ChatGPT)

Base `6144e57f7554e54bd5af2affc6879a1586708c64`. Owner approved preferred identifier filenames and directories. Legacy C/B/L keys and exact revisions retained; no circuit, board copper, layout coordinates, firmware, manufacturing release or physical test changes. Re-ran old and renamed HX711 SVG and Stage 1 guide generators: 27 endpoint checks, all 34-link omission tests pass, 15 insulated jumpers and 19 solder bridges. Old/new HX711 SVG bytes and text, rendered pixels, page counts and link counts of all six PDFs match. Outputs were scratch only; drawing coordinates still require +6 columns and +1 row on the owner's board. See the [main migration register](https://github.com/galeorhinus/projects/blob/main/homeyantric/devices/watering/controller/electronics/Naming_Migration.md) and current main electronics handoff for the active physical build. This review branch has not been merged into main.
