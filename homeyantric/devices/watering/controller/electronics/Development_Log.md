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

## 2026-12-19 — physical L001 assembly checkpoint

Owner reports Stage 1 and Stage 2 wiring completed, only J1 HX711 connector installed. Remaining Stage 1 connector installation and subsystem checks are next; Stage 2 connectors deferred. Physical columns are drawing columns +6. No full continuity or powered validation confirmed. See [canonical electronics handoff](../../handoff/Electronics.md) for exact pin order, guide branch, safety gates, pump measurements and separate PCB work. Documentation only; base `b6cc58440096b4118f4d1082c692aed6cc524654`.

## 2026-12-19 — L001 Stage 1 connector verification plan (ChatGPT)

Base `62d6c60387d2030bfbcd161408694f7d8d0a6a4a`. Verified E006 and C001 sources against the existing Stage 1 guide revision `6144e57f`; recorded translated connector pads, continuity endpoints, shared rail/power gates, J6 isolated ground nuance and existing lab firmware limitations in [canonical handoff](../../handoff/Electronics.md#2026-12-19--l001-stage-1-connector-verification-plan-chatgpt). Owner-reported wiring milestone unchanged. Start J2 unpowered, verify J3 before actuator power; Stage 2 connectors deferred. Prior WT1 bench calibration is not a physical L001 test. No circuit, layout, firmware or shared-interface changes; no new physical results.

## 2026-12-19 — confirmed physical coordinate offset (ChatGPT)

Base `8e015f62d1e03d05819ac5e802b29e41089baef7`. Owner reports J1 at column 12 rows 5–8 and confirms spot checks of ESP32 sockets (columns 16/26, rows 3–24), R1 (18,9–13) and R2 (20,13–17). Physical labels = E006 drawing columns +6, rows +1. This supersedes ALL earlier physical row coordinates in this handoff and verification plan (add one to those rows, not to original drawing columns again). Original E006 source unchanged. Owner reports ESP32 and two resistors installed, J1 installed; other component population not confirmed, wiring previously reported complete. Prior tests reportedly worked, scope unspecified; no new electrical continuity or powered qualification inferred.

| Connector | Physical pads in pin order | Unpowered endpoints in same order |
| --- | --- | --- |
| J1 | (12,5–8) | GND/3V3/IO5/IO6 |
| J2 | (12,10–12) | (21,10), (28,13), (16,6) |
| J3 | (30,8–9) | (16,23), (16,24) |
| J4 | (30,21–22) | (28,21), (30,16) |
| J6 | (30,4–7) | (26,3), (16,3), (26,6), (26,19) |

C1 +/− (28,12)/(29,12); Q1 G/D/S (30,15–17); D1 K/A (29,20)/(29,24). Next J2 continuity and isolation before soldering, all power disconnected and carrier removed. Existing power gates remain unchanged. Stage 2 connector installation deferred. Documentation only; no design revision.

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

## 2026-12-20 — PB-PPD-R02 as-built Stage 1 reconciliation (ChatGPT)

Base `7d39a8f85f260d41f149de1c211c00674a00dc6a`. Owner approved adapting the physical paired-pad protoboard to existing electrically correct wiring instead of forcing R01 routing. [R02 layout and measured endpoint record](layouts/PB-PPD-R02/README.md). L001 R02 on B001 R01; C-WTR-R01 is the unchanged logical circuit baseline, with explicit physical-to-logical connector mapping. J3 moves to (12,2) GND / (12,3) 5V; old (30,8–9) pads remain unpopulated. J6 top-to-bottom (30,4–7) = 3V3/GND/SDA/SCL, unlike R01 GND-first. Verify and label mating cable contacts; no R01 cable interchangeability assumed. C1 remains + (28,12), − (29,12) after owner confirmed ground bridge (29,9–12) and repeated GND continuity / GPIO4 isolation checks. J4 wiring passed all ten reported checks; J2 retains the previously corrected jumper; J1 retained, not newly tested. No additional jumper modifications reported during this audit. J1/J2 installed; J3/J4/J6/C1/Q1/D1 installation pending. Stage 2 existing wiring remains unaudited and connectors deferred. No power applied or new firmware flashed. Exact jumper landing rows, connector orientation/current rating, conductor gauge, resistance and comprehensive isolation checks remain pending. R02 is a provisional partial layout, not a released build drawing. The physical numbered connector contract must be reconciled under the circuit revision policy before release if not preserved by a documented adapter/cable mapping.

Next: verify J3 connector/cable rating and power path, install J3 with GND above 5V, verify polarity and resistance/isolation; check Stage 2 wiring for unintended shorts to active nets before power. Follow existing current-limited 5V, carrier-removed initial checks and USB backfeed gate. Install and test remaining Stage 1 subsystems individually; no simultaneous actuation. Do not use the R01 J3/J6 assembly instructions on this board.

## 2026-12-21 — PB-PPD-R02 Stage 1 assembly checkpoint

Owner confirms J3, C1, Q1, D1, J4 and J6 installed and post-installation checks passed. J1/J2 previously installed. J3 and J4 use two-pin JST connectors (exact series/current rating not verified). C1 is a provisional 1000 µF 35 V substitution for 470 µF 10 V, + (28,12), − (29,13) because (29,12) was blocked by solder; three checks passed. Q1 IRLZ34N: five checks passed including approximately 220 Ω and 10 kΩ. D1 1N5822: cathode (28,20), anode (29,24), larger leads prompted solder-side mounting guidance; mechanical clearance unverified. Corrected in-circuit diode readings 0.200 V forward, 1.000 V reverse; earlier readings used wrong rail and are superseded. J4 five checks and J6 six checks passed. No new J1 test or comprehensive isolation audit. All results owner-reported, unpowered. C-WTR-R01 remains reference circuit; capacitor substitution is not a released BOM change. No firmware or shared interface changes. Stage 2 connectors deferred, existing wiring unaudited.

Next gate: verify cable polarity and ratings, inspect solder-side clearance, repeat rail isolation and active GPIO isolation (including possible legacy Stage 2 shorts), verify J1 and J2 isolation. Initial regulated current-limited 5 V only with carrier removed and peripherals disconnected. No simultaneous USB/external supply until backfeed isolation verified. Then individual subsystem tests; no powered qualification yet.

## 2026-12-21 — P01 unloaded power checkpoint

Owner reported 43/43 final pre-power checks passed: three rail isolation, 18 active GPIO-to-rail, 15 pairwise active GPIO isolation and seven visual/polarity checks. P01 used a 25 W USB-C charger and VBUS/GND breakout, measured 5.15 V before connection. Additional series current limiting omitted at owner request. Carrier removed and peripherals disconnected per test procedure. Owner reported J3 5.17 V, V5 rail 5.17 V, 3V3 rail 0 V, servo supply 5.17 V, MOSFET gate 0 V. P01 unloaded voltage test PASS; no current or loaded actuation measurement. Stage 2 connector installation deferred. Next P02: disconnect J3 and verify discharge, insert carrier in correct orientation, power through J3 only, check 5V/3V3 and gate state (firmware-dependent); no simultaneous USB and J3 until backfeed isolation verified. Existing firmware identity and subsystem qualification remain pending. No circuit or firmware changes.

## 2026-12-21 — P02/P03 and next firmware gate

Owner-reported P02 (carrier installed, no peripherals): J3 5.15 V, 3V3 3.309 V, J1 HX711 supply 3.327 V, J2 servo supply 5.13 V, Q1 gate-source 0 V (corrected DC voltage reading; initial resistance entry not a valid powered test). P02 PASS for unloaded voltage checks, not proof of boot-time waveform or loaded performance. P03 owner reports weight sensor works via J1; functional pass only, no calibration/accuracy data, firmware build or carrier identity captured. Another ESP32 under investigation measured 1.91/1.92 ohm 3V3–GND in opposite polarities unpowered, probe baseline 0 ohm; USB enumeration intermittently succeeded. Quarantine suspect board, no further power; identity relative to earlier failed-flash or P02 board unconfirmed. Screen replacement carriers unpowered before insertion. J6 proposed cable colors red 3V3, black GND, green SDA GPIO1, yellow SCL GPIO47; actual locking-tab orientation not confirmed. P04/P05/P06 pending. Owner requests combining WT1 and VC2 firmware to avoid reflashing; proposed VC3 integration plan in [firmware handoff](../../handoff/Firmware.md). No circuit, pin assignment or production release changes. Stage 2 deferred; no simultaneous J3 and USB until isolation verified.
