# H017 print and assembly notes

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

