# Plant Watering System — Development Log

## H021 — 2026-12-05 — v7.2d / fit-confirmed axle and PCB pins

**Active checkpoint: supersedes H020 and older entries only for the two stem diameters, their revisions, and encoder source/assembly preview.** All other geometry remains as in H020.

- User reports printed holes undersize by approximately 0.3–0.5 mm; this is an observation, not a universal printer compensation. Fit-test pin stems 2.20, 2.30, 2.35 and axle stems 3.30, 3.40 were explored. User explicitly confirms latest diameters work and approves finalizing them, subject to future print results. Dry assembly reported fitted; encoder header pins not yet soldered. No quantitative retention, journal friction, backlash, or magnetic-field measurement yet.
- D-017 R02 (formerly R01-J400-S340): mounting stem Ø3.40 (was Ø3.50), cradle socket Ø3.60 unchanged, nominal diametral clearance 0.20. Journal Ø4.00, gear bore Ø4.30, head Ø5.50, cavity Ø5.80, overall height 10.40, all axial dimensions and head-down print pose unchanged. Do not adopt the abandoned reduced-journal variants.
- D-019 R02 ×4 (formerly R01-P235): stem Ø2.35 (was Ø2.50), length4.00; cradle sockets Ø2.60×4.20 unchanged, nominal diametral clearance0.25. Shoulder Ø3.50×1.50, head Ø5.50×1.00, total height6.50 and head-down pose unchanged.
- Active source `Design_D_v7_2d_Assembly.scad`, `lib/Design_D_v7_2d_Encoder_Hardware.scad`. Both printable modules use accepted defaults; assembly preview now places the same updated pin module at its original Z49.2 head plane instead of the legacy R01 reference pin. Other three libraries unchanged. New `axle_pins_print_set` mode exports one axle and four pins. Retain D-016 R03 gear, D-018 R02 insert, D-007 R26 cradle and all other H020 parts. No reprint needed for successful fit-test hardware.
- OpenSCAD 2021.01 full render successful for axle, pin, five-piece fit-confirmed set, and seven-piece encoder set; all watertight, consistently wound, correct connected-solid counts and print Z0. Single axle volume125.67832 mm³, bounds5.5×5.5×10.4; pin55.49975 mm³, bounds5.5×5.5×6.5. Both match the accepted test STLs in volume and bounds to numerical precision. All other supplied STLs byte-identical to H020 except updated seven-piece combined set. Full assembly CSG compiles without warnings; not a new full assembly interference or strength test.
- Next: solder AS5600 header, check gear freedom and endplay, magnetic field status/AGC and raw angle readings; use servo commands for powered positioning with pump disabled. Calibrate physical outlets in both directions and verify gear backlash, rotor key play and wrap. Bond stationary axle stem only to cradle and keep adhesive out of journal; retain magnet and insert without binding axle. No pressure qualification implied. Revisit stem diameters only if future prints show a fit problem.

## Historical checkpoints (retained for traceability; superseded where stated above)

## H020 — 2026-12-05 — v7.2c / encoder gear R03 and magnet insert R02

- User reports the Ø4.0 axle journal / Ø4.3 gear bore fit seemed too tight despite the nominal 0.30 mm diametral clearance; will retry. User approves the larger insert and matching gear recess only. Actual diameters and friction not measured. Retain bore Ø4.30, journal Ø4.00, head Ø5.50 / cavity Ø5.80 and stem Ø3.50 / cradle socket Ø3.60. Do not reduce bore or revise axle pending physical retest.
- D-016 R03: enlarge only the top insert seating recess from Ø6.20 to Ø7.70, maintaining its 2.00 mm depth (local Z6.1–8.1, assembly Z41.5–43.5). D-018 R02: OD6.05→7.55; maintain Ø4.10 × 2.00 magnet pocket, 0.60 floor, 2.60 height and 0.15 nominal diametral seating clearance. Radial support on Ø5.80 cavity increases from 0.125 to 0.875 mm (7×); nominal annular contact area increases from 2.327 to 18.349 mm² (7.89×). Existing axial clearance above axle head 0.20, insert base Z41.5, magnet top Z44.08, estimated sensing gap 1.12 unchanged. Tooth profile, gear OD17.6, module0.8, 20 teeth, hub Ø8, centre spacing19.2 and encoder ratio −1.4 unchanged. D-017 R01 axle, D-019 R01 pins, D-007 R26 cradle and all remaining part revisions retained.
- New active assembly `Design_D_v7_2c_Assembly.scad` uses `lib/Design_D_v7_2c_Encoder_Hardware.scad`; the other three libraries are unchanged. New `gear_insert_print_set` mode places only revised parts on the bed; updated `encoder_print_set` includes all seven encoder pieces. Original print orientations retained. Standalone encoder library can also generate both sets. H019 archive retains prior geometry and STLs.
- OpenSCAD 2021.01 full renders through assembly wrapper successful for D016 and D018 (1.448 s / 0.115 s). Each mesh single connected, watertight and consistently wound, at print Z0 within 1e-5 mm. Gear volume 637.865 mm³ vs 670.593, unchanged bounds; insert volume 89.932 mm³ vs 48.303, bounds7.55×7.55×2.60. Sampled gear sections confirm unchanged external profile and Ø5.8 head cavity / Ø4.3 journal bore, enlarged Ø7.7 recess only across original 2 mm seat depth. Insert sections confirm Ø4.1 pocket. Local assembled gear/insert, gear/axle, and insert/axle Boolean intersections all empty (no volumetric overlap). Assembly CSG compiled without warnings; full assembly interference, strength, slicer and physical fit unverified. Combined two-part and seven-part STLs validated watertight with two and seven separate solids respectively.
- Print only `STL/D016_D018_R03_R02_Print_Set.stl` to replace gear and insert. Dry-fit gear on unbonded axle; if tight, measure actual journal/bore and inspect for first-layer bulge or debris before revising diameter. Ensure axle rotates freely relative to gear, seat insert against shoulder and verify it does not rub axle head. Bond axle stem to cradle only; bond insert to gear without adhesive entering the journal/head cavity. Check magnet polarity, magnetic field, endplay, gear mesh and calibration before powered use. No pressure/strength qualification implied.

## H019 — 2026-12-05 — v7.2b / D-007 R26 hydraulic screw-tip relief

- User-reported dry-fit result: one upward M3 hydraulic clamping screw protrudes slightly above the R13 cover, preventing the R25 cradle from sitting flush. Actual protrusion has not been measured. Sectioning the archived R25 STL confirms that only the 45° clamp axis intersects the cradle base within print Z0–5; the other three clamp axes clear a nominal Ø3 screw.
- D-007 R26: single nominal Ø3.4 vertical cut at assembly XY (+19.79899,+19.79899), R28/45°, across base Z29–34 (print Z0–5). Cutter extends Z28.8–34.2 for clean CSG. It opens into an existing internal opening (a small notch); no nut or head counterbore. Ø3.4 is the proposed clearance diameter (0.4 mm diametral clearance). All three independent cradle mounting axes, servo/encoder/pump/shell interfaces and remaining geometry retained. No change to selector cover, frame, stator, or hydraulic screw length specification.
- Active entry point `Design_D_v7_2b_Assembly.scad` wraps the unchanged native `study_cradle()` module with this single difference operation. Assembly, exploded and D007 print outputs use R26. Four libraries unchanged. R25 and the old four-part print set remain in H018 archive, not the current print folder.
- OpenSCAD full render 23.775 s: simple CGAL solid; STL single connected, watertight, consistent winding; volume 21223.1505 mm³ (R25 21266.4331; removed 43.2826 mm³), bounds unchanged 87.7908 × 57.5239 × 32.25 mm, print Z0. Cross-sections at print Z0.05,1,2.5,4.99 show zero overlap with nominal Ø3 screw; sampled sections at Z5.01,8,15,30 unchanged. No full load or physical validation performed.
- Print `STL/D007_R26_Servo_Cradle.stl` only if replacing existing R25; all other part revisions unchanged. Existing R25 can alternatively be carefully relieved locally after removal from selector. Confirm actual protrusion, thread engagement and flush seating by dry fit; do not let the cradle load or disturb the hydraulic clamp screws. No pressure qualification implied.

