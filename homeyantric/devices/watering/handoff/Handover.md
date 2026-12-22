# Watering master handoff

Updated 2026-12-06 | H022 repository foundation (not a new mechanical release). Active controller CAD: Design D v7.2d / H021, exact archive imported and verified; see ../releases/H021.md. Foundation base: `6f4c7da2`. Local reconciliation: Codex, 2026-12-06, inspected `5bd906e1` after fetch.

## Current state
- Selector, servo cradle and enclosure are one ESP32 controller; external reservoir attachment is passive; weighing platform is optional wired sensor. Independent peripheral chats own their folders.
- D017 R02 mounting stem 3.40 mm; journal 4.00 mm. D019 R02 pin stem 2.35 mm (four pins). User confirmed fit; assembly dry fitted. No physical encoder or pressure qualification yet.
- ESP32-S3-WROOM-1 N16R8, hiBCTR 44-pin board, measured 25.40 mm header-row spacing. Permanent protoboard proposed with female socket rails and low-profile components underneath, antenna keepout. Clearance and mounting frame compatibility unverified.
- AS5600 four-wire I2C, DIR tied low if not already fixed high/low; verify with unpowered meter. Current candidate GPIO1/47; GPIO8/9 not recommended as shared bus. Carrier verification pending (Electronics.md). Silicone 28 AWG leads planned; soldering completion not confirmed.
- Production watering advertises outlets (default 1, range 1–4) and controls a simulated, time-limited pump. No production pump GPIO, selector integration, dosing or scheduler. Preserve the simulator, discovery and shared web UI.
- Separate Web Serial servo bench supports per-assembly calibration and stator alignment comparisons. Historical bench stators R10/R11 are not H021. Its optional GPIO driver is not evidence that an H021 pump, encoder or safety interlock has been commissioned. See [Firmware](Firmware.md) and [Integration](Integration.md).
- Reservoir adapter: owner CAD and measured neck profile imported; V2.1 user-confirmed fit, V3.2 integrated saddle funnel first print largely successful; local seating interference and tube insertion/retention unresolved. Original binary exports pending exact import; see [reservoir handoff](../peripherals/reservoir-adapter/Handover.md).
- Weighing platform: subsystem specifications, development log, handoff and OpenSCAD source are committed. W1.4 is the owner-reported successfully printed baseline with satisfactory qualitative cartridge-to-chassis friction fit; W1.4i is the active owner-approved print trial; four validated binary STL exports delivered locally (repository binary import pending). It retains the W1.4b cartridge end-shelf relief and incorporates the owner-reported successful HC02 snap-fit widths with provisional R6.5 lower radius correction. R6.5 and full chassis physical fit remain unverified. Sensor fit/retention, gauge and wire clearance, overload calibration and operational load qualification remain pending; no filled-jug use before qualification. See [weighing platform handoff](../peripherals/weighing-platform/Handover.md).

## Next actions
Owner-agreed open items are tracked in the [to-do list](TODO.md).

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

**Integrated packaging study — ChatGPT, 2026-12-07, base `672de87b366b64706bc114f245311eaa7671adc8`:** [12 layout presets](../controller/mechanical/studies/Integrated_Packaging/README.md) compare servo/encoder azimuth, relocated pump and four 3D protoboard orientations. Preferred keep-stator candidate 96.6×115.5×139 nominal, portrait tray and power reserve; requires new compact mounts and actual component/clearance verification. No release, shell, hydraulic or firmware changes; P01 retained. See controller handoff.

**Latest mechanical direction — compact axial separation, ChatGPT, 2026-12-07, base `1d9251364bfa457cb93e0143b5afab03c1f2b8c5`:** owner proposes longer horn/rotor stack and smaller gears to approach original 93×62×149 shell. [Study brief](../controller/mechanical/studies/Compact_Axial_Separation/README.md) records proposed 20:20 module1.0 Ø22 gear pair and separated disc/PCB elevations; no new CAD or physical tests. Next evaluate axial fit and rerun 3D packaging. H021 remains released baseline; P01 and integrated study retained. No shared interface change.

