# Controller electronics — current specifications

2026-12-06 | Electronics documentation migration E001 | ChatGPT | implementation base `2942a10c494135edd75eeba1436258614bb4cbec`. Documentation only, not a hardware release. Read [active electronics handoff](../../handoff/Electronics.md), [shared interfaces](../../docs/Interface_Specifications.md) and the current source first. Confirmed requirements are not proof of implementation.

## Confirmed architecture and existing baseline

| Item | Requirement / evidence | Status |
| --- | --- | --- |
| Controller | One ESP32 and exactly one 12 V DC pump per watering unit | User-confirmed architecture (2026-11-30); no second driver required within a unit |
| Outlets | Variable by unit; single-outlet direct plumbing needs no selector or servo; multiple outlets may use selector | User-confirmed; no universal fixed count or upper bound approved |
| Network | Each unit advertises its physical location and is independently controllable | User-confirmed; existing room/device_name labels and discovery should be preserved |
| ESP32 board | hiBCTR ESP32-S3-WROOM-1 N16R8, 44 pins, 25.40 mm header spacing | Newer repository baseline; inspect actual carrier, keep antenna clearance |
| Mount | Removable board in two 22-position female socket rails on protoboard, low-profile passives below | Intended; D015 and clearance not verified |
| AS5600 | Optional with selector configuration; 7-bit I2C 0x36, 100 kHz H024 diagnostic; GPIO1 SDA / GPIO47 SCL candidates; 3.3 V-compatible breakout and pull-ups to 3.3 V | Lab defaults compiled, not approved production pinout; verify DIR strap, carrier and field; no actuator supplies during encoder-only test |
| Pump | 12 V DC; recovered flow >1 L/min at unspecified head | Historical measurement, not operating-head qualification; peak/current/driver unverified |
| Servo | High-torque geared servo for selector | Model, supply, peak current, travel and pulse limits pending; old DS3225MG 25 kg/180° is historical, not a selected current model |
| Reservoir/flow | Existing 5–7 L target, YF-S401 candidate, silicone tubing per shared interface | Historical target and candidate; no calibration, final connector or logic-level approval |
| Scale | Optional load-cell/HX711 peripheral | Capacity, ADC placement, cable/pinout and calibration pending; 3/5 kg and 50 kg sets previously considered |
| Power | 12 V nominal pump rail; regulated ESP32/servo supply architecture to size from actual hardware | No approved buck, current rating, rail topology, schematic or PCB |
| Indicators | Historical manual pump switch, red LED and active buzzer; passive buzzer currently considered | No finalized production indicator hardware |

Existing source `components/watering/Kconfig` advertises 1–4 outlets (default 1); `components/network_manager/NetworkManager.cpp` also restricts peer outlet parsing to 1–4 and advertises room/device_name. `components/watering/Pump.cpp` is a simulated deadline timer, not a GPIO driver. H021 CAD has five selectable outlets. These are separate facts: do not constrain future units to three or four outlets or silently extend the current protocol. Coordinate physical outlet capability, configuration, discovery, UI and safe command semantics with firmware/integration owners. No new endpoint, outlet addressing, GPS, remote-internet access or production scheduling approved by this migration.

## Sound indicator exploration (2026-12-01)

User is considering a passive buzzer and asked about richer sounds, ringtones/music and situation-dependent playback. No choice, speaker, amplifier, supply voltage or GPIO assignment has been approved. Comparison from the conversation (engineering concepts, not a validated schematic):

| Option | Proposed interface | Capability / constraint |
| --- | --- | --- |
| Passive piezo buzzer | PWM tone output, candidate one GPIO; driver as required by device | Single-tone melodies; not suitable for faithful recorded music/speech |
| MAX98357A digital class-D amplifier | I2S BCLK/LRCLK/DATA, three candidate GPIOs, optional shutdown; proposed 5 V regulated supply only if validated | Preferred assistant proposal for mono audio and speech; ESP32 provides audio samples, no separate storage module required if flash budget permits |
| DFPlayer Mini | UART control, module amplifier, microSD | Alternative offloaded recorded-audio playback; separate storage and module |