## H018 — 2026-12-04 — Design D v7.2a OpenSCAD migration

**Status: native source coverage complete; prototype CAD port, physical fit and pressure qualification pending.** User requested transition away from 3ds Max. Supersedes H017 only in CAD workflow and additional source availability. All H017 mechanical dimensions, revisions, print orientations, keyed alignment, and fastener architecture remain unchanged. v7.1f MaxScript is historical reference, not required to build the new model. No new component revision assigned for a geometry-preserving port; exact mesh equivalence to original MaxScript parts is not established because original meshes are unavailable. No physical retesting occurred.

- Entry point: `Design_D_v7_2a_Assembly.scad` with four native SCAD libraries in `lib/`. Preserve this directory structure. The first three libraries are byte-identical H017 sources; `Design_D_v7_2a_Remaining_Parts.scad` ports five remaining components from exact v7.1f builders.
- D-005 R02 washer: closed 96-segment revolved profile, roof angle 60° (55–70° source range), two guide tabs and four Ø8.5 × 2 spring posts; retains outer Ø40, bore Ø12.4, 6 mm plate height. New volume 6329.728 mm³, historic v7.0t R02 6329.75 mm³.
- D-012/013 R03 caps and D-014 R03 sleeve: original 93 × 62 cross-section, rounded corners, 143 mm sleeve length and 3 mm outer end plates, 149 mm overall length. Preserve screw pilots/clearances, lips, reinforcing strips, dry-cap PCB standoffs and control ledges. v7.0t enclosure was narrower R02, so its volumes are not an equivalence reference for R03.
- D-015 R01 electronics frame: original sampled base and rail profiles and countersunk/counterbored clearance paths (cylindrical counterbores as implemented in MaxScript), original operating-pose transform and print pose. Port volume 2705.374 mm³ vs logged R01 2705.37.
- 15 component types, 18 physical printed pieces (four D-019 pins). All individual supplied meshes single connected watertight consistently wound solids at Z0. Five new parts full rendered; nine existing parts independently regenerated through assembly wrapper and compared by volume/bounds; D-001 fresh full render timed out, original H017 validated STL retained. Reuse exact H017 STL files for all ten existing component types, irrespective of regenerated comparison. Whole assembled CSG compiles with no warnings; no full assembly Boolean interference or load analysis performed.
- Assembly logical angle (0–240°) moves rotor/horn at 162° minus logical angle and encoder at external ratio −1.4 relative to horn; 1 mm adjustable rotor/washer lift is a visualization, not physics. Default logical120°, zero lift. Physical calibration still required. `show_shell`, `show_hardware` and component visibility toggles; `part` selects print-ready single component or exploded/assembly view. Shell/caps/control remain prototype fit pending and may require later changes for hardware/cabling; no electrical/hydraulic redesign.
- Preserve v7.1z source, existing H017 print set and encoder hardware. Print new components only if needed; do not reprint previous versions solely because CAD platform changed. Follow H017 print/assembly notes. Verify dry-fit shell/pump/tube/PCB/servo access, keyed seats, axial freedom, spring preload, screw engagement, physical leakage/pressure and safe firmware before unattended operation.


Updated 2026-12-04. New entries below supersede earlier open action list where appropriate.

Initial reconstruction: 2026-11-29. Historical entries are approximate sequence, not verified dated events. Update after each design revision or physical test.

## H017 — 2026-12-04 — v7.1z keyed selector assembly (active)

**User-approved registration layout; prototype dry-fit release only.** Supersedes H016 where stated. No physical fit, pressure, or strength qualification. Full-assembly MaxScript v7.1f remains historical.

| Part | Active revision | Action |
|---|---|---|
| D-001 stator | R13 | Reprint |
| D-002 frame | R09 | Reprint |
| D-004 cover | R13 | Reprint |
| D-007 cradle | R25 | Unchanged; reuse if printed |

All other H016 component revisions and interfaces retained. Rotor R09, horn R12, thrust washer R02, shell/caps R03, control frame R01 and encoder hardware unchanged.

- Lower registration: reject v7.1x integral stator collars (hydraulic face must print flat). v7.1y approved two integral downward frame bumps at assembly XY (-23.5,-12) and (25.2,10.2), diameters 2 and 3, height 1.5, 0.25 tip lead-in. Stator blind holes Ø2.2/3.2, depth 2.0; 0.20 diametral and 0.50 axial clearance. Local stator pads Ø5/6 full thickness, frame pads taper into rim above Z3. Minimum nominal hole-to-gasket wall 1.24/1.54. Asymmetric positions and diameters prevent 90/180/270 degree misassembly in lower study Boolean checks. Remove debris from holes before assembly. Stator Z0 sealing face remains flat and bed-down; frame Z25 bed-down, bumps printed last. No separate locating pins.
- Upper interface: original four downward cover collars, 3 × Ø7.8 and one Ø7.0 at 45 degrees. Matching frame counterbores Ø8.1/7.3, depth 2.05 (was 1.55), collar height 1.50; axial clearance 0.55 and diametral clearance 0.30. A standard collar cannot enter the smaller recess nominally. All three captive frame hex pockets AF5.7 depth 3.0 (was 2.5); blind bore bottom remains Z17.5, cover/cradle mounting planes and screws unchanged. Hydraulic clamp nut-bearing thickness 2.7 retained; actual local strength untested. Do not force misaligned parts together. Remove all substantial support remnants.
- R13 stator: complete source-derived OpenSCAD port of v7.1f rdMakeStator, not the v7.1y simplified reference plate. Original 417-point outer perimeter verified exactly against rotated MaxScript coordinates. Original 8 mm plate, six integrated barb cone pairs (Z-18 tip; Ø6.5 tip, Ø7.8 ridge, Ø9 root), central Ø5/Ø5.5 stepped inlet, five 144-ray/10-layer swept funnels (PCD28, endpoint ±3°, intermediate ±7.5°, depth 8), Ø5 barb bores, angles and 42° packaging rotation retained; pump Ø34.9 aperture, three ramped retention tabs, two side pilots and four Ø6×3.2 clamp head recesses retained. Only added pads and blind locating holes intended. Original R12 STL unavailable, so exact mesh equivalence not established. Cross-sectional slices at print Z0.1,7.9,8.1,14.5,17.9 confirm six open port loops and six barbs. Reconstructed baseline from logged v7.0t Boolean volumes 20368.81 mm³; calculated pad/hole net change +209.97, predicted 20578.78, actual 20579.01 (difference 0.23 mm³). This supports source fidelity, not proof of identical mesh or pressure performance.
- Render/mesh: stator 20579.01, frame 24841.92, cover 9041.86, cradle 21266.43 mm³, all single watertight consistently wound solids. Frame/cover taken from identical v7.1y geometry and rotated into established print poses. Cradle STL copied byte-for-byte from H016. Combined four disconnected solids, print bounds 152.21×120.52×32.25, 8 mm nominal separation by bounding box. Full upper-interface and complete assembly Boolean tests remain pending; actual tube/barb, shell, pump, screwdriver and registration fit unverified. Do not claim pressure qualification. 
- Source: `Design_D_v7_1z_Keyed_Selector_Assembly.scad`; use stator_print/frame_print/cover_print/cradle_print modes. `stator_reference` is a simplified non-printable plate for collision checks only. Four-part set `D001_D002_D004_D007_R13_R09_R13_R25_Print_Set.stl`. Prior H016 33.5 mm nominal hydraulic clamp and M3×14 independent cradle fasteners retained; measure actual stack and thread engagement. 