**C01 compact axial study — ChatGPT, 2026-12-07, base `2d733b9d85cf2f34864c2f19433ae330c6bfbbc9`:** [geometry and packaging results](../controller/mechanical/studies/Compact_Axial_Separation/C01_Study.md) implement +5 mm shaft/servo elevation, Ø22 gears and separate flange/neck. Nominal mechanical envelope near original shell; integrated compact portrait candidate118.013×63.024×145 (unmeasured electronics reserve). Full part renders and sampled gear check only; fastening and compact mounts/actual fit pending. H021 and P01 preserved; no firmware, hydraulic or released shell change.

**C01 dry-fit print trial — ChatGPT, 2026-12-07, base `885939525be3f8f3ec25826b16a8f77e5097b68f`:** [nine-part trial](../controller/mechanical/trials/C01_Dry_Fit/README.md) includes actual common base/pump collar, removable near ear bridge and encoder cartridge. Encoder105°, third independent mount proposed M3×12 countersunk. Mesh and sampled overlap checks passed, hardware/strength/physical fit pending. Owner received print ZIP; source and export script committed. No release or firmware changes; shell off and unpowered fit only.

**C02 integrated mount trial — ChatGPT, 2026-12-08, base `d6e502d02354423695e60e02bdcbf4d69e79202c`:** owner-approved [C02 trial](../controller/mechanical/trials/C02_Dry_Fit/README.md) integrates servo ear and encoder carrier, strengthens broken flange junction, adds concave Ø22 relief and +0.5 mm bridge/magnet elevation. Three replacement STL meshes and nominal sampled service checks passed; physical validation pending. No release, firmware, hydraulic or shared interface change.

**C02a carrier clearance trial — ChatGPT, 2026-12-08, base `38b6f9b57b72ad7067bb257ccebbfdff2c0d7898`:** [C02a](../controller/mechanical/trials/C02a_Dry_Fit/README.md) adds 45-degree inner flange chamfer for nominal 1 mm vertical tooth clearance. Only carrier reprint; no released or shared interface change. Digital mesh and sampled insertion checks passed, physical fit pending.

**C02b adapter fastening trial — ChatGPT, 2026-12-08, base `6510ce4d820a28e0287e236bb8f618b01646af13`:** owner confirmed disc M3 threads, requests one-piece flare. [C02b trial](../controller/mechanical/trials/C02b_Dry_Fit/README.md) reverses screws and provides radial tool access without drilling gear. Digital mesh/nominal tool envelope checks passed; structural and physical fastening qualification pending. No released or shared interface change.

**C02c axial fastener bench trial — ChatGPT, 2026-12-08, base `7087bef82049cdc74dfd47cfd53497fd00fbecac`:** [C02c](../controller/mechanical/trials/C02c_Dry_Fit/README.md) implements owner axial through-screw concept and enlarged conical lower hub. Printed body mesh and sampled envelope checks passed, but PCB/screw tangency and ~0.1 mm root ligament block integration; bench fit only. No released or shared interface change.

**C02d packaging study — ChatGPT, 2026-12-08, base `7cc20d9f61f9b7e2b27fc8da746a463b149f73fb`:** [23T plan comparison](../controller/mechanical/studies/C02d_Packaging/README.md) shortens right rail conceptually and retains clamp holes. Candidate shell-aligned PCB reduces nominal wall Y to36; no final enclosure, solid redesign or shared interface changes. Physical/3D validation pending.

**C02d orientation study authorized — ChatGPT, 2026-12-08, base `bdeea820ac175f019eed04bcd5d9f619a3150e19`:** [brief](../controller/mechanical/studies/C02d_Orientation/BRIEF.md) records owner proposal for shell-aligned rails/servo and rightward encoder shift. No released/shared interface change. Numerical and geometry study to follow separately.

**C02d orientation results — ChatGPT, 2026-12-08, base `cdf4171607f4bdd918d5a01af38a9f0a365b5f97`:** [45-case screen](../controller/mechanical/studies/C02d_Orientation/README.md) favors encoder100° and shell-aligned rails/PCB with existing servo42°; 180° alternate at width cost. Numerical hardware envelopes only; no printable solid, released geometry or shared interface change.

**C02d enclosure comparison — ChatGPT, 2026-12-08, base `09f6149c226d8a9144108d9b7ebd1d6bf582abb3`:** [45-case estimates](../controller/mechanical/studies/C02d_Orientation/Enclosure_Dimensions.md) favor 100/42 at ~118×66×145 nominal with compact electronics reserve. No final enclosure geometry or shared interface changes.

