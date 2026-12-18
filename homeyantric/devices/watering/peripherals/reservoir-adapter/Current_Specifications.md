# Reservoir adapter and refill funnel — current specifications

2026-12-10 | Independent passive peripheral. All dimensions mm unless specified.
Current physical funnel reference V3.5 (user reports worked); standalone attachment reference V2.1; current source prototype V4.1. "Measured" means user caliper measurement; "fit confirmed" means user report, not quantitative retention or hydraulic qualification. CAD defaults below are not tolerances or as-printed measurements. Do not silently change them.

## Requirements and shared interfaces

- Upright flexible thin-walled Ozarka 2.5 US gal / 9.46 L water jug (nominal capacity from user product label; earlier 5 L discussion superseded; actual capacity not remeasured), inclined non-threaded dispenser opening. Original dispenser was pried out with a small flathead screwdriver and had an inner lip.
- Passive attachment with a large refill opening and adjustable suction/dip tube to pump. No electrical connection to this peripheral. Existing shared silicone nominal 6.35 ID x 9.525 OD (1/4 x 3/8 in); 9.525 OD confirmed by user as nominal, approximate measured OD 9.25. ID comes from shared register, not a new measurement in this chat. No change to shared tubing size or controller barb geometry.
- One integrated printed funnel and snap ring (user clarified after modular discussion). Funnel rests broadly on jug rather than separate feet; shallow recess key for stability. No bayonet lugs or separate twist-lock in V3.x. Insert along inclined neck; do not assume swept clearance. Retain large water passage, tube on right/lower edge, vertical accessible tube insertion with curved guide. Joint leakage was not a design driver for former modular interface; external spills and venting still matter.
- PETG; rim-down printing for integrated funnel, minimum supports preferred. User indicated printer may handle 60° or more measured from build vertical (30° above bed), not a verified threshold. Supports acceptable if necessary.

## Measured jug-neck profile

Z from jug mouth seating plane positive toward jug body (not the outward adapter flange origin).
| Feature | Start Z | End Z | Diameter / dimension | Evidence |
| --- | ---: | ---: | --- | --- |
| Opening at mouth | 0 | — | ID 34.5–35.0 | User measured |
| First retaining ridge | 0 | 2.70 | OD 39.60 | User measured |
| Inter-ridge interval | 2.70 | 6.62 | Length 3.92; OD not confirmed | Derived |
| Second retaining ridge | 6.62 | 9.96 | OD 42.00; height 3.34 | User measured |
| Below ridge 2 | 9.96 | 13.00 | OD 38.00 | User confirmed |
| Neck total | 0 | 13.00 | Height 13.00 | User measured |
| Original dispenser inner lip | — | — | Depth about 5 | User reported; deeper allowed |

Earlier photographed OD readings 42.08, 39.23 and 38.02 are retained as observations; locations of latter two were not definitively assigned. Later explicit ridge measurements govern. Do not treat earlier hypothesized 38.02 inter-ridge OD as confirmed. Full bore at 12 mm depth unmeasured. Jug flexes/bends under push, especially empty.

## V2.1 known-good attachment (source dimensions; same mating profiles in V3.x)

| Parameter | CAD value |
| --- | --- |
| Main flange OD / thickness | 46.4 / 3 |
| Outer cavity ID | 42.8 |
| Skirt depth after seating plane / total | 12.7 / 15.7 |
| Flexible skirt wall | 1.5 (OD 45.8 beyond flange transition) |
| Snap ID / start / throat start / throat end | 41.5 / 9.5 / 10.6 / 11.0 (axial values relative to seating plane) |
| Relief slots | 6 x 2.2 wide, rounded root at 1.2 above seat |
| External friction pads | 6; grip ID 41.7, arc 8°; starts 6.2, full 7.4–8.9, ends 10.0 |
| Inner lip OD / wall / depth | 34.1 / 0.9 / 12.0; tip chamfer 0.4 |
| Inner friction lands | 6, effective OD 34.8, arc 10°; starts 3, full 4.5–9.5, ends 11 |
| Clear bore | 32.3 (34.1 − 2 x 0.9) |
| V2.1 legacy docking lugs | 3, each 20°, projection 2.5, height 3; 51.4 circumscribed diameter, NOT XY bounds. Removed in V3.x only. |