### Next actions
1. Inspect slicer and clean registration holes and recesses; trial fit coupons if needed. Keep stator sealing face flat, with no protrusions. Dry-fit frame to stator, confirm both bumps seat without affecting gasket contact. Verify cover only seats in correct orientation, never force it. Verify independent clamping nuts and screw tips remain below Z29. 
2. Fit R25 cradle with its three independent screws. Verify spring preload unchanged, rotor free 1 mm axial travel, gear insertion and actual tubing/shell clearance. Calibrate actual outlet positions against encoder; mechanical keys prevent gross assembly rotations but do not eliminate backlash. 
3. Check hydraulic leakage, pressure, torque, creep, flow, siphon and control safety under supervision before unattended operation. Record measured results in Development_Log.

## Historical H016 — 2026-12-04 — v7.1w independent selector assembly (superseded where H017 differs)

**Status: user-approved layout; coordinated fit-test print release, not pressure/load qualified.** This section supersedes H015 mounting-study instructions and conflicting older tables. The full v7.1f MaxScript remains a historical full-assembly baseline; it is not synchronized to these parts.

| Part | Current revision | Action |
|---|---|---|
| D-001 stator | R12 | Reuse |
| D-002 selector frame | R08 | Reprint |
| D-003 rotor | R09 | Reuse latest prototype |
| D-004 selector cover | R12 | Reprint |
| D-005 thrust washer | R02 | Reuse |
| D-006 horn adapter | R12 | Reuse latest prototype |
| D-007 servo cradle | R25 | Reprint |
| D-012/013 caps; D-014 shell | R03 | Retain; defer final print pending fit |
| D-015 control frame | R01 | Retain |
| D-016 gear / D-017 axle / D-018 insert / D-019 pins | R02 / R01 / R01 / R01 | Retain |

- Independent hydraulic clamping: four original axes R28 at 45/135/225/315 degrees, clearance Ø3.8, original stator head recess and Z−4.8 under-head seat. Four cover-top hex pockets AF5.7 ×2.8 deep, floor Z26.2; measured nut AF5.4 ×2.33 nominal top Z28.53. No protrusions above Z29. M3 clamp screw nominal under-head length 33.5 (tip Z28.7; 0.17 past nominal nut, 0.30 below Z29); theoretical acceptable length 33.33–33.80 for the nominal stack, before thread-tip chamfer and tolerances. Measure actual dry stack and trim/deburr existing M3×45 or replacement longer screws; do not use untrimmed M3×35. Check usable thread engagement and tip recess; do not force the clamp.
- The approved v7.1v study left only 1.2 mm under each clamp nut. v7.1f source explicitly requires 2.5 mm minimum nut-bearing thickness. v7.1w adds four cover collars Ø7.8 extending 1.5 below Z25 into frame counterbores Ø8.1 ×1.55; nominal bearing thickness 2.7, diametral clearance 0.30, axial clearance 0.05. Ø10 local frame reinforcement Z20–25 around original clamp axes. Check collar seating and flat cover contact; strength/creep not validated. No material above Z29. Spring posts Ø8.5 ×2 and PCD25 retained.
- Independent cradle mounting axes in assembly XY: M1 (−11.5,−22), M2 (23.5,−8), M3 (5,24). Ø9 pads at frame Z16–25, cover Z25–29, cradle Z29–34; three frame-top AF5.7 ×2.5 hex recesses, measured nuts AF5.4 ×2.33, floor Z22.5, Ø3.4 blind bore bottom Z17.5. Cover/cradle Ø3.3 through holes. M3×14 screws under-head seat Z34; tip Z20, 2.5 nominal bottom clearance without washer. Keep all hardware clear of hydraulic chamber.
- R25: user approved v7.1v clean-sheet base: 5 mm thick, rounded closed-loop ribs nominal 6.5 wide, blend radius 1; no legacy clamp ears/holes. Continuous pump collar with lower/upper bores Ø29.2/27.8, center (44,0), unchanged stop height. Retains servo seat Z61.25, four servo nuts/holes, encoder gear access Ø18.6, negative-X shelf top Z39.8, pilot axes, PCB pitch16×16 and Ø2.60 sockets; retain Ø2.50 pins. Cradle mating plane Z29, rotor/horn and 1 mm rotor lift unchanged. Shell outside 149×62×93 unchanged.
- Source audit: v7.1v frame/cover outline matches v7.1f rotated rdCircularLoops within 0.000001 mm. Replaced approximate frame tab slot with exact rdTabbedProfile polygon at Z17–19; corrected second parking mark from 207.75° to 267.75° local (actual MaxScript rdParkAngle calculation); original hydraulic gland/cavity, vent, posts, and primary outlet mark parameters retained. No original R07/R11 STL in H015, so exact as-printed equivalence cannot be established.
- CAD validation: OpenSCAD 2021.01 rendered each part; each watertight, consistent winding, single connected solid. Volumes frame 24758.03, cover 9055.80, cradle 21266.43 mm³. R25 study STL volume matches v7.1v within 0.002 mm³. Nominal ideal rounded shell clearance at mesh vertices frame/cover ≥0.837, cradle ≥0.1495 mm (not printer tolerance). Minimum hex pocket-to-upper cavity nominal ~2.31, nearest clamp seat ~1.43 mm (planar). Ø7 vertical driver envelope Boolean against cradle and simplified installed hardware empty. Full assembly-interface Boolean timed out; nominal collar/seat radial and axial fit calculated, spring post radius envelope 16.75 within R19 cavity. Actual hardware, complete shell/PCB/servo envelopes, mating interference, strength, slicer and pressure/flow/leak checks remain open.
- Files: `Design_D_v7_1w_Independent_Selector_Assembly.scad`; individual `D002_R08_Selector_Frame.stl`, `D004_R12_Selector_Cover.stl`, `D007_R25_Servo_Cradle.stl`; combined `D002_D004_D007_R08_R12_R25_Print_Set.stl` (three independent watertight bodies, all Z0; bounds X6–128, Y3.5–133.025, Z0–32.25). Frame/cover upper faces down, cradle base down, as original print orientations. Inspect nut-pocket bridging and support needs in slicer. Do not change geometry of unchanged parts.

### H016 next actions
1. Slice/inspect all three parts; dry-fit M3 nuts and screws; measure recesses, collars and screw stack. Install three independent frame nuts before placing the cover. Assemble selector using four shortened upward M3 bolts with springs restrained, tighten evenly, verify all four nuts/screw tips below Z29 and flat mating surfaces. Check collars seat without holding the cover up.
2. Fit cradle with three separate downward M3×14 screws; verify seat, non-bottoming screws, screwdriver access with actual servo/PCB/pump, free rotor lift and rotation, shell and control frame fit. Cradle removal must not release springs or disturb seals. Check nut bearing for deformation, cracks and creep. No powered/pressurized or unattended use before mechanical and hydraulic tests.
3. Verify rotor/horn R09/R12, encoder R25 insertion/pin retention, actual sensor field and backlash, leakage, torque, siphon and flow. Record measured evidence in Development_Log and update specifications/handover.