Initial speaker proposal: 8 Ω, 2 W miniature speaker, about 28–40 mm diameter; 4 Ω/3 W and rectangular or water-resistant speakers discussed, not selected. Match impedance, power and supply to actual amplifier/module; never drive a low-impedance speaker directly from GPIO, and never ground either bridged MAX98357A speaker output. Verify datasheet, decoupling, switching noise, speaker protection from water and enclosure mounting before committing the layout. Do not assume a final 5 V rail or add pins before a role/carrier audit.

Potential events: startup, Wi-Fi connected, watering start/run/completion, low/empty reservoir, flow fault, malfunction and a locate-unit sound triggered by the application. Custom audio, volume and mute controls are optional proposals, not RPC contracts. Warning priority and nonblocking behavior must not delay pump safety. 16 kHz 16-bit mono PCM is approximately 32,000 bytes/s excluding headers (3 s ~96 kB, 5 s ~160 kB, 30 s ~960 kB); evaluate partition/OTA budget before embedding files. Synthesized notes require little storage. S3 build success and legacy 4 MB OTA overflows are already recorded in the firmware handoff; do not change deployed partitions for audio.

## Historical manual circuit (reference only)

Prior discussion: manual 12 V pump switch with parallel red indicator and active buzzer, 22 AWG pump wiring and 28 AWG indicator leads. Recovered LED experiment identified a common-positive RGB device (pin 3 positive, pin 1 green, pin 2 blue, pin 4 red); verify actual device before wiring and use a suitable series resistor. These are historical observations, not a production circuit, current rating or final pinout. Do not connect a 12 V buzzer or pump directly to an ESP32 pin.

## Open design and validation gates

- Verify actual board/carrier markings, header routing, D015 clearance, AS5600 breakout power and pull-ups, DIR strap, connector orientation, sensor-lead routing. Follow H024 read-only lab before powering actuators. Preserve prior GPIO audit; do not revert to GPIO8/9 without review.
- Establish exact component inventory (owned/ordered/candidate), pump startup/running current at actual head and servo supply/stall/transient current. Size regulated rails, decoupling, wiring, fuse/protection, grounding and MOSFET/flyback circuit; verify reset-safe gate state and switching/noise. No high-current pump/servo on a breadboard.
- Verify flow-sensor pulse voltage/level shifting, operating range and calibration; optional scale wiring/capacity and absent-sensor behavior. Coordinate hydraulic/physical interfaces with their owners.
- Choose audio path only after user decision; budget GPIOs, power, flash and physical speaker clearance with firmware/mechanical owners.
- Produce actual schematic, BOM, protoboard layout and final GPIO/connector map after measurements and review. Maintain safe pump-off on boot/fault/movement; no-flow and maximum-run protection, low-water behavior, supervised testing and siphon prevention before unattended operation. Independent schedules are a proposal, not implemented.
- Preserve current H021 CAD and H024 lab. No electronics CAD or firmware source was produced in this conversation; no physical tests, compilation, flashing or redesign performed by E001.

## E002 — provisional breadboard visualization

[OpenSCAD layout](Watering_Breadboard_E002.scad): two generic terminal blocks, one retained central rail strip, 2.54 mm pitch, 30 rows and provisional 15.24 mm facing-hole spacing; measured 25.40 mm header spacing retained. PCB envelope estimated 28×60 mm. Physical pin map intentionally unset; actual rail width, pin access, carrier and breakout mapping must be measured. All rails unpowered in the H024 encoder-only concept. High-current paths remain off breadboard. Not an approved schematic or production pin assignment.

## E002 photo evidence supplement — 2026-12-06

Owner supplied top-view and caliper photographs of the actual N16R8 dual-USB-C carrier. Caliper display reads approximately 63.79 mm across the overall board/connector/antenna envelope; use this over the conflicting listing overall value of 62.74 mm, but measure datum-to-datum offsets before changing D015. Listing-only body width 28 mm and PCB length 57 mm remain provisional; header pitch 2.54 mm nominal, 25.40 mm row spacing previously measured. The AY WHP (listing brand AYWHP) photographs/dimensional drawing depict the same pin arrangement as the owner's carrier; the listing's separate colored DevkitM-1 diagram depicts a different pinout. Vendor identity versus previously recorded hiBCTR remains unresolved; match the photographed hardware, not a vendor name.

Top view, antenna up, USB connectors down; positions numbered 1–22 from antenna. Silkscreen/photo plus matching listing reconstruction (verify obscured marks and electrical routing before energizing):