Nominal radial snap interference vs 42.0 ridge 0.25, external pad interference 0.15. Inner land interference depends on actual local bore: at 34.5, radial compression 0.15; at 35.0, radial clearance 0.10. V2.1 physical fit confirmed by user; no measured torque/force or service load. Standalone CAD uses Z0 outward flange face on bed and Z3 seating plane. V3.x mirrors adapter in local Z then rotates around Y by neck_angle.

## V3.2 baseline integrated funnel CAD (historical reference for V3.3)

| Feature | Implemented default |
| --- | --- |
| Operating frame | X outward/right, Y across jug, Z upward; origin center of outward flange face, NOT mouth seat |
| Neck axis angle from operating vertical | 51° (photo-derived; 39° above horizontal) |
| Rim position / footprint | Z70; X -95 to +35; Y ±40; 130 x 80 |
| Rim corner radius / nominal wall | 8 / 2.5 |
| Transition slice | Z34; X -78 to +35; width 66 |
| Saddle | Width 60; z-adjust 0; recess engagement 3 |
| Saddle profile | X,Z points in source saddle_bottom; approximate longitudinal profile extruded across width. No measured transverse curvature. |
| Lightening | lighten_saddle=true; rear underside pocket, perimeter contact rails retained |
| Drain bore | 32.3; neck clearance cutter J+0.02 radius for new body only |
| Tube nominal OD / neck-local offset | 9.525 / 10.75 toward lower/right edge, aligned parallel to neck at exit |
| Guide start / bend start | 6 / 10 axial distance outward from flange |
| Curve radius / bore / steps | 35 / 10.8 / 14 |
| Vertical gripping collar | length 20, OD 15, bore 9.8, three 9.3 ID ribs width 1.5 with tapered flanks |
| Guide path | Straight vertical entry at rim, smooth curve toward neck, ends before flange; tube only passes into drain |
| Print orientation | pose="print" default; translate [0,0,rim_z] after 180° X rotation; section_view=false for complete export |
| Mesh extents / solid volume (original STL) | 130.01 x 80 x 97.656; 169377.67 mm³ |
| Source resolution | $fn=240; guide stations use $fn=48; rounded slice corners $fn=64 |

At nominal tube OD and offset, minimum radial clearance to bore = 16.15 − 10.75 − 4.7625 = 0.6375. Ideal projected remaining flow area ~748 mm² (~91.3% of 819 mm² bore), before guide/flow losses; not a flow-rate measurement. Vertical grip is nominally 0.1125 radial interference for nominal OD, but a 9.25 measured tube may have clearance at 9.3 ribs. Actual grip, tube path, bend/kink resistance and venting untested. No dedicated vent hole or finished wet qualification in CAD; open refill basin intended to admit air.

### Unconfirmed jug body dimensions / contour

Side and top photographs supplied by user. Estimate overall length ~310, height ~250, highest plateau ~25 above adapter face center, angle ~51° from vertical. Earlier approximate pixel scale and contours are not metrology; dimensions have not been physically confirmed. Plan view shows molded recesses at transitions between three top panels; use near-neck recess for anti-rotation, with shallow engagement rather than full deep key. The measured neck profile alone does not establish body geometry. Source saddle points: [-94,25], [-92,25], [-87,22], [-82,22], [-77,25], [-69,25], [-51,24], [-38,17], [-32,11] at defaults; do not interpret as measured points. Verify installation and removal path along inclined axis before deeper contour/key. Jug shoulder supports weight; avoid rigidity or stress concentrated on neck.

### Printing / inspection proposal, not proven