## Historical prototype snapshot (H015; superseded by H016)
This H015 snapshot is historical; H016 above supersedes it. Older data retained for traceability. Full assembly MaxScript v7.1f remains older baseline, NOT synchronized to current SCAD parts. Study B v7.1s is not a printable release.

| Part | Latest released prototype geometry | Status |
|---|---|---|
| D-001 stator | R12 | Reuse v7.0t |
| D-002 frame | R07 | Reuse; study B changes unapproved |
| D-003 rotor | R09 | v7.1o continuous asymmetric key; print/fit not confirmed |
| D-004 cover | R11 | Reuse; study B changes unapproved |
| D-005 washer | R02 | Reuse |
| D-006 horn adapter | R12 | v7.1o Ø20 counterbore and chamfer; print/fit not confirmed |
| D-007 cradle | R24 | v7.1q; R22 printed, insertion and pin problems reported; R24 physical fit unconfirmed |
| D-012/013 caps; D-014 shell | R03 | Defer until fit; shell149×62×93 |
| D-015 control frame | R01 | Reuse pending fit |
| D-016 encoder gear | R02 | v7.1j; retain |
| D-017 captive axle | R01 | v7.1j; retain |
| D-018 magnet insert | R01 | v7.1j; retain |
| D-019 PCB pin ×4 | R01 | Existing Ø2.5 stems; retain |

- Rotor R09: Ø12 journal to Z28.3, continuous indexed AF8 key to Z44.4; adapter R12 Z32–46, AF8.15 through socket, Ø20×3.2 common counterbore, 0.5 mm lead-in, Ø3.2 screw bores PCD14. Insertion12.4, straight engagement8.7, nominal axial clearance1.6 at rest/0.6 at 1 mm lift assuming zero central screw intrusion. User approved schematic; actual screw clearance/fit and strength pending.
- Cradle R24: servo seat Z61.25, continuous rounded columns, encoder gear insertion Ø18.6, negative-X shelf top Z39.8, pilot centers Z37.5, PCB sockets Ø2.60×4.20. Existing pins Ø2.50×4 stem, Ø3.50 shoulder, Ø5.50 head; user prefers 0.10 mm diametral clearance. R22 printed, R24 not confirmed printed.
- AS5600 measured magnet Ø3.99×1.98, PCB thickness1.50, hole Ø3.65, mounting grid16×16 confirmed; board outline23×23 and IC height1.5 remain estimates. D-018 insert Ø6.05, pocket Ø4.10×2, floor0.6, nominal sensing gap1.12. D-016 20T module0.8 PA20, OD17.6, 19.2 center spacing to 28T drive. Magnet carrier rotates with gear, axle stationary; verify field and free rotation. 
- Current sources: `Design_D_v7_1q_Encoder_Test.scad` (R24), `Design_D_v7_1o_Rotor_Horn_Adapter.scad` (R09/R12), `Design_D_v7_1j_Encoder_Hardware.scad` (gear/axle/insert/pins), `Design_D_v7_1s_Frame_Nut_Mount_Study.scad` (proposed independent mounting). Historical `Design_D_Compact_Skeletal_v7_1f_Assembly.ms` remains reference for unported parts. No claim of physical success for untested revisions.

## Recovered milestones
| Period / revision | Event | Status |
|---|---|---|
| Nov 2026 | Pump/tubing measured; manual indicator discussed | Measurements recovered |
| Nov 2026 | Commercial valves evaluated | Explored |
| Nov 2026 | Radial and axial pinch cams, pistons and springs explored | Superseded in latest recovered design |
| Design D v5.4 | CoverFlip | Filename recovered, source absent |
| Design D v6.3 | IntegratedServo | Filename recovered, source absent |
| Design D v6.8 | ServoBox | Baseline parameters recovered, source absent |
| Design D v6.9 | ServoBoxUnionFix | Latest identified filename, geometry unverified |
| Latest discussion | Servo mounting clearances worked well | User-reported test result |
| Latest discussion | Stackable 52 × 66 servo layer requested | Design direction |
| Latest discussion | Internal support wall questioned | Open design decision |
| Latest discussion | Mobile-viewable 3D model requested | Pending |
| 2026-11-29 | Both chats moved into Plant Watering System project; three reference files created | Initial documentation |

## Next actions
- [ ] Recover latest MaxScript and complete original transcript; verify all provisional dimensions.
- [ ] Evaluate perimeter-only servo support, including load path and mounting stiffness.
- [ ] Generate mobile-viewable 3D model from verified geometry.
- [ ] Verify Boolean union, shaft alignment, corner holes and screw access.
- [ ] Measure actual servo horn and mounting geometry.
- [ ] Test selector leakage, pressure, indexing and torque under representative conditions.
- [ ] Check siphoning with pump off and actual flow at elevated plant.
- [ ] Decide whether to unify all housing layers to 52 × 66 and finalize enclosure height.
- [ ] Select reservoir sensor and calibrate flow sensor.
- [ ] Size power supply and implement ESP32 control with fault handling.
- [ ] Perform supervised full-system tests before unattended use.

## Entry template
Copy for each new revision or test:

### YYYY-MM-DD — Revision / test name
- Source file / version:
- Objective:
- Changes and dimensions:
- Reasoning:
- Test setup and measured results:
- Pass/fail and limitations:
- Decision (accepted / rejected / provisional):
- Follow-up:

## Documentation rules
Technical_Continuity.md retains history and rationale. Current_Specifications.md contains current requirements and explicitly marked provisional values. This log records changes and evidence. When a decision changes, update the specifications and record the reason here; do not silently overwrite history.


## 2026-12-03 — Mechanical and encoder checkpoint
| Revision / test | Evidence and decision |
|---|---|
| v7.0r | Three-outlet configuration recovered; superseded |
| v7.0s | Five outlets, funnel and clamp hardware changes; source available |
| v7.0t | User printed assembly; Listener complete, 5 outlets volume checked; total printable 177.743 cm³. D-003 R04 volume16756.2 mm³; cradle R15 16041.3 mm³. CAD Boolean checks passed, not hydraulic test |
| Torque knob R01 | Listener checks passed, socket AF8.15, engagement4.9. Recovered no-O-ring test 288.4 gf breakaway /175 gf running at100 mm radius =2.884/1.75 kgf·cm; test conditions and raw data to verify |
| Servo bench | Prior PWM map recorded in continuity; three new 20 kg servos received; first overshoots, undershoots, settles; not quantified; compare other units |
| Mount fit | User reports new servo ~1–1.5 mm higher and suspects horn rubbing cover; not measured; no forced clamping |
| Encoder packaging | v7.0t HTML studies, 85° vs 120° placement; choose raised stack and 120° provisional, retain hydraulic interfaces |
| v7.1a | Listener confirms gap3, adapter14, engagement4.9, roof clearance1.6, shelf rise9.45. Hydraulic geometry checks reached washer; failed `No "put" function for OK`; cleanup removed six new-node candidates. No completed build |
| v7.1b | Replaced suspect copy/index array statements; user slicing parts, no complete Listener success log available. Slicer overlap servoMount.STL / rd7_rotor.STL at layer46 Z9.2; separate in slicer, not proof of assembled interference |
| v7.1c | Source read: D-007 R17, D-016 R02, D-017 R01 printed captive axle; 12 mm print spacing; later physical fit attempt revealed encoder interference (see amendment). Rotor/horn unchanged from v7.1b |

