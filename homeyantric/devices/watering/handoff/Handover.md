# Watering master handoff

Updated 2026-12-06 | H022 repository foundation (not a new mechanical release). Active controller CAD: Design D v7.2d / H021, exact archive imported and verified; see ../releases/H021.md. Foundation base: `6f4c7da2`. Local reconciliation: Codex, 2026-12-06, inspected `5bd906e1` after fetch.

## Current state
- Selector, servo cradle and enclosure are one ESP32 controller; external reservoir attachment is passive; weighing platform is optional wired sensor. Independent peripheral chats own their folders.
- D017 R02 mounting stem 3.40 mm; journal 4.00 mm. D019 R02 pin stem 2.35 mm (four pins). User confirmed fit; assembly dry fitted. No physical encoder or pressure qualification yet.
- ESP32-S3-WROOM-1 N16R8, hiBCTR 44-pin board, measured 25.40 mm header-row spacing. Permanent protoboard proposed with female socket rails and low-profile components underneath, antenna keepout. Clearance and mounting frame compatibility unverified.
- AS5600 four-wire I2C, DIR tied low if not already fixed high/low; verify with unpowered meter. Current candidate GPIO1/47; GPIO8/9 not recommended as shared bus. Carrier verification pending (Electronics.md). Silicone 28 AWG leads planned; soldering completion not confirmed.
- Production watering advertises outlets (default 1, range 1–4) and controls a simulated, time-limited pump. No production pump GPIO, selector integration, dosing or scheduler. Preserve the simulator, discovery and shared web UI.
- Separate Web Serial servo bench supports per-assembly calibration and stator alignment comparisons. Historical bench stators R10/R11 are not H021. Its optional GPIO driver is not evidence that an H021 pump, encoder or safety interlock has been commissioned. See [Firmware](Firmware.md) and [Integration](Integration.md).
- Reservoir adapter: owner CAD and measured neck profile imported; V2.1 user-confirmed fit, V3.2 integrated saddle funnel first print largely successful; local seating interference and tube insertion/retention unresolved. Original binary exports pending exact import; see [reservoir handoff](../peripherals/reservoir-adapter/Handover.md). Weighing platform design progress not yet imported; its owner must supply actual source/measurements.

## Next actions
1. H021 import complete (ordinary Git files, including STLs). Local assembly CSG and D017/D019 representative renders passed; released meshes unchanged. See release manifest.
2. Verify the proposed GPIO map on the actual carrier, then use the standalone H024 lab to measure magnet status and raw angle, verify servo/gear freedom and calibration with pump disabled.
3. Develop permanent protoboard after physical measurements. Review documented OTA overflows on both 4 MB builds before production edits.
4. Coordinate reservoir tubing and optional scale interface with peripheral sessions.

Read controller/Handover.md, Electronics.md, Firmware.md, Integration.md and peripheral handoffs for details. Update master only for cross-subsystem decisions and milestones. No build or hardware test performed in foundation.

Checkpoint policy: update the owning subsystem handoff with base SHA, author/date, observed results, limits and next gate in the same change. Update this master and the interface register when a cross-subsystem decision changes. Keep writing commits separate.

Codex, 2026-12-06: [five-profile build results](../../../docs/validation/Production_Baseline_2026-12-06.md) for f8167404. Three compile/size passes, two linked-but-oversize failures. No deployment, encoder sampling or pressure test.

**H024 — Codex, 2026-12-06, implementation base 78c13117:** [encoder diagnostic](../../../labs/watering/encoder-test/README.md) implemented separately from actuation. [Validation record](../../../labs/watering/encoder-test/VALIDATION.md). No new physical measurements; next gate is the carrier and breakout wiring check, then an operator-authorized sensor-only test.

**E001 — ChatGPT, 2026-12-06, base `2942a10c494135edd75eeba1436258614bb4cbec`:** electronics conversation migration, documentation only. User-confirmed deployment architecture: one ESP32 and exactly one 12 V pump per unit; variable outlet count, single direct outlet without selector allowed; location advertisement and independent controllability. Existing room/device_name discovery preserved. Production advertised range 1–4 differs from five-outlet H021 CAD; coordinate configuration/UI/command capability before changing software. Audio is exploratory, not a selected component. See [Electronics](Electronics.md) and its local [specifications](../controller/electronics/Current_Specifications.md). No mechanical or firmware revisions, builds or physical tests in this checkpoint.

**Single-outlet variant — ChatGPT, 2026-12-07, base `19b6b10609eb16bea3a81bec433d41f42a38dc63`:** owner confirmed independent direct-outlet controller with no selector, servo or encoder; LCD, LED and buzzer added as required components for this variant. [Variant register](../docs/Controller_Variants.md), [single-outlet handoff](../controller/single-outlet/Handover.md). Shared electrical/firmware interfaces and peripherals retained; display/LED/buzzer types, power, pin map, cutouts and behavior unapproved. Design D H021 unchanged. No CAD, firmware, builds or physical tests performed. Separate mechanical chat recommended.

**Single-outlet display correction — 2026-12-07, base `fbd021185865ecf58f34b2152eb92b8a317a6a93`:** owner clarified OLED rather than LCD; reference candidate is pictured 0.96-inch 128×64 SSD1306 I2C blue/yellow module. Earlier LCD proposal superseded; separate LED and buzzer retained. See [current single-outlet specifications](../controller/single-outlet/Current_Specifications.md). No electrical or CAD changes.

**D006 R13 T60 trial — ChatGPT, 2026-12-07, base `0bb9f5d4b320d00421e24e4a30acda35547943dc`:** owner-reported servo insertion obstruction at installed encoder gear. [Separate mechanical trial](../controller/mechanical/trials/D006_R13/README.md) with reduced non-geared barrel, removed recess skirt and self-supporting 60° collar taper. Local STL digital checks passed; committed source, export instructions and pending physical fit. H021/v7.2d remains baseline; no firmware, gear ratio, hydraulic interface or GPIO changes. See controller handoff before further servo/encoder assembly.

**Servo/encoder redesign direction — ChatGPT, 2026-12-07, base `acd60a76f5bc59839629eecb2502effc4a05e53a`:** owner reports interference and difficult service, relaxes existing enclosure constraint. [Concept study](../controller/mechanical/studies/Servo_Encoder_Redesign/README.md) proposes independent servo saddle/retractable encoder cartridge, larger 1:1 gears and removable PCB bridge. H021 remains baseline; no released geometry or firmware altered. Candidate gear ratio and new enclosure dimensions not approved; coordinate calibration and electrical/packaging owners before implementation. Study CSG only, no physical or printable-part validation.

**Servo/encoder P01 — ChatGPT, 2026-12-07, base `e7ca4fccc378c277028f55fe350a74c2f2925332`:** approved common base architecture implemented as [standalone dry-fit prototype](../controller/mechanical/trials/Servo_Encoder_P01/README.md). Larger 1:1 gears, retractable encoder cartridge, removable PCB bridge and near-ear crossbar, screw-retained axle. Eight parts digitally rendered/sampled, no physical test. H021 unchanged; ratio -1.0 is P01 only, no production contract change. Shell and pump integration deferred. See active controller handoff.