PETG, rim down, 0.16–0.20 layer height, 4 walls, 15–20% gyroid, 5 mm brim; target support threshold 60° from build vertical (check slicer convention), reduced overhang speed. Inspect slice without supports first, manually support small areas if required; avoid trapped support inside curved guide. Previous adapter fit trials used PETG, 0.2 layers, 4 walls, 100% infill. 60° capability is not verified. Mesh geometry area threshold is not predicted slicer support volume. V3.2 is heavier than V3.1 in solid volume; actual print mass and water capacity not measured.

### V3.2 physical feedback (2026-12-06)

User reports first print largely successful; photos show mounted funnel, but localized jug interference remains. Tube difficult to push in and very easy to withdraw. Full fit/retention and hydraulic tests pending; all CAD defaults above remain unchanged. See Development_Log.md for provisional V3.3 changes; no new dimensions approved or implemented.

## V3.3 CAD overrides (historical reference for V3.4)

All V3.2 defaults above unchanged except underside clip and tube bores. Near-flat shelf extends 8 mm from X=-51 to -43; shoulder relief points in source, max 9 mm vertical relief at X=-32. Recess engagement stays 3 mm. Guide bore 11.4, holder bore 10.2, rib ID 9.5. Original hull seeds and basin cavity remain unchanged. Nominal curve wall 1.8 mm away from flare. No measured fit or tube force yet. Rendered and cleaned binary mesh validated as one watertight solid; see Development_Log.md for exact geometry, export procedure and SHA-256. Prior V3.2 physical print feedback remains historical evidence only.

## V3.4 CAD overrides (historical reference for V3.5)

V3.3 unchanged except shoulder underside clip: retain top support through X=-51 and original recess key; revised points [-48,34.9],[-38,31.0],[-32,27.5],[-25,23.5],[-19,20.0],[-17,18.7],[-12,-23/12], then original continuation. Nominal floor-to-clip minimum 2.254 mm in 2D, target approximately 3 mm; no full shell thickness audit. Original cavity definition unchanged. Actual cleaned mesh volume 148649.37 mm³, same envelope as V3.3. See development log for validation and checksum. Physical testing pending.

## V3.5 CAD overrides (user-accepted physical funnel baseline)

V3.4 unchanged except underside clip point [-12,-23/12] replaced with [-10,9]; preceding [-17,18.7] and following [16,-20] retained. Original cavity, tube guide and adapter definitions unchanged. Small residual flange kink remains. Repaired export volume 147590.64 mm³, same overall envelope and >60° overhang area as V3.4; see development log for mesh repair and checksum. Physical fit and minimum wall thickness pending.

## V3.6 CAD overrides (historical reference for V3.7)

V3.5 unchanged except guide and front-wall extension. Horizontal +X exit, bend angle39°, R35, grip length20, other tube dimensions unchanged. Curve endpoint X36.56287 Z5.73878, exit X56.56287, front face 28 wide x16 high, tapered transition to unchanged rim and original bowl_void. No projecting cylinder. Rim remains130x80; overall mesh151.5629x80x97.6556, solid volume185892.05 mm³. New low port not sealed: test leakage/spillage around fitted tube. Actual capacity, minimum wall and support behavior unverified. See Development_Log.md for mesh checks and repair. V3.5 physical baseline retained.

## V3.7 CAD overrides (historical reference for V3.8)

V3.6 changed to continuous front envelope: grip length5, one midpoint rib ID9.5, nominal guide centerline length32.823. R35 curve, bores, offset and neck interface retained. Exit X41.56287 at Z5.73878; rim and transition Xmax derived from exit plane, rim length136.56287 x80, cavity expanded with rim. No separate bulge or extension into jug. V3.5 underside/saddle profile and snap-fit definitions preserved. Actual mesh136.5629x80x97.6556, solid volume178987.28 mm³. See development log for validation and checksum. Actual capacity, seating, retention, minimum wall, support and low-port leakage unverified.

## V3.8 CAD overrides (historical front-exit alternative)