## Active next actions (supersedes earlier list)
- [ ] Run v7.1f Build / Update Assembly on a saved copy of the previous scene; inspect Listener preserved/replaced/created counts, R19 fit and separated print layout. Run again with unchanged settings to verify no printable rebuilds. Save/reopen and repeat; compare handles/transforms and test visibility. Test a fresh five-outlet scene as needed.
- [ ] User printing D-003 R05; print D-006 R07, D-007 R19, D-016 R02 and D-017 R01 as needed (several axles). Reuse v7.0t hydraulic components. Defer widened shell and caps.
- [ ] Measure servo flange-to-horn, gap above cover, key engagement and max lift without forced axial load; compare three new servos against previous.
- [ ] Dry-fit axle, gear and PCB; verify magnet/retainer clearance, bore fit, endplay, concentricity, rotation in any orientation, tooth engagement across full travel and screw access. Bond stem only once dry-fit is good.
- [ ] Check actual AS5600 dimensions and magnet field/status; verify encoder zero, direction, wrap, backlash and repeatability; compare with actual rotor alignment.
- [ ] Test torque and leak/flow with seals and springs, pump-off siphoning, outlet isolation and elevated delivery. No unattended use before validation.
- [ ] Finalize power, sensors, firmware, schedule and enclosure fit; update these files and living Handover after each decision.

## 2026-12-03 — R18/R19 cradle follow-up
- R17 physical test: user reported encoder gear hits adjacent support post, mounting hole blocked, and angled servo nut seating unsuitable. Exact post identity remains provisional.
- v7.1d/R18 source added full local walls, captive M3 nuts and gear/hub/horn sweep cuts, recut mounting pilots, and standalone cradle build. User observed walls did not reach print bed.
- v7.1e/R19: extend both walls and four nut bosses to Z29; pocket 5.7 AF × 4.8 deep from underside, roof Z33.8. Other components and existing clearance cuts unchanged. Static source diff reviewed; Max runtime and slicer/physical checks pending. Check no protruding fastener tips, selector clamp access, gear rotation, shell fit and any remaining support demand.

## 2026-12-03 — v7.1f incremental update workflow
- User requested stable part-level revision comparison across nonconsecutive script releases, removal of dedicated build buttons and per-component show/hide checkboxes.
- Source adds incremental discovery, revision/configuration comparisons, canonical home and saved settings properties, staged geometry generation, Listener summary and selection of new/replaced printables. Legacy migration warns about unrecorded default assumptions. References may refresh on first migration. Superseded selected nodes retired only after geometry validation; older duplicates hidden. No mechanical component revision changed.
- Static comparison: geometry builders match v7.1e after normalizing moved advanced-setting access; reference builders unchanged. Delimiter check passed. No Max 2019 runtime or physical test performed. Save prior scene; inspect upgrade from v7.0t and R18/R19, no-op second run, settings changes, visibility, pose and newer-revision protection. Reflow print spacing if replacement dimensions overlap.

## 2026-12-04 — v7.1g OpenSCAD test
- Hardware received and measured by user: magnet Ø3.99×1.98; PCB1.50 thick, hole Ø3.65, grid16×16. User requested plastic retention and extension of 45-degree flanges to support floating PCB bosses.
- Source: `Design_D_v7_1g_Encoder_Test.scad` port of the v7.1f default cradle, R20; new D-018 R01 magnet carrier and D-019 R01 pins; existing gear/axle unchanged. Configurable output and visibility, standalone CSG with original sampled profiles.
- OpenSCAD 2021.01 rendered small test set and fit coupon; watertight meshes, five and one disconnected solids respectively. No physical fit, magnetic performance or slicer test performed.
- Check pin fit on coupon; dry fit insert above axle head (do not glue stationary axle to gear), ensure actual magnet is diametric and field strength acceptable. Inspect R20 slice preview, all mounting access, gear rotations, enclosure fit, and PCB/servo clearances before assembly.
- OpenSCAD 2021.01 rendered the final R20 cradle successfully (52.6 s); STL is one watertight solid, consistent winding, volume 21416.75 mm³, print bounds 90.14 × 57.36 × 32.25 mm. Physical clearance and slicing remain unverified.

## 2026-12-04 — v7.1h-SCAD aesthetic/structural cleanup
- User observed residual diagonal arch lines and excessive protrusions in R20; requested clean geometry and improved appearance. Removed old rail/arch/shelf construction and redundant profiles; built continuous lower rounded end columns and upper mating profiles, with integrated nut bosses. Paired encoder pads now share continuous radiused wings and tapered roots. Functional lugs/base and final clearance cuts retained.
- Source `Design_D_v7_1h_Encoder_Test.scad`; rendered `D007_R21_Servo_Cradle.stl`. OpenSCAD 2021.01 full render successful (35.255 s), one watertight solid, consistent winding. R20→R21 volume21416.75→21689.68 mm³ (+1.27%); Y extent57.3648→56.349 mm; X and Z unchanged. Nominal shell inner boundary check at mesh vertices passes (minimum0.1495 mm). No physical or slicer validation. Check interference of new filled regions and pin sockets, clamp/nut access and shell fit. No other part revisions changed.

## 2026-12-04 — v7.1i-SCAD R22
- User identified inconsistent rounded middle and sharp upper/lower column surfaces in R21. Rebuilt full-height rounded exterior profiles, keeping upper inward relief separate to retain nut backing. Initial constant-profile trial had ~0.2 mm nominal pocket wall on left; rejected. Initial final mesh had duplicate internal facet at drive relief; replaced overlapping cutters with continuous revolved profile (taper starts Z44.23 instead of Z44.2, ends unchanged Z45.7). Final OpenSCAD render 34.058 s; watertight, consistent winding, one solid, 21463.38 mm³; same overall extents as R21. Physical and interference tests pending.

## 2026-12-04 — v7.1j-SCAD encoder hardware print set
- User reports D-007 R22 cradle printed; physical assembly fit not yet confirmed.
- Self-contained Design_D_v7_1j_Encoder_Hardware.scad reproduces D-016 R02 20T module 0.8, PA20, 0.10 mm tooth thinning from v7.1f rdGearLoop; Ø4.30 bore, Ø8 hub, Ø5.8 head pocket, Ø6.2 magnet carrier recess. D-017 R01 axle Ø4 journal, Ø3.5 stem, Ø5.5 head; D-018 R01 and D-019 R01 dimensions retained. Pins are unthreaded press-fit retainers matching R22 sockets.
- Combined STL: seven separate watertight consistently wound solids; gear printed tooth face down, axle and pins head down, insert pocket up. OpenSCAD render passed in 5.3 s. No cradle or other mechanical revision change. Physical fit, gear backlash, pin retention, magnetic field and sensing gap still to be tested. Bond axle stem to pedestal only; rotating insert bonded to gear, magnet bonded to insert; keep adhesive away from journal and head.