| Row | Left | Right |
| --- | --- | --- |
| 1 | 3V3 | GND |
| 2 | 3V3 | TX |
| 3 | RST | RX |
| 4 | IO4 | IO1 |
| 5 | IO5 | IO2 |
| 6 | IO6 | IO42 |
| 7 | IO7 | IO41 |
| 8 | IO15 | IO40 |
| 9 | IO16 | IO39 |
| 10 | IO17 | IO38 |
| 11 | IO18 | IO37 |
| 12 | IO8 | IO36 |
| 13 | IO3 | IO35 |
| 14 | IO46 | IO0 |
| 15 | IO9 | IO45 |
| 16 | IO10 | IO48 |
| 17 | IO11 | IO47 |
| 18 | IO12 | IO21 |
| 19 | IO13 | IO20 |
| 20 | IO14 | IO19 |
| 21 | 5V | GND |
| 22 | GND | GND |

**2026-12-23 (Claude):** this pin order was checked against the printed labels in a new owner photo and matches. Board, USB-C port and socket dimensions are in the [ESP32-S3 board record](../../docs/components/ESP32_S3_N16R8_44pin/README.md).

H024 candidate physical endpoints: 3V3 L1, GND R1, SDA IO1 R4, SCL IO47 R17; GPIO4 bench PWM L4. E002 zero-based map equivalents [-1,0], [1,0], [1,3], [1,16]. Candidate only, not approval of the electrical wiring. Listing associates the onboard RGB with IO48; verify actual circuit and do not change role configuration (existing S3 indicator assignment IO8) or repurpose either pin based on the listing. Verify 3.3 V supply, actual pin routing, pull-up voltage and DIR, and breakout connector order before applying power. Breadboard length/rows, seam and rail spacing/continuity remain unknown. E002 CAD is unchanged; incorporate this photo evidence in E003 after breadboard details are supplied. No physical wiring or electrical test performed.

## E003 — dual-size breadboard visualization

User has one pair each of 400-point and 830-point breadboards. [Watering_Breadboard_E003.scad](Watering_Breadboard_E003.scad) supports nominal 30/63 terminal rows and 25/50 holes per rail conductor, default 830. Same first-row offset and 25.40 mm header spacing; 15.24 mm facing-hole gap remains provisional. 44 labels from E002 photo evidence, antenna up, 63.79 mm overall envelope, listing-only 28×57 mm body, assumed 1 mm USB overhang and remaining 5.79 mm antenna extension. Candidate encoder nets L1/R1/R4/R17 drawn to abstract labeled terminals, not verified breakout pin order. All rails unpowered; no actuator wiring. Actual rail separation, continuity, antenna clearance and carrier/breakout electrical checks remain open.

**H024 bench selection (2026-12-07, Codex, base 68fafb5d):** Both rows accessible per owner. Use the E003 four-wire map above, not the interim single-sided IO5/6 proposal. Intended lab connections only; electrical verification and production qualification remain open.

## 2026-12-09 — reduced-voltage pump trial (owner report)

The owner identifies the pump as a listing-rated 12 V 385 brushed DC self-priming diaphragm pump and reports successful operation at approximately 5.25 V delivering a subjectively decent flow to a plant about 9 ft above the reservoir. This is a qualitative physical result, not a measured flow, pressure, current, terminal voltage under load, self-priming or endurance test; tubing path and selector involvement are unspecified. The approximate static pressure at 9 ft of actual vertical water head is 3.9 psi (26.9 kPa), not measured pump pressure. Retain the 12 V pump rating and existing shared interfaces. A single regulated nominal 5 V rail feeding separate ESP32, servo (if voltage-rated) and protected pump branches is now a candidate architecture, not an approved replacement for 12 V operation. Qualify cold starts/restarts at worst head and minimum supply voltage, delivered volume/time at actual outlet, running/start current, voltage at loads, temperature, flow-sensor minimum operating flow and final selector losses. Confirm servo operating range and current, ESP32 carrier 5 V input limits, supply transient capacity, common ground, local decoupling, fusing, flyback and motor EMI protection. Keep motor currents off breadboards and avoid USB/external 5 V backfeeding. Pump off during selector movement; budget for servo holding current during watering. Earlier owner report of servo slow/stuttering on a suspect current-limited 5 V supply is not proof of voltage sag; Codex separately documented mechanical rotor binding, so isolate and measure both causes. No new CAD, firmware, supply selection or production power interface change.