V3.7 envelope, saddle, adapter and rim unchanged. Tube offset8.75, nominal radial tube clearance2.6375, lead-out radius6.5 at neck axial t0.35 tapering to 5.7 at t6. Curve and bores unchanged. Horizontal grip actual6.25864, exit X41.56287 Z7.29307, midpoint rib ID9.5. Original V3.7 hull seed geometry preserved. Sampled mesh sections demonstrate correction of internal constriction; see development log for measured distances and validation. Actual fit, push-through, retention, print supports and spillage pending.

## V3.9 CAD overrides (historical rear-guide alternative)

Rear-facing horizontal guide exit X=-95, Z30.5; rear saddle contacts X<=-51 lowered 3.5 mm, recess key and shoulder relief definition retained; interior drainage floor and snap-fit definitions unchanged. R25 curve, main arc161° plus descending tangent30.42644 and return arc20°; total guide centerline160.255 mm from t6. Curve bore13, OD17, collar bore10.5, single rib ID9.8 width1.5, straight collar length5. Neck offset8.75, lead-out radius6.5, bore32.3 unchanged. Rib is nominal clearance rather than interference. Rim136.56287x80 at Z70 retained; rear seed and central3 mm web added, no old front opening. Nominal exit center ~9 mm above corrected plateau, actual fit unverified. Actual mesh bounds136.5629x80x97.6556, volume195143.049 mm³. Sampled clearance and mesh checks in development log; substantial overhang increase. No wall-thickness audit, slicer, physical or hydraulic qualification. Proposed controller on jug needs separate mount, actual pump inlet position and gross weighing load verification; no new shared interface.

## V4.0 CAD overrides (historical reference)

V3.9 rim136.56287x80, snap-fit, shoulder profile and saddle drop3.5 retained. Oblique tube tangent10° from vertical, offset -6.7 neck-local and Y5.5 toward sidewall. R25 main120° and reverse20° arcs, guide length112.878, rear exit X=-95/Y5.5/Z32.8. Ø13 circular clearance with adaptive peaked roof (33° target at horizontal), OD17 nominal circular section with peak extension; collar ID10.5, one rib ID9.8 x1.5, grip5. Sidewall fillet and floor keel integrated, cavity occupancy increased; lid lip reserve5.2 provisional. Actual mesh136.5629x80x97.6556, solid volume212777.189 mm³. See Development_Log.md for clearance/mesh validation and residual overhangs. Support-free printing target, not verified. Physical tube feed, seating, retention, suction, refill performance and controller mounting remain pending.

## V4.1 current CAD overrides (experimental)

V4.0 unchanged except side_anchor() parallelogram with 35° transverse incline from original inner edge Y32 to outer edge Y40, clipped to original bowl envelope. Local future lid skirt clearance reduced; rim dimensions retained. Mesh solid volume211595.430 mm³; targeted shallow shelf eliminated, residual >60° area342.12 mm². See Development_Log.md for validation, rejected first trial and checksum. No support-free or physical qualification.

## L01 integrated lid / controller enclosure study — 2026-12-16
ChatGPT; base `45b7768c6921eb38845aada27bb78342cdec252f`. [Study](studies/Integrated_Lid_L01/README.md). Owner approved cross-tank, +Y-down C02k mounting, bottomless hood, top display and integrated double-lip reservoir lid; L01 CAD-only provisional. Existing hydraulic clocking preserved; future full valve reprint may consider −12° (30/150/270), subject to coordinated passage/marks/calibration review. No release, shared hydraulic or firmware change. See study record for dimensions, limitations and validation.

## L02 packaging inputs — 2026-12-17
Owner confirmed reservoir -> pump -> YF-S401 candidate -> selector -> plant and approved provisional electronics bay 80x60 mounting area, 35 internal depth plus 3 cap, 70x50 board target. See [study record](studies/Integrated_Lid_L01/README.md). L01 direct dip-tube-to-selector geometry invalid; collar relocation and complete routing pending. Preserve current valve clocking; reconsider future -12 degree candidate only on actual routing evidence. Connector, power supply and full assembly fit remain unverified. Documentation only; no released interface or CAD change.