**C02d dry-fit trial — ChatGPT, 2026-12-08, base `f9465e59c55a66a5ac7820f48f48b546e5e63979`:** [four replacement parts](../controller/mechanical/trials/C02d_Dry_Fit/README.md) implement 23T gears, encoder100° with shell-aligned rails/PCB, Ø19 axial-screw neck and retained servo42°. Full meshes and sampled gear/service checks completed, real hardware/strength/physical validation pending. No release, firmware or shared interface change.

**C02e base refinement — ChatGPT, 2026-12-08, base `0569f3a20b70c99fb90791ea3b871ebe88771fe4`:** [C02e](../controller/mechanical/trials/C02e_Dry_Fit/README.md) reduces left support projection by2.2425mm, rounds enclosure fastening lugs R1.5. Base-only dry-fit trial; no release/shared interface changes. Digital mesh checked, physical qualification pending.

**C02f mechanical dry-fit refinement — ChatGPT, 2026-12-08, base `7991bdc42edd4ec59ce78067227beb79b776b604`:** [C02f trial](../controller/mechanical/trials/C02f_Dry_Fit/README.md) responds to owner physical fit feedback with restored rib slots, reinforced base, reduced hydraulic screw-tip relief and relocated left clamp/carrier slot. Base/carrier render and sampled sections checked, actual fit and strength pending; candidate brass axle screw to avoid ferromagnetic interference, sensor field untested. No release/shared interface change.

**Fastener constraint — ChatGPT, 2026-12-08, base `139262eb887be0f877f333b2048e003df44c66a8`:** owner has standard M3/M2.5 socket-head cap screws only. Next mechanical trial must replace C02f's lowered selector and axle countersinks with socket-head-compatible geometry and verify other head envelopes. Original manufacturer-specific and existing hydraulic fasteners retained. No CAD or release change in this documentation checkpoint.

**C02g fastener compatibility trial — ChatGPT, 2026-12-08, base `5ded8f31e434a679a54920e75e26e7ae631a0023`:** [C02g](../controller/mechanical/trials/C02g_Dry_Fit/README.md) replaces countersunk seats for owner standard socket-head screws, revises base/carrier/axle only, preserves gear/rotor/magnet interfaces. Full meshes and sampled head-clearance checks completed; physical, strength and magnetic qualification pending. No release or shared interface changes.

**C02h axle fit refinement — ChatGPT, 2026-12-08, base `9d7ea74ff0a270ba110ae00c756a6c02bc730ddf`:** [C02h](../controller/mechanical/trials/C02h_Dry_Fit/README.md) adds screwdriver slot and two diameter fit candidates in response to physical assembly difficulty. Axle-only revision; both meshes validated digitally, torque and physical fit pending. No shared interface or release changes.

**C02j axle slot refinement — ChatGPT, 2026-12-08, base `14ac20562e7916e7f78094802f02f1947123056d`:** [C02j](../controller/mechanical/trials/C02j_Dry_Fit/README.md) implements clarified wider slot1.3 and depth0.6, pilot2.4, two journal fit variants. Both meshes checked; physical strength and fit pending. No release/shared interface change.

