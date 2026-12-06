# H021 — v7.2d incremental validation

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

## Historical H019 validation

# H019 — v7.2b incremental validation

- User-reported dry-fit result: one upward M3 hydraulic clamping screw protrudes slightly above the R13 cover, preventing the R25 cradle from sitting flush. Actual protrusion has not been measured. Sectioning the archived R25 STL confirms that only the 45° clamp axis intersects the cradle base within print Z0–5; the other three clamp axes clear a nominal Ø3 screw.
- D-007 R26: single nominal Ø3.4 vertical cut at assembly XY (+19.79899,+19.79899), R28/45°, across base Z29–34 (print Z0–5). Cutter extends Z28.8–34.2 for clean CSG. It opens into an existing internal opening (a small notch); no nut or head counterbore. Ø3.4 is the proposed clearance diameter (0.4 mm diametral clearance). All three independent cradle mounting axes, servo/encoder/pump/shell interfaces and remaining geometry retained. No change to selector cover, frame, stator, or hydraulic screw length specification.
- Active entry point `Design_D_v7_2b_Assembly.scad` wraps the unchanged native `study_cradle()` module with this single difference operation. Assembly, exploded and D007 print outputs use R26. Four libraries unchanged. R25 and the old four-part print set remain in H018 archive, not the current print folder.
- OpenSCAD full render 23.775 s: simple CGAL solid; STL single connected, watertight, consistent winding; volume 21223.1505 mm³ (R25 21266.4331; removed 43.2826 mm³), bounds unchanged 87.7908 × 57.5239 × 32.25 mm, print Z0. Cross-sections at print Z0.05,1,2.5,4.99 show zero overlap with nominal Ø3 screw; sampled sections at Z5.01,8,15,30 unchanged. No full load or physical validation performed.
- Print `STL/D007_R26_Servo_Cradle.stl` only if replacing existing R25; all other part revisions unchanged. Existing R25 can alternatively be carefully relieved locally after removal from selector. Confirm actual protrusion, thread engagement and flush seating by dry fit; do not let the cradle load or disturb the hydraulic clamp screws. No pressure qualification implied.


## Historical H018 validation (R25 superseded)

# H018 — 2026-12-04 — Design D v7.2a OpenSCAD migration

**Status: native source coverage complete; prototype CAD port, physical fit and pressure qualification pending.** User requested transition away from 3ds Max. Supersedes H017 only in CAD workflow and additional source availability. All H017 mechanical dimensions, revisions, print orientations, keyed alignment, and fastener architecture remain unchanged. v7.1f MaxScript is historical reference, not required to build the new model. No new component revision assigned for a geometry-preserving port; exact mesh equivalence to original MaxScript parts is not established because original meshes are unavailable. No physical retesting occurred.