## 2026-12-09 — mutually exclusive actuator operation

Owner explicitly requires that the pump and servo never run simultaneously. For selector-equipped units, pump must be off before and throughout repositioning; enable pump only after valid settled outlet alignment. Stop pump before subsequent movement. This is a confirmed design requirement, not an implemented or validated interlock. Whether servo power/PWM can be disabled during pumping without losing position is not yet established; measure holding current and verify alignment under hydraulic load. Do not assume stopped motion means zero current. If servo current is negligible or power is safely disabled, supply peak sizing is electronics peak plus max(pump startup/running peak, servo positioning peak), with margin. Otherwise include holding current during pumping and switching transients. Candidate USB-C 5 V/3 A supply (15 W at 5 V), subject to actual measured peaks, cable drop and reliable charger behavior; 25–30 W charger rating alone does not guarantee more than 3 A at 5 V. Measure during wet tests, including supply dips, startup at actual head and servo motion under actual load. Keep separate protected motor branches and verify no simultaneous motor actuation in normal and fault sequences. No final supply selection, servo cutoff design, GPIO or firmware change.

## 2026-12-09 — quantitative reduced-voltage pump baseline

Owner reports 750 g of water delivered in 60 s at 5.25 V, with no elevation. Approximately 750 mL/min (0.75 L/min, 45 L/h), assuming water density near 1 g/mL. The 12 V rated pump is operated at 43.75% of nominal voltage. Development supply previously identified by owner as 5.25 V / 3.5 A; this is its rated capacity, not measured pump current. Tubing, sensor/selector inclusion, priming state, terminal voltage under load, current and repeatability not specified. No quantified elevated-head performance yet; earlier ~9 ft lift report remains qualitative. Next: repeat at actual head, then with flow sensor and selector as applicable; measure startup/running current and terminal voltage, qualify 5.0 V operation for candidate USB-C supply. No production rating or interface changes.

## 2026-12-12 — HX711 bench wiring checkpoint

Owner reports four salvaged three-wire sensors wired to HW-031 HX711 and completion of proposed ESP32-S3 bench connections: red VCC=3V3, black GND, green DT=GPIO5 (input), white SCK=GPIO6 (output, idle low). GPIO5/6 are bench assignments, not finalized production pin allocation. Preserve encoder GPIO1/47 and servo GPIO4. Sensor resistance report: red-white and red-black 0.5, black-white 1 (interpreted as kΩ, meter units not explicitly confirmed), consistent with red center tap. Owner reports black junctions 1–2 and 3–4; white junctions 1–3 and 2–4. Recommended corrected red map: 1=A−, 2=E−, 3=E+, 4=A+; verify actual final termination before power. With HX711 soldered to bridge, owner reports 1–4 and 2–3 at 1 kΩ, other four pairs 0.75 (reported as ohm, interpreted as kΩ; confirm range). These in-circuit readings are consistent with intended ring, not isolated bridge certification or proof of load response. No powered excitation, ADC, calibration or loaded mechanical results yet. Next: USB-only bench with pump/servo disconnected; verify 3.3 V module supply, excitation, raw signed ADC readings and same-direction response of all four individual sensors; tare, known small weights, corner response, noise and repeatability. Respect existing mechanical load qualification gate and donor scale gross 10 kg rating; no filled-jug use before qualification. Proposed separate diagnostic with Web Serial, raw ADC, tare/calibration and graph; no firmware implementation or flash yet.

## 2026-12-12 — WT1 HX711 diagnostic implemented (Claude, base `3ebbd722`)

Standalone [WT1 diagnostic](../../../../labs/watering/weight-test/README.md) uses the reported bench wiring unchanged: DT GPIO5 input with internal pull-up (a missing DT wire reads as a timeout, never as data), SCK GPIO6 output driven low before it is enabled, HX711 channel A gain 128, 3V3 module supply. The build rejects HX711 pins that reuse GPIO4, GPIO1 or GPIO47. 25-pulse reads run in a critical section to keep every SCK-high phase well below the 60 µs power-down threshold. Compiled and simulated only; nothing flashed or powered.

