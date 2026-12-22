# Watering shared interface register

Updated 2026-12-06. Status: initial coordination notes, not approval of unverified dimensions. Exact H021 source/docs remain authoritative for controller geometry in controller/mechanical/. Change shared interfaces only after coordinating affected owners.

| Interface | State / value | Status |
| --- | --- | --- |
| Controller assembly | Design D v7.2d / H021, integrated selector/cradle/enclosure/ESP32/pump | Mechanical baseline; functional validation pending |
| Hydraulic selector | Five outlets plus inlet; nominal logical positions 0, 60, 120, 180, 240 degrees | H021 CAD; physical phase/calibration pending |
| Gear ratio | Encoder relative to horn: -1.4 | H021 nominal; verify measured sign/offset/wrap |
| Tubing | Existing silicone 6.35 ID x 9.525 OD mm (1/4 x 3/8 in) | H021 recovered existing tubing; verify actual mating adapter/barbs |
| Reservoir adapter | Passive upright refill basin and silicone dip tube; V2.1 neck fit accepted, V3.2 integrated funnel prototype | No electrical/mechanical controller-housing dependency; actual tube grip, venting, priming and flow pending. See [owner specifications](../peripherals/reservoir-adapter/Current_Specifications.md) |
| Weighing platform | Optional sensor cable to controller | User confirmed architecture; load cell/ADC placement and connector pinout pending |
| ESP32-S3 board | hiBCTR N16R8, 44 pins, header spacing 25.40 mm | User measured spacing; dimensions/clearance to D015 pending |
| AS5600 | I2C 0x36, 3.3 V proposed; DIR wiring verify unpowered | SDA GPIO1 / SCL GPIO47 proposed after role audit; actual carrier routing and pull-ups unverified |
| Pump | 12 V DC | Actual flow at operating head, peak current, driver and safe cutoff pending |
| Servo | High-torque geared servo | Actual supply, current, travel, PWM limits and calibration pending |
| Scale | HX711/load cells candidate | Sensor capacity/rating, wiring and calibration pending; optional |
| Network | Existing HomeYantric discovery and shared UI | Preserve current RPC/mDNS contracts; extend capabilities compatibly |

All dimensions mm unless stated. No final wiring diagram or approved GPIO map yet. Do not derive new reservoir geometry from these notes alone.

## Implemented software interfaces — Codex, 2026-12-06, base `5bd906e1`

- LAN simulation (`42d447c4`): GET `/rpc/Watering.Status`; POST `/rpc/Watering.Command` with `{"cmd":"on"}` or `{"cmd":"off"}`. Success JSON: `running` boolean, `elapsed_s`, `max_run_s` (30), `simulated:true`. Invalid command returns HTTP 400. POST supports CORS preflight. No outlet argument. Clients must not treat a missing endpoint or unknown state as confirmation that a pump is off.
- Preserve `_homeyantric._tcp` on port 80, role/type and peer labels, watering TXT and system-info `outlets`. Production advertises 1–4, default 1; not physical capability negotiation.
- Bench (`5dab1d12`): **five calibration marks are not five outlet commands**. Universal stator: idle 0°, outlet k = 240° × k/N, N=1–6; five outlets would be 48/96/144/192/240°. R11 is a *different*, provisional three-outlet profile: logical 70/150/230°, CAD 50/330/250°, 10° reserve. Neither mapping supersedes the H021 row above. Imported H021 Current_Specifications.md assigns five outlet positions and intermediate parking (no dedicated idle). Do not treat logical 0° as hydraulic OFF. Verify shutoff and shaft-down port alignment physically; the nominal encoder ratio alone does not resolve indexing.
- The bench's 500–2500 µs envelope and GPIO4 are lab interfaces, not verified H021 travel limits or a production pin assignment. Pump PCHECK/PSTOP/PRUN are optional serial commands, not network RPCs. Never promote a visual alignment, commanded pulse or simulated status to pressure/flow/rotor feedback.

H024 lab-only interface (2026-12-06): read-only 7-bit 0x36 at 100 kHz. Human-readable or tagged CSV on the diagnostic console; angle and unwrapped position describe the encoder, not the rotor. Segment resets invalidate multi-turn continuity. See [driver and serial contract](../../../labs/watering/encoder-test/README.md). No shared LAN RPC, pump capability, servo protocol or production GPIO assignment added.

## E001 — deployment requirements reconciliation (ChatGPT, 2026-12-06; base `2942a10c494135edd75eeba1436258614bb4cbec`)