**2026-12-09 — actuator mutual exclusion (ChatGPT, base `be4b273b0dad7f831305e9d8aac2ae0ab3b40e73`):** owner confirmed pump and servo never run simultaneously. [Shared requirement](../docs/Interface_Specifications.md#actuator-mutual-exclusion--2026-12-09) and [power sizing notes](../controller/electronics/Current_Specifications.md#2026-12-09--mutually-exclusive-actuator-operation). Servo holding behavior and actual peak currents pending; 5 V/3 A USB-C supply remains a candidate. No firmware implementation, CAD change or physical interlock test.

**Weighing platform status reconciliation — ChatGPT, 2026-12-11, base `b67bbac7b6e91b4a200917e26e5c7216f24533e2`:** corrected obsolete master-handoff import status against the committed [subsystem specifications](../peripherals/weighing-platform/Current_Specifications.md), [development log](../peripherals/weighing-platform/Development_Log.md) and [W1.4a CAD](../peripherals/weighing-platform/cad/Weighing_Platform_W1.4a.scad). W1.4 physical print and qualitative fit are owner-reported; W1.4a remains CAD-only pending explicit owner approval. Prior interrupted loaded-clearance/insertion checks are not recorded as passed. W1.4 binary export import remains pending per subsystem record. No new CAD, STL, physical tests, firmware or shared-interface changes in this checkpoint.

**WT1 weighing diagnostic — Claude, 2026-12-12, base `3ebbd722`:** [standalone HX711 lab](../../../labs/watering/weight-test/README.md) with Web Serial dashboard and guided calibration, for the optional platform. Compiled and simulated only; awaiting operator approval to flash. No production firmware, RPC, discovery, GPIO release or shared interface change.

**C02k three-outlet mechanical trial — ChatGPT, 2026-12-15, base `7a83ea8b07bca2958e6f9182481c547675900a0a`:** [C02k](../controller/mechanical/trials/C02k_3_Outlet/README.md) supplies eleven printable functional-core components using C02j and a three-outlet H021-derived stator/cover. All meshes validated digitally and sampled deleted/retained port sections checked. Enclosure not finalized; hydraulic, physical and calibration validation pending. No release or shared interface changes.

**USB-C breakout candidate — ChatGPT, 2026-12-19, base `9b55d77eff9f113802bc6f2f293246bf3f8d65e6`:** owner requests three instances. [Component record and reference CAD](../docs/components/USB_C_Breakout_6pin/README.md) added; actual width caliper-confirmed, remaining dimensions listing/photo-derived or provisional. Scale and power roles not qualified. W2.9 mechanical concept tracked independently on weighing platform review branch; no released mechanical, electrical or firmware changes.

**Electronics naming — ChatGPT, 2026-12-20, base `35439ec79784d00894a0155f88cafc89c3825b72`:** owner approved PB/HA/FA descriptive implementation identifiers. [Policy](../controller/electronics/Design_Versioning.md), [registry](../controller/electronics/Design_Registry.json), [electronics handoff](Electronics.md). The current physical build is PB-PPD-R01 (legacy L001 R01); manufactured PCB reviews remain separate. No design, geometry, firmware, shared interface or qualification change.

**Electronics filename migration — ChatGPT, 2026-12-20, base `4977f3b641bbb52575b91683f98f49b5348df699`:** [active filenames and migration register](../controller/electronics/Naming_Migration.md). PB-PPD-R01 remains the active physical protoboard. Existing circuit, board and implementation revisions preserved; no physical qualification or production interface change. Independently migrated PCB review branches remain unmerged.

**W1.5 CAD review branch — 2026-12-11:** owner-directed asymmetric chassis, longitudinal register relaxation, floorward sensor offset and wire storage implemented for review; W1.4i remains approved print trial. See subsystem handoff. No STL approval for W1.5.

**W1.5b approved print export — 2026-12-11:** owner approved sculpted chassis on review branch; four validated local STL exports delivered. See [subsystem handoff](../peripherals/weighing-platform/Handover.md). Main remains W1.4i; W1.5b physical fit, wire retention and load qualification pending.

## W2.0 two-layer chassis CAD review — 2026-12-16
ChatGPT; base `2612b89403840c00e15b04b4758d1d447460bd0e`. [Source](../peripherals/weighing-platform/cad/Weighing_Platform_W2.0.scad). Owner changed reservoir and approved two-layer weighing chassis architecture; new W2.0 CAD review only, STL withheld. See subsystem handoff; prior print trials remain preserved. No main, controller, firmware or shared interface change.

## W2.1 complete perimeter wiring CAD review — 2026-12-16
ChatGPT; base `613780e5fb6ddcb5c8efe4e3b0ead2292463875e`. [Source](../peripherals/weighing-platform/cad/Weighing_Platform_W2.1.scad). Owner approved fourth covered wiring channel for WT1 sensor bridge. W2.1 CAD review only; see subsystem handoff. No main or shared interface change, no STL.

## W2.2 lightweight modular upper CAD review — 2026-12-16
ChatGPT; base `bb7ce48bb8e44c662677477edf5735bfe7f5644b`. [Source](../peripherals/weighing-platform/cad/Weighing_Platform_W2.2.scad). Owner approved lightweight modular mushroom-cap revision and outward HX711 cable exit. W2.2 CAD review only; see subsystem handoff. No STL, main or shared interface change.

## W2.3 consolidated covers CAD review — 2026-12-16
ChatGPT; base `9b6540ec1b465d4c5d58099ac132103530a973ea`. [Source](../peripherals/weighing-platform/cad/Weighing_Platform_W2.3.scad). Owner approved doubled wire caps and integrated HX711 wings; cancelled cable change. CAD review only; see subsystem handoff. No STL or shared interface change.

## W2.3 approved print export — 2026-12-16
ChatGPT; base `148c7eb0d123e92656acb9e43cacb00519f97185`. [Print record](../peripherals/weighing-platform/W2.3_Print_Record.md). Owner-authorized W2.3 STL export and combined/split layouts completed. CAD unchanged; see subsystem print record. Main unchanged; physical qualification pending.

## W2.4 CAD review — 2026-12-17
ChatGPT; base `b8df88231169b9a4100808350d3b8b840858c01f`. Owner-approved corrected 122×185 base, open-top HX cable slot and thicker relaxed covers. [W2.4](../peripherals/weighing-platform/cad/Weighing_Platform_W2.4.scad); see subsystem record for validation and pending physical gates. No STL, main or shared-interface change.

## W2.5 CAD review — 2026-12-17
ChatGPT; base `4ded9c80f7f6c459b7f6de61b701e498b57f4995`. Owner-requested through-slot sensor wiring and dual-diameter rounded cable saddle. [W2.5](../peripherals/weighing-platform/cad/Weighing_Platform_W2.5.scad); see subsystem record. CAD only; physical/load validation pending, no STL or shared-interface change.

## W2.6 CAD review — 2026-12-17
ChatGPT; base `5f0d70ccfab285673e66a0ad2a104d526e61aaa7`. [W2.6](../peripherals/weighing-platform/cad/Weighing_Platform_W2.6.scad) narrows and aligns sensor wire slots and rounds their ends with edge breaks; see subsystem record for checks and pending verification. No STL or shared interface change.

## W2.7 CAD review — 2026-12-17
ChatGPT; base `f092c7a11a56ffe854de4c0b3311a7f6e2a07701`. Owner-measured 0.66mm individual sensor wires; [W2.7](../peripherals/weighing-platform/cad/Weighing_Platform_W2.7.scad) implements 1.5mm slots and rounded vertical mouth corners. See subsystem record. CAD only; no STL or shared interface change.

## W2.7 approved print export — 2026-12-17
ChatGPT; base `8bda8e0bdedf0f46dbebcbc637469a11318ebdf2`. Owner authorized [STL export](../peripherals/weighing-platform/W2.7_Print_Record.md). Individual and compact/split layouts digitally verified; binaries delivered locally, physical/slicer qualification and repository binary import pending. CAD and main unchanged.

## W2.8 cable clearance — 2026-12-18
ChatGPT; base `57bf3e7d4a12c17262e9acf871122f4453a41c9c`. Owner reports W2.7 printed well, removed cable-side mushroom post for routing, and approves deletion in [W2.8](../peripherals/weighing-platform/cad/Weighing_Platform_W2.8.scad). CAD-only removal of one post and socket; two affected meshes checked, three remaining latches unchanged. Physical cover retention/load qualification pending; no STL, main or shared interface change.

## L01 integrated lid / controller enclosure study — 2026-12-16
ChatGPT; base `45b7768c6921eb38845aada27bb78342cdec252f`. [Study](../peripherals/reservoir-adapter/studies/Integrated_Lid_L01/README.md). Owner approved cross-tank, +Y-down C02k mounting, bottomless hood, top display and integrated double-lip reservoir lid; L01 CAD-only provisional. Existing hydraulic clocking preserved; future full valve reprint may consider −12° (30/150/270), subject to coordinated passage/marks/calibration review. No release, shared hydraulic or firmware change. See study record for dimensions, limitations and validation.

## L02 packaging inputs — 2026-12-17
Owner confirmed reservoir -> pump -> YF-S401 candidate -> selector -> plant and approved provisional electronics bay 80x60 mounting area, 35 internal depth plus 3 cap, 70x50 board target. See [study record](../peripherals/reservoir-adapter/studies/Integrated_Lid_L01/README.md). L01 direct dip-tube-to-selector geometry invalid; collar relocation and complete routing pending. Preserve current valve clocking; reconsider future -12 degree candidate only on actual routing evidence. Connector, power supply and full assembly fit remain unverified. Documentation only; no released interface or CAD change.

## 2026-12-17 — corrected reservoir dimensions (owner)

Owner corrects base exterior to 185 long × 122 wide mm (previous 178×122); top reported 220 long ×155 wide, wall thickness 2.4 mm. Treat top as exterior provisionally pending confirmation of measurement datum/rim profile; if exterior and uniform thickness, nominal top interior 215.2×150.2. Supersedes L01 assumed 231×166 and wall1.5; top length and width both 11 mm smaller. With unchanged provisional 3 mm radial lid extension, overall lid would be 226×161; not a finalized geometry. Corner radii, actual lip shape, taper and loaded wall profile remain unverified. Existing 163 mm L01 hood already exceeds corrected 155 mm tank width before electronics/hydraulic redesign; evaluate dry-side overhang and stability, actual refill clearance, skirt-to-collar spacing and wall support in L02. Preserve original CAD, no STL, no print or load validation. W2 base correction separately recorded in b8df88231169b9a4100808350d3b8b840858c01f; no W2 or main changes in this checkpoint.

## L02-T01 rim fit coupon — 2026-12-18
ChatGPT; base `c8bb958cc82e13b07bdd2ebd3381e9b1179e8983`. [Temporary full-rim test](../peripherals/reservoir-adapter/studies/Integrated_Lid_L01/L02-T01_Rim_Fit_Coupon.scad) uses owner-corrected top dimensions and provisional wall profile; no lid surface, funnel, equipment or retention. Validated STL delivered locally for unloaded fit; final rim, deeper skirt, hydraulic/physical/load qualification pending. See subsystem notes. No main, W2 or shared-interface change.

## L02-T02 chamfered rim fit coupon — 2026-12-18
ChatGPT; base `134e688234e60b5fa1b0ff1e2f5249a4ff0b5bd0`. Owner approves full-perimeter lead-in and exterior chamfers on [temporary rim test](../peripherals/reservoir-adapter/studies/Integrated_Lid_L01/L02-T02_Chamfered_Rim_Fit_Coupon.scad); nominal seating interface unchanged. Digitally validated print export delivered locally; physical fit pending. No final lid, main, W2 or shared interface change.

## L02-T03 R25 rim fit coupon — 2026-12-18

Owner approved nominal top exterior R25 (photo-supported estimate, not precision measurement), inner R22.6 assuming uniform 2.4 wall; bottom R20 unchanged. T02 geometry retained except rim_r=25; top 220×155, envelope 226×161×12, 0.5 clearance per face, 10 mm skirts and all chamfers retained. Source: `studies/Integrated_Lid_L01/L02-T03_R25_Rim_Fit_Coupon.scad`. Local OpenSCAD export and binary mesh check: 3200 triangles, watertight, consistent winding, one component, positive volume 38305.158 mm³, Zmin0. STL SHA256 c72329f1642090f372ee0bba04f8897ae514ba4ca67fbf810d76225db9e3316c. Binary import pending. Physical fit, taper, slicer and load qualification pending; no final lid or shared interface changes.


## C02k EC T01 electronics carrier fit coupon — 2026-12-21

ChatGPT; base `039dd91bc06dee647e0f7b46162f56b1925e86de`. Owner directs provisional 95×70 end face from compact C02k (not stale L01 hood) and confirms actual populated PB-PPD-R02 dimensions. [Coupon record](../controller/mechanical/trials/C02k_Enclosure_EC_T01/README.md) supersedes the provisional 35+3 electronics depth with updated 46+3 target. PETG and sacrificial PLA meshes checked digitally; slicer, physical fit, release and full controller/lid clearance pending. No released interfaces, hydraulic geometry or firmware changed.

**EC P01 side-mounted PCB study — 2026-12-21:** [Study](../controller/mechanical/studies/EC_P01_Side_Board/README.md) follows owner photos, four mounting holes down (+X), USB dryward, estimated 133×102×95 envelope. Alternate to EC T01 cap and L01 +Y-down; no final lid or electrical/hydraulic interface change. Actual fit pending. Base `d7627c09fd4fe1dbab63c3bc21ffa19fbdfb6f58`.

**EC P02 alternate packaging — 2026-12-21:** [Study](../controller/mechanical/studies/EC_P02_Relocated_Pump/README.md) relocates pump and nests PCB per owner markup, 133×89×106 first-pass enclosure. Original four mounting axes removed in preview only; new supports and lid/routing pending. No released CAD or shared interface change. Base `65df75378bd089d654b1ba6990620c8fd47fa3d5`.

**Integrated compact redesign direction — 2026-12-22:** owner directs redesign of stator/cradle around relocated pump and fully nested PCB, targeting original proposed70 mm enclosure width. [EC P03 brief](../controller/mechanical/studies/EC_P03_Integrated_Redesign/BRIEF.md) records proposed scope, no new geometry, release or shared interface change. Coordinate new lid mount and fluid routing before freeze. Base `9352339020bac3d3702aa571c5c3690f75fc7582`.

## EC P03 compact integrated review — 2026-12-22
ChatGPT; base `5a35b6307304e88c6d752be3f15fad8368f201b4`. Owner approved shorter packaging study. EC P03 proposes rebuilt pump-side stator/cradle geometry and nested board with 111×70×121 hood (940 cm³), 120mm total bare-barb length and 1.2mm candidate side walls. CSG and preliminary projection screen passed, actual supports/flow sensor/hoses/lid/physical fit not qualified. Review branch only; original C02k/H021 preserved. See mechanical/studies/EC_P03_Integrated_Redesign/README.md under controller for details. No released interface or STL approval.

**EC P04 raised-board concept — 2026-12-22:** [Study](../controller/mechanical/studies/EC_P04_Raised_Board/README.md) explores flatter 123×70×109 hood. Estimated capacitor/MOSFET interfere with pump; 82mm wider comparison clears nominal pump overlap. Review branch only, no release or shared interface change; actual enclosure, supports and lid routing remain open. Base `ee7a7a284b2ba9cab46c8cdcc528b8a4f1b2bbc6`.

## EC P05 integrated lid packaging — 2026-12-22
Owner approved fixed reservoir coordinates (+X right/refill hatch, +Y back, +Z upper, front −Y, left −X, bottom −Z) and side-mounted protoboard long dimension parallel to Y alongside servo, USB dryward. Entire installed controller enclosure and concealed suction/discharge tubing must be strictly shorter than 161 mm in Y. [EC P05 study](../controller/mechanical/studies/EC_P05_Integrated_Lid/README.md) proposes 155 × 85.6 × 109 mm hood (axial Y × X × Z), exact P04 core reuse and provisional pump/flow/tube envelopes. Current nominal dip collar overlaps inner skirt in analytical screen; valve R12 and pressure waypoint route not bend-qualified; no release or print approval. Review branch only, main and H021/C02k unchanged.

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

## EC P11-T01 — 2026-12-22
Owner requests temporary installation base. 85.6X×147Y×9Z, 3mm deck, ten exact P11 blind boss/pilot locations, four temporary bench pads, dip hole with optional collar. Standalone SCAD and default STL digitally validated; physical dry-fit and screw/access checks pending. No full lid, print qualification or released interface change. [Study](../controller/mechanical/studies/EC_P11_Reinforced_Mounts/T01_Installation_Base/README.md).

## Fastener hole coupon T01 — 2026-12-22
Owner requests M2.5/M3 direct-threading and clearance calibration before finalizing standards. 24 labeled nominal bores, P11-T01-equivalent 6 mm blind pilots and 5 mm clearance strips. Physical results pending; existing P11 2.6 pilot/3.4 clearance unchanged. [Trial](../controller/mechanical/trials/Fastener_Hole_Coupon_T01/README.md).

## Fastener hole coupon T02 — 2026-12-22
ChatGPT; base `21eb0c0b77a7398d23028bd50bc764bb117a935d`. Owner requests a thinner, more compact coupon to reduce printing time and material. T02 retains all 24 nominal diameters (0.1 mm increments), Ø9 bosses and 6 mm blind pilot depth; 78×40×6.8 mm envelope, 2.4 mm deck/clearance thickness, 0.8 mm boss floor, 0.4 mm engraved labels. CAD volume 9682.622 mm³ (59.9% less than T01); direct OpenSCAD render and mesh checks passed. Thinner clearance plate and boss floor are for fit screening only; actual P11 mounting thickness and strength remain to be checked. Physical/slicer results pending, no finalized hole standards or released interface change. [Trial](../controller/mechanical/trials/Fastener_Hole_Coupon_T02/README.md).