Open electrical items: measure VCC and E+–E− at the HX711 (the module's analogue supply sets excitation; at 3.3 V it is below the module's 5 V design point, so do not assume a value); confirm the meter units for the 0.5/1/0.75 readings and the final A−/E−/E+/A+ terminals before power. GPIO5/6 remain bench assignments. The earlier interim H024 proposal to use GPIO5/6 for the encoder (2026-12-07) must not be revived on this board while the HX711 is connected. The Scale row above still lists 3/5 kg and 50 kg candidate sets; the actual bench sensors are four salvaged half-bridges from a 10 kg (gross) scale.

## 2026-12-15 — bench pump MOSFET switch (owner wiring)

Owner reports a low-side pump switch on the breadboard: IRLZ34N (TO-220, G-D-S), gate driven from ESP32-S3 GPIO7 through 220 Ω with a 10 kΩ gate-to-source/ground pulldown; load between +5.25 V and drain; 1N5822/SS34 Schottky flyback across the load, cathode to +5.25 V; MOSFET source, ESP32 GND and supply negative common; ESP32 powered from USB only, external supply not connected to the ESP32. A buzzer stands in for the pump. GPIO7 is a bench assignment alongside servo GPIO4, AS5600 GPIO1/47 and HX711 GPIO5/6; production GPIO map remains unapproved. Not yet measured: gate waveform, OFF state through reset and flashing, drain voltage and MOSFET temperature at real pump current with 3.3 V gate drive (IRLZ34N Rds(on) is specified at 4–5 V), supply dip at pump start. Keep pump current off the breadboard. Firmware: VC2 pump channel in labs/watering/valve-commission (bench lab only, no production change).

## 2026-12-15 — valve bench wiring as built (owner)

Valve bench board: ESP32-S3, MAC fc:01:2c:d1:33:3c (runs VC1/VC2). AS5600 SDA on GPIO1 is the **green** wire, SCL on GPIO47 is the **yellow** wire (owner). The E003 drawing colours (amber SDA, blue SCL) were for the drawing only and do not match. The servo (signal GPIO4) is powered from an **external 5 V supply**, not from the ESP32; the ESP32 is on USB. Pump switch on GPIO7 as recorded above. The HX711 (DT GPIO5 / SCK GPIO6) is on the separate WT1 board (MAC 98:88:E0:04:4A:00), not this one. Not yet recorded: the servo supply's make and current rating, and how its ground joins the ESP32 ground.

## 2026-12-15 — E004 valve bench breadboard wiring view (Claude, base `bcbabc0`)

[Watering_Breadboard_E004.png](Watering_Breadboard_E004.png) (SVG alongside, regenerate with `python3 Watering_Breadboard_E004.py out.svg`) draws the VC2 valve bench on the E003 geometry: two 830-point boards, ESP32-S3 straddling them, pin 1 in row 5, antenna up. Nets shown: AS5600 3V3 (L1), GND (R1), SDA IO1 (R4), SCL IO47 (R17); servo signal IO4 (L4) on a separate 5 V supply; IRLZ34N low-side switch from IO7 (L7) via 220 Ω, 10 kΩ gate-to-source, 1N5822/SS34 across an active 5 V buzzer (pump stand-in), cathode to +5.25 V; separate 5.25 V supply; all grounds common; ESP32 on USB. No HX711 on this board.

Confirmed by owner: green SDA, yellow SCL, the pin assignments and the circuit above. Assumed and drawn dashed: positions of the pump parts, servo plug and supply leads, which rail carries which supply, and every other wire colour (grey = colour unknown). Not a verified record of the physical board; update from a photo. Next: protoboard version of the same circuit.

## 2026-12-15 — E005 protoboard and E006 full-controller layout proposal (Claude, base `3c3a247`)

**E005** [B-PPD-R01.svg](B-PPD-R01.svg): owner's 7 × 9 cm paired-pad protoboard, counted from a top-side photo: 34 columns × 24 rows at 2.54 mm; each row has 14 two-hole pair pads; four full-length bus strips at columns 8, 15, 22, 29; single square pads in columns 1 and 34, rows 2–23; 12 large top holes. Back-side copper and continuity not checked.