## 2026-12-04 — v7.1k-SCAD extended rotor key and horn adapter (trial)
- User reports M3 socket heads do not fit the existing D-006 R07 Ø5.2 recess; central servo screw head measured approximately 1.95 mm high, described as above the 14 mm adapter. Actual downward protrusion below adapter top remains unverified.
- D-003 R06: indexed AF8 shaft extends from unchanged Z28.3 seal journal shoulder to Z44.4 (previous Z36.9). D-006 R08: AF8.15 through socket, four Ø5.8 nominal open-neck head recesses 3.2 deep (previous Ø5.2×5), Ø3.2 through bores on unchanged PCD14 at 45°. Adapter Z32–46, indexed lower barrel, 28T module0.8 PA20 thinning0.10 gear band Z40–44 and Ø21 collar unchanged nominally. Rotor hydraulic passage, disk, journal and unique key orientation reproduced from v7.1f source; exact Max STL equivalence unverified.
- Nominal engagement12.4, 9.2 above recesses, clearance1.6 to adapter top/assumed lowest central screw surface; residual0.6 at 1 mm lift. Customizer central_head_intrusion defaults0; if measured head protrusion is positive, set it before exporting rotor (shaft top decreases accordingly). Actual head diameter/height, seating, screw length, axial lift and fit must be verified before powered operation. At nominal Ø5.5 head, shaft-flat clearance0.25 radial; recesses intentionally open into key cavity, no thin web. Verify printed screw seat and torque capacity.
- Source Design_D_v7_1k_Rotor_Horn_Adapter.scad; independent and combined STLs D003_R06_Rotor.stl, D006_R08_Horn_Adapter.stl, D003_D006_Rotor_Adapter_Print_Set.stl. OpenSCAD full renders passed; one watertight consistently wound solid each, combined two. Rotor bounds40×40×44.4, adapter approximately24×24×14, volumes17324.37 and4302.06 mm³. Print orientations follow MaxScript (rotor face down, adapter horn face down); slicer and physical checks pending. R22 cradle reported printed and other parts unchanged; MaxScript v7.1f remains older full-assembly baseline.

## 2026-12-04 — v7.1l-SCAD circular entrance and shaft transition (trial)
- D-003 R07 / D-006 R09 supersede v7.1k trial. User requests circular lower shaft/socket to eliminate thin keyed walls alongside M3 heads. Retain Ø12 seal journal to Z28.3; Ø7.3 circular extension to Z35.4, then unchanged asymmetric AF8 key to Z44.4. Adapter Ø8.5 circular entrance to depth3.2 with open-neck Ø5.8×3.2 head pockets; AF8.15 key above. Shaft transition 0.2 above entrance at rest to avoid shoulder seating. Diameter7.3 chosen because indexed chamfer limits inscribed circle to Ø7.566 in socket during 1 mm lift. Nominal screw head Ø5.5 radial clearance0.60; nominal pocket edge clearance0.45. Key engagement9.0 at rest, circular insertion3.4; total engagement12.4 and axial roof clearance1.6 (0.6 at full lift) unchanged, assuming zero central head intrusion. Physical fit, printed strength and exact Max hydraulic equivalence unverified.
- Source Design_D_v7_1l_Rotor_Horn_Adapter.scad; combined D003_D006_R07_R09_Print_Set.stl and individual D003_R07_Rotor.stl / D006_R09_Horn_Adapter.stl. Full OpenSCAD render 7.789 s, two separate watertight consistently wound solids, volumes17205.41 / 4318.17 mm³. Other interfaces and parts unchanged; no reprint of cradle required. Verify screw seating, keyed engagement and free axial motion before powered use.

## 2026-12-04 — H010 / v7.1m-SCAD common counterbore (trial)
- D-006 R10 replaces R09 individual head pockets and circular entrance with one concentric Ø20 × 3.2 mm counterbore; minimum nominal Ø19.5 for Ø5.5 heads on PCD14. Four Ø3.2 through holes and AF8.15 key above counterbore retained. Nominal radial wall 2 mm, 0.8 mm at existing index notch. Counterbore diameter adjustable. D-003 R07 rotor geometry unchanged; circular insertion 3.4, keyed engagement 9.0, total engagement 12.4, axial clearance 1.6 at rest/0.6 at full lift assuming no central screw intrusion.
- Source `Design_D_v7_1m_Rotor_Horn_Adapter.scad`; STL `D006_R10_Horn_Adapter.stl` and `D003_D006_R07_R10_Print_Set.stl`. OpenSCAD render passed, adapter single watertight consistently wound solid, volume 3831.26 mm³; combined two watertight solids. No other parts revised. Verify screw seating, local notch wall, torque capacity, free axial lift and slicer preview before powered use. Existing horn-face-down print pose retained; wide recess opens upward in print pose. MaxScript baseline unchanged.

## 2026-12-04 — H011 / v7.1n-SCAD stronger circular shaft (trial)
- D-003 R08 replaces R07: round shaft Ø8.0 (was 7.3), concave R0.8 root fillet above unchanged Ø12 seal journal shoulder Z28.3. Key transition Z35.4 and top Z44.4 unchanged. D-006 R11 replaces R10: retain Ø20 × 3.2 common counterbore and add Ø8.3 concentric clearance from depth 3.17 to 4.6, union with existing AF8.15 key cavity. Key corners retained within relief. Depth includes 1 mm lift and 0.2 mm margin above circular-to-key transition. Full unmodified key cavity length occupied at rest 7.8 mm (partial keyed contact also possible within relief); total keyed shaft length 9.0 mm, total insertion 12.4. Nominal screw-head radial clearance 0.25 mm with Ø5.5 heads on PCD14. Nominal axial clearance 1.6 at rest / 0.6 at full lift assumes zero central screw intrusion. Fillet and relief diameter/margin exposed in Customizer.
- Source `Design_D_v7_1n_Rotor_Horn_Adapter.scad`; individual STLs `D003_R08_Rotor.stl`, `D006_R11_Horn_Adapter.stl`; combined `D003_D006_R08_R11_Print_Set.stl`. OpenSCAD full renders passed, one watertight consistently wound solid each, combined two. Volumes 17268.73 / 3829.66 mm³, nominal bounds unchanged. Boolean rotor/adapter intersection empty at aligned nominal lift 0, 0.5, 1 mm (no hardware included). Theoretical solid circular shaft torsional section modulus increases 31.6%, actual FDM strength not tested. Verify actual screw dimensions, seating, central head intrusion, axial freedom, torque strength, slicer and physical fit. All other components and MaxScript baseline unchanged.

## 2026-12-04 — H012 / v7.1o-SCAD direct keyed shaft (trial)
- D-003 R09 removes intermediate round shaft and root fillet; continuous asymmetric AF8 key from unchanged Ø12 journal shoulder Z28.3 to Z44.4. D-006 R12 removes circular relief; retains Ø20 × 3.2 counterbore and AF8.15 keyed socket with scaled polygon lead-in (0.5 mm axial, 0.5 mm increase in half-width at mouth). Full straight keyed engagement 8.7 mm at rest; nominal screw-head radial clearance 0.25 mm verified from actual key polygon and Ø5.5 heads on PCD14 in indexed alignment. Axial gap 1.6 at rest / 0.6 at full lift assumes zero central screw intrusion. Hydraulic geometry, gear and all other interfaces unchanged.
- Source `Design_D_v7_1o_Rotor_Horn_Adapter.scad`; STLs `D003_R09_Rotor.stl`, `D006_R12_Horn_Adapter.stl`, `D003_D006_R09_R12_Print_Set.stl`. Both full renders successful, each one watertight consistently wound solid; volumes 17324.37 / 3827.60 mm³. Aligned rotor/adapter Boolean intersections empty at lifts 0, 0.5, 1 mm, excluding hardware. Combined STL assembled from validated individual meshes. Actual screw dimensions, rotational play, root strength, axial clearance, slicer and physical fit pending. Both parts require reprint; no cradle changes. MaxScript baseline unchanged.