## 2026-12-17 — corrected reservoir dimensions (owner)

Owner corrects base exterior to 185 long × 122 wide mm (previous 178×122); top reported 220 long ×155 wide, wall thickness 2.4 mm. Treat top as exterior provisionally pending confirmation of measurement datum/rim profile; if exterior and uniform thickness, nominal top interior 215.2×150.2. Supersedes L01 assumed 231×166 and wall1.5; top length and width both 11 mm smaller. With unchanged provisional 3 mm radial lid extension, overall lid would be 226×161; not a finalized geometry. Corner radii, actual lip shape, taper and loaded wall profile remain unverified. Existing 163 mm L01 hood already exceeds corrected 155 mm tank width before electronics/hydraulic redesign; evaluate dry-side overhang and stability, actual refill clearance, skirt-to-collar spacing and wall support in L02. Preserve original CAD, no STL, no print or load validation. W2 base correction separately recorded in b8df88231169b9a4100808350d3b8b840858c01f; no W2 or main changes in this checkpoint.

## L02-T01 temporary full-perimeter rim fit coupon — 2026-12-18

ChatGPT; base `c8bb958cc82e13b07bdd2ebd3381e9b1179e8983`. Owner requested a temporary print to establish lid-to-tank edge fit before adding surface, refill funnel and retention. [Source](studies/Integrated_Lid_L01/L02-T01_Rim_Fit_Coupon.scad) (blob a11b6d9bd7748ce71f91f0944e1085b3704cd9ee). Use owner-reported 220 L × 155 W and 2.4 wall; exterior datum assumed. Nominal inside 215.2 ×150.2. Retain L01 provisional R20, taper per side X .066/Y .080 mm/mm, clearance .5 per side of each wall face, 2 mm skirt top thickness, 3 mm exterior top projection. Trial only: reduce skirt depth 20→10 and top bridge 3→2 mm, open center with 0.3 mm inward web overlap; ring taper scales lip together, slightly thinning it at free end. Top nominal external skirt inner opening 221×156; inner skirt outside 214.2×149.2; nominal channel width 3.4. No broad lid surface, funnel, collar, snap/retention, hood or equipment mount. Full perimeter checks longitudinal/transverse span, corners, seating and local taper over first 10 mm; does not qualify future 20 mm skirts. Print top bridge face down, no support intended; actual slicer/physical fit unverified. OpenSCAD 2021.01 CGAL simple, first hull-based export had four degenerate triangles and was rejected; final scaled rings with one extrusion slice produce validated binary STL, 3168 triangles, one connected component, edge-paired consistent winding, positive volume 39719.780 mm³, no duplicates or degenerate triangles, envelope 161×226×12, Zmin0, 158484 bytes. SHA256 96fc674d5f16edfdfd702f717b23cff99f59a8eb44712759c2275dccc1645d41. STL delivered locally, binary import pending. Dry-fit empty tank in natural shape without forcing; note corner contact, rocking, seating depth, tight/loose side and measured gap before integrating geometry. R20, taper, datum and rim shape remain unverified. No hydraulic, controller, load, W2, main or shared interface changes.

## L02-T02 full-circumference chamfered rim fit coupon — 2026-12-18