**E006** [PDF](PB-PPD-R01.pdf) (overview, front and mirrored back at 1:1, build lists) and SVGs `PB-PPD-R01_{all,front,back}.svg`, generated by `PB-PPD-R01.py` (its `check()` verifies every net for breaks and shorts) and `PB-PPD-R01_pdf.py`. Proposal v6, agreed step by step with the owner; **not built or powered**.

- Board: E005 cut to columns 6–24 (48.3 × 70 mm) for the 3D-printed enclosure. ESP32-S3 N16R8 on female sockets in columns 10 and 20, pin 1 in row 2, antenna up, straddling bus 15. Owner solders only the socket pins in use (plus IO37 for strength).
- Buses: column 8 = 3.3 V (from 3V3 pin), 15 = GND, 22 = 5 V. Ground hub at columns 23–24, rows 8–11.
- Power: one 5 V input (J3) from a 5 V 30 W USB-C supply board on the chassis feeds the 5 V bus, which feeds servo, pump, flow sensor, buzzer and the ESP32 5V pin directly. No backfeed diode: owner has run this ESP32 board on external 5 V and USB together without problems.
- Small parts lie flat under the ESP32 (about 8 mm socket clearance); connectors on the edges. Pump loop (J3, Q1 IRLZ34N folded flat inward on Kapton, D1, J4) stays on the right edge. Owner accepts MOSFET/diode under the ESP32 if needed later.
- Proposed GPIO map (single combined controller): IO4 servo; IO7 pump gate (220 Ω, 10 kΩ pulldown); IO1 SDA / IO47 SCL shared by AS5600 (0x36) and panel OLED (0x3C); IO5 DT / IO6 SCK to the HX711 on the scale (4-wire cable, J1); IO9 flow sensor YF-S401 via 10k/20k divider (J7); IO15/16/17 panel buttons to GND with internal pull-ups (J8: 3V3, GND, SDA, SCL, BTN1–3); IO18 passive buzzer on the chassis via S8050 and J9, PWM tones per event. Avoided: IO0/3/45/46 (strapping), IO35–37 (PSRAM), IO19/20 (USB), IO8 (indicator role).
- Connectors (v7, owner agreed): JST-XH 2.5 mm for J1 HX711 (4), J6 AS5600 (4), J7 flow (3), J8 panel (7), J9 buzzer (2); J2 servo on a 3-pin 2.54 mm header (GND, +5 V, signal); J3 5 V in and J4 pump on 2-pin 2.54 mm screw terminals (about 6 A). GND is pin 1, at the top end, on every signal connector. XH drift on the 2.54 grid is 0.24 mm over 7 pins.
- Open: one firmware image combining VC2, WT1, flow, buttons, buzzer and OLED; enclosure mounting (corner holes are cut away); measure pump current and MOSFET temperature (TODO); confirm buzzer type (1N4148 across a magnetic one).

**E007** [C-WTR-R01.pdf](C-WTR-R01.pdf): circuit schematic of the E006 v7 controller, two landscape Letter sheets (ESP32, 5 V input, pump switch; buzzer driver, flow divider, connector pinouts, net list). Generated by `C-WTR-R01.py` (schemdraw 0.23, writes one SVG per block) and `C-WTR-R01_pdf.py` (lays the SVGs onto sheets as HTML for Chromium to print). Same nets and GPIOs as E006; nets join by label. Not built.

## 2026-12-16 — independent electronics design versioning

Owner approved independent C (circuit), B (bare board), L (layout) and optional A (assembly release) identifiers. [Policy](Design_Versioning.md) and [registry](Design_Registry.json). C001 R01 = E007/E006 v7 electrical proposal; B001 R01 = E005 paired-pad board; L001 R01 = E006 layout; B002 R01 = new 100 × 150 mm five-hole stock board (photo-derived, unverified); L002 R01 reserved for C001 on B002, target 70 × 50 mm. Existing E files and paths preserved. Logical netlist extracted from E006 PARTS and E007 U1 definitions (17 U1 terminals, 17 other parts; checked all extracted counts and no singleton nets, not a full independent electrical validation). No changed circuit values, GPIO, CAD, firmware or physical tests. No L002 routing or board cut model yet.

## 2026-12-16 — B002 / L002 provisional layout (ChatGPT)