## 2026-12-04 — H013 / v7.1p-SCAD encoder insertion and shell shelf (trial)
- User reports printed D-007 R22 prevents top insertion of D-016 encoder gear and identifies potential interference with side shell-fastening shelf. Source confirms R22 tapered driven-gear relief narrows from Ø18.6 to Ø12.8 at PCB support plane; gear OD17.6. R23 replaces taper with continuous Ø18.6 cylindrical cut from Z40.2 through Z62.25 (above cradle seat Z61.25), retaining existing Ø9 hub clearance and axle socket. Gear access diameter adjustable 18–19 mm. PCB must be removed for gear insertion; fit encoder gear before installing servo/drive adapter if necessary for tooth alignment.
- Both negative-X shell/control-frame fastening shelves lowered from Z41 to Z39.8, nominal 0.7 mm below gear teeth start Z40.5. Horizontal pilot centers Z37.5 and Ø2.6 unchanged; nominal top wall 1.0 mm. Positive-X pump-side shelves unchanged. Shelf top adjustable Z39.5–40.0. PCB seats Z46.7 and 16×16 grid, pin sockets, axle pedestal, servo seat, clamp interfaces and all other part revisions retained.
- Source `Design_D_v7_1p_Encoder_Test.scad`, STL `D007_R23_Servo_Cradle.stl`. Full OpenSCAD render 33.966 s; single watertight consistently wound solid; bounds 90.1374×56.349×32.25 mm unchanged; volume 21274.35 mm³ (R22 21463.38). Mesh triangles clipped to full vertical insertion slabs give minimum radial clearances 0.495 mm for Ø17.6 gear teeth and 0.498 mm for Ø8 hub (R22 tooth sweep radius only 6.397 mm). Cradle-only envelope verification excludes PCB, servo, drive gear and fasteners. Physical assembly, pin retention, strength and slicer verification remain pending. MaxScript v7.1f baseline unchanged; latest rotor/adapter R09/R12 unchanged. Only cradle requires reprint.

## 2026-12-04 — H014 / v7.1q-SCAD PCB pin fit (trial)
- D-007 R24 replaces R23: enlarge four PCB retaining sockets from Ø2.50 to Ø2.60 mm, keeping depth 4.20 mm, PCB seat and 16×16 mm pattern unchanged. User reports 0.10 mm diametral clearance generally gives a tight fit on their printer; 0.20 mm may be too loose. Existing D-019 R01 pins remain Ø2.50 mm stem ×4 mm, shoulder Ø3.50 mm; no tip or other pin changes. Nominal clearance 0.10 mm diametral / 0.05 mm radial. Physical retention remains to be tested. Do not revise pins unless requested. R23 gear insertion clearance and lowered shelves unchanged.
- Source `Design_D_v7_1q_Encoder_Test.scad`. Only geometry parameter changed from v7.1p is `pin_socket_d=2.60`. All other part revisions and MaxScript baseline unchanged.
- Full OpenSCAD render successful (33.613 s); STL `D007_R24_Servo_Cradle.stl`; watertight=True, winding consistent=True, connected solids=1. Physical fit not yet verified.

## H015 — 2026-12-04 — Independent selector/cradle fastening, study B (v7.1s-SCAD)

**Status: packaging study only; NOT approved for printing.** User wants independent assembly of the spring-loaded hydraulic selector and servo/encoder cradle. Existing four long clamping bolts currently serve both purposes. Preferred architecture: drop M3 hex nuts into recesses in the existing TOP surface of D-002 frame, trap them under D-004 cover, insert independent screws DOWN through cradle and cover into nuts. Blind clearance below each nut permits screw-length variation. Do not use protruding studs, underside captive bolt heads, or cover-only anchors. Add small integrated ears/bosses only where the existing non-square lobed rim lacks material. Keep shell, mating plane Z29, spring preload, rotor/adapter and servo elevations unchanged.

Study A `Design_D_v7_1r_Independent_Mount_Study.scad` explored four cover ears; superseded conceptually by study B `Design_D_v7_1s_Frame_Nut_Mount_Study.scad` (self-contained). Study B uses three candidate axes (-11,-22), (23.5,-1), (6,24.5) in assembly XY; nominal shell clearances 0.91, 21.91, 3.59 mm respectively. New Ø9 pads on frame Z16–25, cover Z25–29, cradle Z29–34. Frame top Z25; AF5.7 ×2.5 deep nut pockets (floor Z22.5), Ø3.4 blind hole extending another 5 mm (bottom Z17.5), Ø3.3 cover/cradle through holes. Measured existing M3 nut AF5.4, thickness2.33; proposed M3×14 screw under-head length gives nominal 2.5 mm protrusion past pocket floor and 2.5 mm bottom clearance. Existing clamp axes radius28 at 45/135/225/315°, square spacing39.598; historical 44 mm pattern and square 52×52 description not authoritative for current lobed outline. Study adds cover clamp bosses Ø8.2 to Z32 with AF5.7 pockets from Z29.2, and cradle clearance at old axes. No production revision bump yet.

Prior study report: frame/cover rendered and watertight; cradle rendered but NOT watertight (topology defect). Reported minimum pocket/cavity clearance1.23 mm, blind hole/cavity1.72 mm, new boss/shell0.91 mm. Mount 1 screwdriver access tight. These are previous study results, not revalidated this handover. Full hardware/tool, spring/washer, seal/gasket, shell/control frame/pump interference, strength and printability checks remain open. Check screw head seating and access with servo installed, including whether three mounts suffice. Source `study_cradle()` omits original added clamp ears but retains `clamp_cuts()` and adds clearance cuts; inspect for redundant geometry and mesh defects. Frame/cover SCAD are reconstructed from MaxScript, not verified against original exported meshes; verify all original hydraulic and marking details before release. `part` options study/exploded/frame/cover/cradle/plan; visibility controls shell, servo, PCB, gear envelopes, fasteners, tool envelopes, original clamps. Plan PNG `Design_D_v7_1s_Mount_Plan.png`.

Next: refine positions/driver access with user approval; repair cradle topology; validate all three printable solids and actual fastener paths, including independent clamp bolt lengths and nut support. Do not increment D-002 R07 / D-004 R11 / D-007 R24 until geometry is finalized. Proposed new revisions R08/R12/R25 respectively if adopted. Preserve latest R24 gear access Ø18.6, shelf top Z39.8 and pin sockets Ø2.6. Do not change existing Ø2.5 pins unless requested.


## 2026-12-21 — C02k EC T01 PCB slot fit trial (ChatGPT)

Base `039dd91bc06dee647e0f7b46162f56b1925e86de`. Owner approved provisional 95×70 end face and requested fit coupon first. [EC T01](trials/C02k_Enclosure_EC_T01/README.md) implements parametric PETG coupon and aligned breakaway PLA slot inserts. Both binary STL meshes and generic multipart 3MF checked digitally; physical and slicer testing pending. No final cap, enclosure, lid, circuit or hydraulic changes.

## 2026-12-21 — EC P01 side-board study
Base `d7627c09fd4fe1dbab63c3bc21ffa19fbdfb6f58`. Owner requested first-pass nesting, four pump-side holes down, USB toward dry end. [Study](studies/EC_P01_Side_Board/README.md) CSG and preview passed; conservative component projection screening only, no physical or final enclosure qualification. 102 width exceeds70 target; refine C1 and rear envelope. No released changes.

## 2026-12-21 — EC P02 packaging review
Base `65df75378bd089d654b1ba6990620c8fd47fa3d5`. Owner requested pump shift under servo and PCB inward from EC P01. [Study](studies/EC_P02_Relocated_Pump/README.md) native/standalone CSG and sampled projection checks passed. Old pump wings clipped for preview only; physical, fastening, plumbing and lid validation pending. No print release.