- User-confirmed architecture: exactly one ESP32 and one 12 V pump per watering unit; variable outlet count, including direct single outlet with no selector/servo. Five H021 mechanical outlets describe one assembly, not a universal unit requirement. Optional weighing platform remains optional. No maximum outlet count approved for all future devices.
- Each unit must advertise its physical location and be independently controllable. Existing source advertises `room` and `device_name` in mDNS TXT and system info; use those compatible labels, not a new GPS/location protocol. No new RPC or remote-internet requirement inferred.
- Outstanding compatibility discrepancy: `components/watering/Kconfig` and peer mDNS parsing in `components/network_manager/NetworkManager.cpp` currently accept 1–4 (default 1); H021 has five selectable physical outlets. Existing simulated Start/Stop has no outlet argument. Coordinate firmware/UI and actual selector mapping before any count extension or actuation changes; do not change existing protocol in this documentation checkpoint.
- Optional audio is a proposal only: passive piezo PWM, I2S MAX98357A/speaker or UART DFPlayer. No shared pin, voltage, audio RPC or enclosure requirement assigned. See [electronics specifications](../controller/electronics/Current_Specifications.md).

## Single-outlet local UI — 2026-12-07

Owner requires an OLED display, status LED and buzzer on the direct single-outlet controller. Component models, voltages, GPIOs, I2C address, mounting and behavior remain open. Candidate 0.96-inch 128×64 SSD1306 I2C blue/yellow OLED (owner-supplied listing image supersedes 20×4 LCD), RGB LED, passive piezo; ensure 3.3 V-compatible logic/pull-ups or suitable level shifting, current limiting and appropriate drivers. Local indicators must not delay safety handling. Reuse in Design D is a proposal, not a new requirement for H021. See [variant register](Controller_Variants.md) and [single-outlet requirements](../controller/single-outlet/Current_Specifications.md). No existing interface changed.

## P01 servo/encoder prototype — 2026-12-07

Independent prototype uses candidate 26:26 gears, module1.25, centre32.5, external ratio -1.0. H021 ratio -1.4 remains released interface; do not apply H021 calibration coefficients to P01. Preserve existing hydraulic selector mounting axes and rotor key/axial interfaces. PCB/magnet hardware and field not validated. See [trial record](../controller/mechanical/trials/Servo_Encoder_P01/README.md). No firmware, GPIO or hydraulic interface change; final enclosure deferred. Coordinate actual hardware and calibration before promotion.

## Actuator mutual exclusion — 2026-12-09