- Entry point: `Design_D_v7_2a_Assembly.scad` with four native SCAD libraries in `lib/`. Preserve this directory structure. The first three libraries are byte-identical H017 sources; `Design_D_v7_2a_Remaining_Parts.scad` ports five remaining components from exact v7.1f builders.
- D-005 R02 washer: closed 96-segment revolved profile, roof angle 60° (55–70° source range), two guide tabs and four Ø8.5 × 2 spring posts; retains outer Ø40, bore Ø12.4, 6 mm plate height. New volume 6329.728 mm³, historic v7.0t R02 6329.75 mm³.
- D-012/013 R03 caps and D-014 R03 sleeve: original 93 × 62 cross-section, rounded corners, 143 mm sleeve length and 3 mm outer end plates, 149 mm overall length. Preserve screw pilots/clearances, lips, reinforcing strips, dry-cap PCB standoffs and control ledges. v7.0t enclosure was narrower R02, so its volumes are not an equivalence reference for R03.
- D-015 R01 electronics frame: original sampled base and rail profiles and countersunk/counterbored clearance paths (cylindrical counterbores as implemented in MaxScript), original operating-pose transform and print pose. Port volume 2705.374 mm³ vs logged R01 2705.37.
- 15 component types, 18 physical printed pieces (four D-019 pins). All individual supplied meshes single connected watertight consistently wound solids at Z0. Five new parts full rendered; nine existing parts independently regenerated through assembly wrapper and compared by volume/bounds; D-001 fresh full render timed out, original H017 validated STL retained. Reuse exact H017 STL files for all ten existing component types, irrespective of regenerated comparison. Whole assembled CSG compiles with no warnings; no full assembly Boolean interference or load analysis performed.
- Assembly logical angle (0–240°) moves rotor/horn at 162° minus logical angle and encoder at external ratio −1.4 relative to horn; 1 mm adjustable rotor/washer lift is a visualization, not physics. Default logical120°, zero lift. Physical calibration still required. `show_shell`, `show_hardware` and component visibility toggles; `part` selects print-ready single component or exploded/assembly view. Shell/caps/control remain prototype fit pending and may require later changes for hardware/cabling; no electrical/hydraulic redesign.
- Preserve v7.1z source, existing H017 print set and encoder hardware. Print new components only if needed; do not reprint previous versions solely because CAD platform changed. Follow H017 print/assembly notes. Verify dry-fit shell/pump/tube/PCB/servo access, keyed seats, axial freedom, spring preload, screw engagement, physical leakage/pressure and safe firmware before unattended operation.

## Mesh inventory

| Part | Name | Volume (mm³) | Print extents (mm) | Verification |
|---|---|---:|---|---|
| D001 R13 | Stator | 20579.014 | 90.01 × 52.00 × 18.00 | H017 original mesh reused; wrapper CSG compiled; fresh full render timed out |
| D002 R09 | Selector Frame | 24841.922 | 54.20 × 55.00 × 26.50 | Rerender ΔV +0.0004 mm³; Δbounds 0.00000 mm |
| D003 R09 | Rotor | 17324.374 | 40.00 × 40.00 × 44.40 | Rerender ΔV -0.0000 mm³; Δbounds 0.00000 mm |
| D004 R13 | Selector Cover | 9041.863 | 54.00 × 55.00 × 6.00 | Rerender ΔV +0.0001 mm³; Δbounds 0.00000 mm |
| D005 R02 | Thrust Washer | 6329.728 | 40.00 × 40.00 × 8.00 | New full render |
| D006 R12 | Horn Adapter | 3827.595 | 24.00 × 24.00 × 14.00 | Rerender ΔV +0.0000 mm³; Δbounds 0.00000 mm |
| D007 R25 | Servo Cradle | 21266.433 | 87.79 × 57.52 × 32.25 | Rerender ΔV -0.0000 mm³; Δbounds 0.00000 mm |
| D012 R03 | Dry End Cap | 20415.263 | 93.00 × 62.00 × 11.50 | New full render |
| D013 R03 | Wet End Cap | 19657.705 | 93.00 × 62.00 × 10.00 | New full render |
| D014 R03 | Enclosure Sleeve | 41328.847 | 93.00 × 62.00 × 143.00 | New full render |
| D015 R01 | Electronics Control Frame | 2705.374 | 58.00 × 37.00 × 5.80 | New full render |
| D016 R02 | Encoder Gear | 670.593 | 17.60 × 17.60 × 8.10 | Rerender ΔV -0.0000 mm³; Δbounds 0.00000 mm |
| D017 R01 | Captive Axle | 128.007 | 5.50 × 5.50 × 10.40 | Rerender ΔV -0.0001 mm³; Δbounds 0.00000 mm |
| D018 R01 | Magnet Insert | 48.303 | 6.05 × 6.05 × 2.60 | Rerender ΔV +0.0005 mm³; Δbounds 0.00000 mm |
| D019 R01 | PCB Retaining Pin | 57.784 | 5.50 × 5.50 × 6.50 | Rerender ΔV -0.0005 mm³; Δbounds 0.00000 mm |

All supplied meshes passed watertight, winding, single connected solid and print Z0 checks. Bounds and volume agreement are not proof of exact geometric equivalence.
