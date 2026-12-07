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