Owner requires pump and servo never run simultaneously. Selector-equipped controller must keep pump off during repositioning, require valid settled alignment before pumping, and stop pumping before any subsequent move. Servo holding current/power-off retention under wet load not established. This is a requirement for future implementation and verification, not a change to existing simulated RPC or commissioned behavior. See [electronics power implications](../controller/electronics/Current_Specifications.md#2026-12-09--mutually-exclusive-actuator-operation).

## USB-C breakout candidate — 2026-12-19
Owner intends three instances (weighing-platform end, controller scale end, controller power inlet). [Shared component geometry and qualification record](components/USB_C_Breakout_6pin/README.md). Mechanical reference only; existing scale J1 and power J3 electrical assignments unchanged. No pinout, electrical role or current rating approved. Coordinate scale-link and power-port electrical/physical differentiation before connecting or energizing.

## L01 integrated lid / controller enclosure study — 2026-12-16
ChatGPT; base `45b7768c6921eb38845aada27bb78342cdec252f`. [Study](../peripherals/reservoir-adapter/studies/Integrated_Lid_L01/README.md). Owner approved cross-tank, +Y-down C02k mounting, bottomless hood, top display and integrated double-lip reservoir lid; L01 CAD-only provisional. Existing hydraulic clocking preserved; future full valve reprint may consider −12° (30/150/270), subject to coordinated passage/marks/calibration review. No release, shared hydraulic or firmware change. See study record for dimensions, limitations and validation.

## L02 packaging inputs — 2026-12-17
Owner confirmed reservoir -> pump -> YF-S401 candidate -> selector -> plant and approved provisional electronics bay 80x60 mounting area, 35 internal depth plus 3 cap, 70x50 board target. See [study record](../peripherals/reservoir-adapter/studies/Integrated_Lid_L01/README.md). L01 direct dip-tube-to-selector geometry invalid; collar relocation and complete routing pending. Preserve current valve clocking; reconsider future -12 degree candidate only on actual routing evidence. Connector, power supply and full assembly fit remain unverified. Documentation only; no released interface or CAD change.


## C02k compact enclosure packaging correction — 2026-12-21

Owner selected 95×70 mm provisional outer end-face and updated axial electronics bay target46+3 mm based on measured populated PB-PPD-R02, superseding L01 cross-section and L02's provisional35+3 depth. See [EC T01](../controller/mechanical/trials/C02k_Enclosure_EC_T01/README.md). No finalized housing/lid mounting interface; integrate with L02-T04 reservoir rim and actual C02k assembly, pump, sensor, tubing and harness before approval. Released electrical and hydraulic interfaces remain unchanged.

## EC P01 alternate side-board packaging — 2026-12-21
[Study](../controller/mechanical/studies/EC_P01_Side_Board/README.md) evaluates owner's photo-based four-hole-down (+X) pose with PCB along mechanical core and USB toward dry end. Differs from L01 +Y-down and EC T01 end-cap carrier. 133×102×95 first-pass envelope, not final fit; earlier 95×70 target not achieved. Coordinate integrated lid orientation and routing before freeze. No released interface changes.

## EC P02 alternate packaging — 2026-12-21
[Study](../controller/mechanical/studies/EC_P02_Relocated_Pump/README.md) explores pump relocation and PCB nesting, 133×89×106 provisional enclosure. Existing mounting pilots disappear in preview-only clips, so replacement mounting interface and integrated lid/routing must be coordinated before final design. No shared released interface change.

## EC P05 fixed installation frame — 2026-12-22
Owner confirms fixed reservoir axes: +X right toward refill hatch, −X left/controller, +Y back, −Y front/initial barb direction, +Z upper away from reservoir floor, −Z bottom. Directions remain fixed if controller rotates; wet/dry ends remain local. Controller axial length including concealed dip tube and pump→flow sensor→valve-inlet tubing must be strictly below lid Y=161 mm. PCB long axis parallel reservoir Y beside servo, USB dryward. [Review study](../controller/mechanical/studies/EC_P05_Integrated_Lid/README.md) proposes 155 mm target, provisional routing with unresolved rim/bend constraints. No released hydraulic, electrical or firmware interface change.

## EC P06 — 2026-12-22
Owner accepts R28 centerline tubing bends after 61.69mm outside U-turn measurement (OD9.525); GREDIA GR-R401 caliper overall62.62×27.77, body/port offsets photo estimates. Plumbing-first open study models both R28 critical bends, pump +8 dryward, nominal collar skirt margin5.25. Candidate Y158.5×X106.6×Z134.5 is only a reference box; pump discharge-to-sensor route deliberately open, sensor geometry/roll, full fit, mounts, and lid/hatch clearance unresolved. No release or physical qualification. [Study](../controller/mechanical/studies/EC_P06_Plumbing_First/README.md).

## EC P07 — 2026-12-22
Owner approves floating tubing-supported sensor and lower discharge loop. Connected candidate uses R28 circular turns on all three internal lines; nominal reference box Y159.1×X107×Z163.5, positive sampled hose separation, 8.03 straight skirt margin. Height increased, full assembly fit and pump supports unresolved. Standalone mobile CSG compiled; full repository companion not locally rendered. No print/release. [Study](../controller/mechanical/studies/EC_P07_Connected_Plumbing/README.md).

## EC P08 — 2026-12-22
Owner accepts core-first reference envelope Y147×X85.6×Z109; future valve tube turns upward above outlet cluster. Floating sensor and pressure tubes deferred from sizing. P06 pump pose, R28 dip, nominal collar straight skirt margin3.25. Standalone CSG verified, detailed core fit and pump supports pending, no print/release. [Study](../controller/mechanical/studies/EC_P08_Basic_Envelope/README.md).

## EC P09 — 2026-12-22
Owner approves detailed integration steps 1–4. P08 target retained Y147×X85.6×Z109. Actual core source derivative with two front/one rear lid feet, two independent strapped pump saddles, two short-edge PCB carriers, nine blind lid bosses. Standalone CSG and individual mount solids checked; nominal mount/pump and mount/PCB intersections empty. Detailed repository full render, core/rim collisions, fastener/retention/load and actual fit pending. Sensor and pressure routing deferred; no release. [Study](../controller/mechanical/studies/EC_P09_Mechanical_Integration/README.md).

## EC P10 — 2026-12-22
Owner requests two one-piece independent pump supports reusing proven original internal geometry. C02k front Ø34.9 with three original tabs and rear stepped Ø29.2/27.8 copied at +8 axial translation, new lid feet and four relocated M3 positions. Both mount meshes watertight, nominal mount/PCB intersection empty. Valve legs unchanged pending width review. Full core/rim/hardware fit and strength pending; no print/release. [Study](../controller/mechanical/studies/EC_P10_Independent_Pump_Mounts/README.md).

## EC P11 — 2026-12-22
Owner directs stop-free independent pump mounts, stronger two-leg attachment. Main Ø34.9/29.2 bores retained; front tabs and rear step removed. Four core screws (19/18 mm lateral spacing), 10 mm front web, 4 mm rear web with axial taper to7.5 and lateral gussets, ten lid bosses. P08 envelope unchanged. Standalone CSG and four watertight mount meshes verified; nominal leg/pump, leg/independent mount and mount/PCB checks empty. Rear pump-side screw access, actual pump slip, full detailed geometry, strength and fit pending; no release. [Study](../controller/mechanical/studies/EC_P11_Reinforced_Mounts/README.md).