## 2026-12-22 — EC P03 redesign direction
Owner identifies need to rebuild stator and cradle around relocated pump, rather than preview clipping. [Brief](studies/EC_P03_Integrated_Redesign/BRIEF.md) captures objective70 mm outer width and staged approach. Documentation only; no CAD or hardware validation. Base `9352339020bac3d3702aa571c5c3690f75fc7582`.

## EC P03 compact integrated review — 2026-12-22
ChatGPT; base `5a35b6307304e88c6d752be3f15fad8368f201b4`. Owner approved shorter packaging study. EC P03 proposes rebuilt pump-side stator/cradle geometry and nested board with 111×70×121 hood (940 cm³), 120mm total bare-barb length and 1.2mm candidate side walls. CSG and preliminary projection screen passed, actual supports/flow sensor/hoses/lid/physical fit not qualified. Review branch only; original C02k/H021 preserved. See mechanical/studies/EC_P03_Integrated_Redesign/README.md under controller for details. No released interface or STL approval.

## 2026-12-22 — EC P04 packaging review
Base `ee7a7a284b2ba9cab46c8cdcc528b8a4f1b2bbc6`. [EC P04](studies/EC_P04_Raised_Board/README.md) records owner's raised/shifted PCB arrangement, shorter feet, CSG and nominal pump intersection results. Compact target blocked on estimated component envelopes; wider comparison pump intersection empty. Full stator/base render attempt timed out; no physical, structural or full assembly qualification, no print release.

## 2026-12-22 — PCB rail correction and shorter enclosure direction
Owner corrects clear edges to the short sides and proposes reverting from EC P04 raised/dryward board to a shorter axial hood, wider cross-section, PCB farther from pump and shifted wetward. Preserve dryward USB access and hydraulic geometry; revisit plug reach and splash isolation. No CAD or physical tests in this checkpoint. EC P03/P04 remain on review branch. Base `5a35b6307304e88c6d752be3f15fad8368f201b4`.

## EC P05 integrated lid packaging — 2026-12-22
Owner approved fixed reservoir coordinates (+X right/refill hatch, +Y back, +Z upper, front −Y, left −X, bottom −Z) and side-mounted protoboard long dimension parallel to Y alongside servo, USB dryward. Entire installed controller enclosure and concealed suction/discharge tubing must be strictly shorter than 161 mm in Y. [EC P05 study](studies/EC_P05_Integrated_Lid/README.md) proposes 155 × 85.6 × 109 mm hood (axial Y × X × Z), exact P04 core reuse and provisional pump/flow/tube envelopes. Current nominal dip collar overlaps inner skirt in analytical screen; valve R12 and pressure waypoint route not bend-qualified; no release or print approval. Review branch only, main and H021/C02k unchanged.

## EC P06 — 2026-12-22
Owner accepts R28 centerline tubing bends after 61.69mm outside U-turn measurement (OD9.525); GREDIA GR-R401 caliper overall62.62×27.77, body/port offsets photo estimates. Plumbing-first open study models both R28 critical bends, pump +8 dryward, nominal collar skirt margin5.25. Candidate Y158.5×X106.6×Z134.5 is only a reference box; pump discharge-to-sensor route deliberately open, sensor geometry/roll, full fit, mounts, and lid/hatch clearance unresolved. No release or physical qualification. [Study](studies/EC_P06_Plumbing_First/README.md).

## EC P07 — 2026-12-22
Owner approves floating tubing-supported sensor and lower discharge loop. Connected candidate uses R28 circular turns on all three internal lines; nominal reference box Y159.1×X107×Z163.5, positive sampled hose separation, 8.03 straight skirt margin. Height increased, full assembly fit and pump supports unresolved. Standalone mobile CSG compiled; full repository companion not locally rendered. No print/release. [Study](studies/EC_P07_Connected_Plumbing/README.md).

## EC P08 — 2026-12-22
Owner accepts core-first reference envelope Y147×X85.6×Z109; future valve tube turns upward above outlet cluster. Floating sensor and pressure tubes deferred from sizing. P06 pump pose, R28 dip, nominal collar straight skirt margin3.25. Standalone CSG verified, detailed core fit and pump supports pending, no print/release. [Study](studies/EC_P08_Basic_Envelope/README.md).

## EC P09 — 2026-12-22
Owner approves detailed integration steps 1–4. P08 target retained Y147×X85.6×Z109. Actual core source derivative with two front/one rear lid feet, two independent strapped pump saddles, two short-edge PCB carriers, nine blind lid bosses. Standalone CSG and individual mount solids checked; nominal mount/pump and mount/PCB intersections empty. Detailed repository full render, core/rim collisions, fastener/retention/load and actual fit pending. Sensor and pressure routing deferred; no release. [Study](studies/EC_P09_Mechanical_Integration/README.md).

## EC P10 — 2026-12-22
Owner requests two one-piece independent pump supports reusing proven original internal geometry. C02k front Ø34.9 with three original tabs and rear stepped Ø29.2/27.8 copied at +8 axial translation, new lid feet and four relocated M3 positions. Both mount meshes watertight, nominal mount/PCB intersection empty. Valve legs unchanged pending width review. Full core/rim/hardware fit and strength pending; no print/release. [Study](studies/EC_P10_Independent_Pump_Mounts/README.md).

## EC P11 — 2026-12-22
Owner directs stop-free independent pump mounts, stronger two-leg attachment. Main Ø34.9/29.2 bores retained; front tabs and rear step removed. Four core screws (19/18 mm lateral spacing), 10 mm front web, 4 mm rear web with axial taper to7.5 and lateral gussets, ten lid bosses. P08 envelope unchanged. Standalone CSG and four watertight mount meshes verified; nominal leg/pump, leg/independent mount and mount/PCB checks empty. Rear pump-side screw access, actual pump slip, full detailed geometry, strength and fit pending; no release. [Study](studies/EC_P11_Reinforced_Mounts/README.md).

## EC P11-T01 — 2026-12-22
Owner requests temporary installation base. 85.6X×147Y×9Z, 3mm deck, ten exact P11 blind boss/pilot locations, four temporary bench pads, dip hole with optional collar. Standalone SCAD and default STL digitally validated; physical dry-fit and screw/access checks pending. No full lid, print qualification or released interface change. [Study](studies/EC_P11_Reinforced_Mounts/T01_Installation_Base/README.md).

## Fastener hole coupon T01 — 2026-12-22
Owner requests M2.5/M3 direct-threading and clearance calibration before finalizing standards. 24 labeled nominal bores, P11-T01-equivalent 6 mm blind pilots and 5 mm clearance strips. Physical results pending; existing P11 2.6 pilot/3.4 clearance unchanged. [Trial](trials/Fastener_Hole_Coupon_T01/README.md).

## Fastener hole coupon T02 — 2026-12-22
ChatGPT; base `21eb0c0b77a7398d23028bd50bc764bb117a935d`. Owner requests a thinner, more compact coupon to reduce printing time and material. T02 retains all 24 nominal diameters (0.1 mm increments), Ø9 bosses and 6 mm blind pilot depth; 78×40×6.8 mm envelope, 2.4 mm deck/clearance thickness, 0.8 mm boss floor, 0.4 mm engraved labels. CAD volume 9682.622 mm³ (59.9% less than T01); direct OpenSCAD render and mesh checks passed. Thinner clearance plate and boss floor are for fit screening only; actual P11 mounting thickness and strength remain to be checked. Physical/slicer results pending, no finalized hole standards or released interface change. [Trial](trials/Fastener_Hole_Coupon_T02/README.md).