ChatGPT; base `134e688234e60b5fa1b0ff1e2f5249a4ff0b5bd0`. Owner approved 0.75 mm lead-in chamfers on both channel-facing skirt tips, 1.0 mm chamfer on installed lid upper exterior perimeter, 0.5 mm lower exterior edge chamfer, all around straight sides and corners. [Source](studies/Integrated_Lid_L01/L02-T02_Chamfered_Rim_Fit_Coupon.scad), blob 3449c2164e211aa8f41325ab0372772b4c2422d2. Implementation: explicit swept/triangulated U-profile using T01 exact scaled skirt outline, with nominal equal horizontal-normal and axial chamfer dimensions (taper makes absolute slope slightly different from45°). Edge easing on both the lower exterior web shoulder and exposed outer skirt free tip (0.5 mm) to cover the exposed lower edges; narrow outer skirt tip remains ~0.73 mm. Inner web edge unchanged. Keep corrected nominal top220×155, wall2.4, assumed R20 and taper, .5 side clearances, 10 mm skirt depth, 2 mm web, seating surface, open center and 226×161×12 overall envelope. Midline cross-section comparison of binary T01/T02 at print Z2.1,6,11.2 confirms straight-side unchamfered faces within0.00002 mm; near-tip Z11.99 channel width~4.897 mm X /4.894 mm Y versus~3.417/3.414 in T01. OpenSCAD 2021.01 direct polyhedron export; separate CGAL identity Boolean confirms simple solid, two volumes including exterior. Final binary mesh 3200 triangles, one connected component, all edges paired, consistent winding, no degenerate/duplicate triangles, positive volume38776.084 mm³, Zmin0, 160084 bytes; SHA256 14bbe65a9b299d2a3ae0f5a6f650689b24679d4b2ee6ab8755b4ef00494dd870. STL delivered locally, binary import pending. No physical fit, strength, slicer or load verification; dry-fit without forcing. No final lid, funnel, retention, main, W2 or shared interface change. T01 remains preserved.


## L02-T03 R25 rim fit coupon — 2026-12-18

Owner approved nominal top exterior R25 (photo-supported estimate, not precision measurement), inner R22.6 assuming uniform 2.4 wall; bottom R20 unchanged. T02 geometry retained except rim_r=25; top 220×155, envelope 226×161×12, 0.5 clearance per face, 10 mm skirts and all chamfers retained. Source: `studies/Integrated_Lid_L01/L02-T03_R25_Rim_Fit_Coupon.scad`. Local OpenSCAD export and binary mesh check: 3200 triangles, watertight, consistent winding, one component, positive volume 38305.158 mm³, Zmin0. STL SHA256 c72329f1642090f372ee0bba04f8897ae514ba4ca67fbf810d76225db9e3316c. Binary import pending. Physical fit, taper, slicer and load qualification pending; no final lid or shared interface changes.


## L02-T04 snug R25 rim fit coupon — 2026-12-18

ChatGPT; implementation base `5ff9f76ace3a053e401bad1e8c23574bd5fbed6c`. Owner physically printed T03 and reported the size perfect with slight play. Owner approved reducing nominal clearance from 0.5 to 0.3 mm per wall face, total 1.0 to 0.6 mm, channel 3.4 to 3.0 mm for nominal 2.4 mm tank wall. T04 only moves the two channel-facing skirt surfaces 0.2 mm each at seat; skirt nominal thickness becomes 2.2 mm. Preserve exterior 226×161×12, reservoir R25/R22.6 nominal, inner open perimeter, 10 mm skirt depth, taper scale bases and .75/1/.5 mm chamfers; no funnel, top surface or retention. Source: `L02-T04_R25_Snug_Rim_Fit_Coupon.scad` in Integrated_Lid_L01 study. Digital validation: CGAL simple identity Boolean, 3200 triangles, one connected component, paired edges, consistent winding, positive volume 41080.263 mm³, no degenerate or duplicate triangles, Zmin0; 160084 bytes, SHA256 9f74b6b3c872ecbd11afbe1400a7693f59644caf32b68fd5956c07c8f8e707a7. Comparison to freshly rendered committed T03 at Z2.1/6/11.2/11.99: non-channel midline surfaces unchanged to 0.00001 mm; channel decreases approximately 0.4 mm (taper-dependent); X channel at Z2.1 3.40020→3.00024 mm. Local T03 re-export has a different binary SHA from prior delivered T03; comparison uses the committed source. T04 STL delivered locally; binary import pending. T04 physical fit, actual 20 mm final skirt fit and load qualification pending. Print web face down; dry-fit empty tank without forcing. No controller, hydraulic, W2, main or shared interface change.