Base `d4569861d81399d599b6e15f94c05b00c3a4e55c`. B002 R01 photo-derived model (35 core columns × 55 rows; 2.54 mm pitch assumed) and L002 R01 provisional placement/routing on unchanged C001 R01 created. Proposed grid-centered cut 48.26 × 68.58 mm (inside 50 × 70 target; owner acceptance pending), core columns 3–21/rows 2–28. Header columns 5/15, 25.4 mm apart, three buses. Ten unused socket contacts must be physically absent; see layout. Generator logic run: 19 logical nets, 64 terminals, 36 ordinary and 9 heavy links, zero modeled shorts/split nets, unique holes. [Layout and caveats](layouts/PB-FHG-R01/README.md). Actual stock topology, board cut/edge copper cleanup, component envelopes, enclosure/connector/termination fit and loaded electrical qualification pending. Not a build drawing; no cutting, build, physical test or firmware/interface change.

## 2026-12-18 — Stage 1 HX711 wiring overlay (ChatGPT)

Base `45b7768c6921eb38845aada27bb78342cdec252f`. [Drawing](layouts/PB-PPD-R01/Stage1_HX711.svg).

Owner requested HX711 wiring on nominal 50 × 70 mm Stage 1 paired-pad protoboard (L001 R01/B001 R01; E006 cut 48.3 × 70 mm). J1 pins at full-stock column 6 rows 4–7: GND, 3V3, DT GPIO5, SCK GPIO6. Add three insulated jumpers (15,4)→(7,4), (9,6)→(7,6), (9,7)→(7,7), and solder bridge (8,5)↔(7,5). Existing 3V3 feed bridge (9,2)↔(8,2) and GND bus ties (10,23)↔(11,23), (12,23)↔(13,23), (14,23)↔(15,23) must already be installed. Coordinates are component-side full-stock column,row even on mirrored view. Lock notch outward, verify actual pin order and copper continuity. Original E006 net check plus four-net connectivity and separation check passed. No physical test, power-on or firmware change. No C/B/L revision increment: existing E006 connectivity and placement unchanged; B002/L002 and PCB options unaffected.

## 2026-12-18 — Stage 1 connector guides (Codex)

Base `b65726b2ffe027c511d69f460fef60c644b42a6f`.

The owner confirmed the L001 R01 Stage 1 verification scope as J1 HX711 scale, J2 selector servo, J3 5 V input, J4 pump switch and J6 AS5600 encoder only. J3 includes C1 and the shared power links. J4 includes Q1, D1, R1 and R2. This subset preserves C001, B001 and L001 R01. The detached carrier leaves J6 pin 1 tied to the socket at (20, 2) without a direct connection to bus 15. Verify the physical stock and jumpers before power.

## 2026-12-18 — flow sensor identified (owner label photo; Claude, base `45b7768c`)

Owner's flow sensor is the **GREDIA GR-R401 G1/4"**: F = 98·Q ±3 % (Hz, Q in L/min), about 5880 pulses/L; working range 0.3–6 L/min; ≤ 0.8 MPa; red VCC, black GND, yellow signal. Same pulse constant as the YF-S401 candidate, so the C001/E006 IO9 input and 10k/20k divider proposal is unchanged. From the label only: supply voltage range, output type (open-collector or push-pull) and high level are not stated and not measured. The pump's about 0.75 L/min at no lift is near the low end of the range. Not wired or tested.

## 2026-12-20 — electronics naming

Use the [preferred PB/HA/FA implementation names and numeric revisions](Design_Versioning.md) and [registry](Design_Registry.json). PB-PPD-R01 denotes the active L001 physical build; PB-FHG-R01 denotes the separate L002 layout. HA-THT-R01 and FA-MIX-R01 are separate, unreleased PCB review designs. This identification-only change does not alter the electrical specification, connector assignments or qualification state. See the [canonical handoff](../../handoff/Electronics.md) for actual physical assembly status and translated coordinates.

## 2026-12-20 — active electronics paths

The [naming migration](Naming_Migration.md) updates repository filenames only. Use [C-WTR-R01 circuit](circuits/C-WTR-R01/README.md), [PB-PPD-R01](layouts/PB-PPD-R01/README.md) and [PB-FHG-R01](layouts/PB-FHG-R01/README.md); review-only variants are indexed in the [registry](Design_Registry.json). No pins, component values, wiring or qualification state changed.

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
