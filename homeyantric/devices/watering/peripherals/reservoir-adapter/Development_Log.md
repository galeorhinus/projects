# Reservoir development log

Chronology recovered from owner conversation, 2026-12-03 to 2026-12-06; migrated by ChatGPT on 2026-12-06, base `c8a5fa1f02fa50938325fdcef3f9e6484d87ef59`. No geometry changed. Dates below reflect conversation order, not independently timestamped tests.

## Revision history
| Revision | Change / rationale | Evidence and disposition |
| --- | --- | --- |
| V1.0 | Short cap catches first Ø39.6 ridge; closed top, OD44, height10, skirt6, cavity40, snap39, inner lip34.3 OD x 7 depth x 1.5 wall | User could not fit. Original STL exists; no recovered SCAD. Superseded. |
| V1.1 | Deep cap captures second ridge; six slotted fingers; solid top; OD46.4, height15.7, cavity42.8, snap40.6, 34.1 OD x 7 inner lip | User asked for deep cap and confirmed lower neck OD38. Physical V1.1 outcome not established. |
| V1.2 | Cut Ø31.1 through-hole for cheap fit test; retain V1.1 interface | User: thin jug bends when installing; once on rotates easily, removal difficult. |
| V1.3 | Snap ID41.5 vs 40.6, flex wall1.5 vs 1.8, slot root1.2 vs 2.2, external grip pads ID41.7; separate retention and friction; bore31.1 | User photo and report: works and fits well. No quantitative force/rotation or leak test. |
| V2.0 | Full bore35.2 removes inner lip, adds three bayonet lugs for detachable funnel | User wanted large refill opening; no independent fit result for V2.0. Removing lip risks neck deformation. |
| F1.0 | Separate 55 OD x 7.7 high bayonet socket test, ID47, bore35.2, 0.4 axial clearance, 22° travel, 3 lugs | Prior conversation reported sampled collision checks; physical docking not confirmed. Superseded by one-piece decision. No detent. |
| V2.1 | Restore thin 0.9 wall inner lip, extend 7→12, six inner lands OD34.8; bore32.3; outer grip and bayonet retained | User: "that worked." Last physically validated attachment baseline. No measured forces or load/leak tests. |
| V3.0 | User clarified single combined funnel + ring, no feet, rest on jug and leverage recess. Keep V2.1 mating geometry minus lugs; 130 x 80 rim, 51° photo angle, 20 mm inclined tube collar at lower edge (offset10.75) | Digital render/export previously reported, original STL independently checked now. User screenshot shows abrupt transition and awkward tube insertion. No physical fit reported. |
| V3.1 | User requested vertical access via curved guide and merged inclined sections; continuous outer hull, R35 guide, 10.8 curve bore, 20 mm grip, rim Z65, raised drainage floor | Superseded by V3.2. Original supplied STL contains disconnected zero-volume artifacts; see recheck below. No print/fit confirmed. |
| V3.2 | User wants rim-down minimal support, willing to use ~60° from vertical. Steepen cavity/floor, rim Z65→70, rear underside lightening cavity. Same 130 x 80 footprint, neck and tube parameters | Latest candidate; prior render/export, independent stored-mesh check passes. No physical result yet. |

## Decisions and rationale

- Early inverted funnel/barb possibility superseded by upright refill basin and dip tube. Bottle opening not threaded. Thin flexible material bends before stiff cap flexes; use longer deep second-ridge attachment with compliant fingers. Internal lip supports neck against collapse and provides alignment/grip.
- User originally chose modular funnel and allowed non-leak-tight docking. V2.0/F1.0 tested concept digitally; user later explicitly clarified funnel plus docking ring should be ONE component. Do not resume bayonet/drop-on designs absent new request.
- Broad saddle instead of feet. Top/oblique images show recesses; user wants to leverage them for location and anti-rotation. No detailed body measurements confirmed. Keep shallow key to allow inclined insertion; angled assembly clearance unresolved.
- Wide fast-refill basin, horizontal rim, unobstructed inclined throat (earlier schematic failed to show connection, corrected intent). Tube routed near right/lower edge of opening, parallel to neck there; vertical entry subsequently requested for easier feeding. Only tube passes through drain; collar ends above opening. No unnecessary hollows/sharp exterior steps; preserve functional keepouts for snap fingers, jug and water passage. Continuous shell may require material/printability tradeoff.

## Migration validation (new, on available original bytes)

All 9 SCAD files copied with exact Git blob SHA matches to originals; no code modifications. OpenSCAD 2021.01 CSG export checks passed for V2.1 and V3.2 (not a new full CGAL render). Trimesh 4.11.1 default mesh processing of original STL files; no mesh repair. Bounds and volumes are geometric, not as-built. Original exports are pending binary transfer; checksum manifest records exact bytes.

| Original STL | XY/Z bounds mm (approx) | Volume mm³ | Watertight / consistent winding / connected components |
| --- | --- | ---: | --- |
| V1.0 | 44 x 44 x 10 | 7371.20 | yes / yes / 1 |
| V1.1 | 46.4 x 46.4 x 15.7 | 9288.69 | yes / yes / 1 |
| V1.2 | 46.4 x 46.4 x 15.7 | 7010.01 | yes / yes / 1 |
| V1.3 | 46.4 x 46.4 x 15.7 | 6470.38 | yes / yes / 1 |
| V2.0 | 48.898 x 48.3 x 15.7 | 4960.00 | yes / yes / 1 |
| F1.0 | 55 x 55 x 7.7 | 5777.18 | yes / yes / 1 |
| V2.1 | 48.898 x 48.3 x 15.7 | 6579.92 | yes / yes / 1 |
| V3.0 | 133 x 80 x 92.656 | 109221.93 | yes / yes / 1 |
| V3.1 | 130.01 x 80 x 92.656 | 122000.01 | **no** / yes / **9** |
| V3.2 | 130.01 x 80 x 97.656 | 169377.67 | yes / yes / 1 |

V3.1 original supplied STL contains a 23836-face watertight main body and eight separate zero-volume two-face components. Earlier conversation reported one watertight solid after artifact removal; supplied bytes contradict this. Preserve unchanged as historical evidence, not print-ready. V3.2 has 23690 faces and one watertight connected solid; no new repair applied. Earlier V3.0 and V3.1 descriptions reported artifact cleanup; export procedures/cleanup are not part of SCAD source. Do not assume re-rendered bytes identical.

### Rim-down overhang recheck

Compute sum of face areas for downward normals nz < -sin(threshold), excluding faces whose maximum vertex Z <= 0.001 mm (bed plane). Angles measured from build vertical. This reproduces prior V3.1/V3.2 comparison from original exports; not a slicer simulation.

| Threshold | V3.1 mm² | V3.2 mm² |
| --- | ---: | ---: |
| 45° | 5007.21 | 6215.64 |
| 55° | 4088.98 | 3567.19 |
| 60° | 4078.69 | 34.14 |
| 65° | 4068.06 | 23.48 |
| 80° | 4047.41 | 2.83 |

Above 60° area reduction ~99.16%; above 45° area increases. V3.2 solid volume ~38.83% greater than V3.1, despite rear pocket; prior stated ~39%. Temporary basin capacity reduction expected but not measured. At 100% solid, PETG mass estimates depend on actual density; sparse infill recommended. No promise of support-free print, correct bridge behavior, hydraulic sealing or physical fit.

## Repository discrepancies and migration limits

- At migration base, reservoir README and Handover were placeholders; master said progress not imported, interface row said bottle geometry pending. Reconcile via links/status only; preserve H021 and all other owners' content. No contradiction with existing shared nominal tubing size or passive architecture. Other sessions committed changes during import, so use current base for atomic update.
- Original nominal tube OD 9.525 (user corrected earlier ~9.25 measurement), ID from shared interface. Keep both nominal and measured values. Grip based on nominal may be too loose on actual tube; test, no silent compensation.
- Physical jug ridge dimensions confirmed; body geometry, 51° estimate, recess and installation path remain provisional. Earlier 38.02 inter-ridge interpretation was assumption; confirmed 38.0 below second ridge. V2.1 circumscribed 51.4 is not bounding width. V2.1 source comment calls inner fit experimental; subsequent user report confirms fit only. Do not edit historical code comments to rewrite evidence.
- Earlier two-part bayonet proposal superseded by user direction for integrated part. V3.x copies V2.1 mating profiles without lugs; integration alters load path. No evidence of full funnel print or installed performance.
- All SCAD source files are in cad/. V1.0 source was not recovered; exact STL is in binary transfer archive. Original ten STLs and three CAD PNGs are enumerated in manifest; connector supports text blobs but no direct local binary import, so archive must be transferred separately by owner/Codex. Household photos/screenshots excluded from public repo for privacy; measurements and design reasoning captured here.
- No firmware, GPIO, selector, controller enclosure, scale or release checksum edits. No build of controller, no new physical testing.

## V3.2 first physical print feedback — 2026-12-06

ChatGPT, reservoir owner; implementation base `a1ae3d3d18497a086465aacee8b4ad5a718f316e`. User reports the print came out largely well and supplied three photos of funnel mounted on water jug. Local interference remains; apparent contact at near-neck shoulder/underside and possibly recess key; exact location and depth require user confirmation. Tube insertion takes substantial effort; withdrawal is very easy. No quantitative force, printed bore dimensions, support settings, full seating/retention, leak, refill or pumping results supplied. Silicone compression/buckling and curved-guide friction are plausible causes, not verified. Proposed V3.3 (not implemented): localized 2–3 mm tapered shoulder relief, only if contact confirmed; reduce recess key 3 to 1.5 mm only if it contributes to interference. Proposed collar rib ID 9.3→9.5, main bore 9.8→10.2, curve bore 10.8→11.4; retain 15 OD, 20 length, R35, tube axis and V2.1 snap geometry. Larger rib ID may reduce already weak pull-out grip; test actual tube and consider separate external retention clip if needed. Preserve rim-down support optimization; verify wall thickness and overhangs after changes. No source changes or new CAD revision committed. Photos not published.

## V3.3 shoulder relief and tube insertion — 2026-12-06

ChatGPT reservoir owner; base `b7473ceac2cd8d402795e34456e8491bb0609831`. User marked shoulder interference on photo and requested longer flat top support and delayed downward transition; side support unnecessary. Approved proceeding after revised schematic. Implemented [V3.3](cad/Reservoir_Funnel_V3.3_Shoulder_Relief.scad) as separate revision. Original V3.2 outer hull seeds and cavity profile retained; underside clipping contour keeps original points through X=-51, then [-43,24],[-38,23],[-32,20],[-25,14],[-19,6],[-12,-23/12], then original [16,-20],[200,-130]. All dimensions mm; default z-adjust 0. Near-flat plateau extension 8 mm relative to X=-51, maximum vertical relief 9 mm at X=-32. Recess key remains 3 mm (no confirmed interference there). Relief is estimated, not measured clearance or swept-insertion qualification. Tube collar bore 9.8→10.2, rib ID 9.3→9.5, curved bore 10.8→11.4; unchanged OD15, length20, R35, axis, flange and V2.1 mating profile, neck angle51, drain32.3, rim130×80 at Z70. Nominal curve radial wall 1.8 mm before exit flare; at flared end 1.2 mm nominal if concentric with OD15. Grip may be weaker; consider independent retention if required. No other subsystem interface changes.

Digital checks: OpenSCAD CSG and full CGAL render completed (simple object, volumes 2 including exterior). Raw STL exhibited triangulation artifacts and failed watertightness. For delivered new STL, merged vertices at four decimal places, removed all coincident face groups with multiplicity >1 and degenerate faces, removed unreferenced vertices; no intentional geometry change. Re-loaded binary STL: 23480 triangles, one connected watertight solid, consistent winding, bounds 130.0104×80×97.6556 mm, volume 161623.38 mm³. Downward face area above 45/55/60/65/80 degrees from build vertical excluding bed: 6217.51/3567.19/34.14/23.48/2.83 mm². V3.2 >60° area 34.14 mm²; essentially unchanged. V3.3 solid volume about 4.6% lower. No slicer or physical tests performed for V3.3. Exact printed fit, minimum actual wall, tube insertion and pull-out retention remain unverified.

Export supplied to user: `Reservoir_Funnel_V3.3_Shoulder_Relief_Rim_Down.stl` (1174084 bytes; SHA-256 `ee899e6ad0f4e55e798b74684382e1b5b6c6338c9cbfdbf545f6be960a9e0be1`). Binary transfer to repository pending, as with earlier exports; do not assume raw render byte-identical. SCAD Git blob `be7da80b95778b8e12296db527fb3761c5db4ea0` matches local source. Next gate: print rim-down with prior successful slicer settings, verify seating and insertion clearance and tube feed/retention, then supervised refill and pump tests.

## V3.4 floor-following shoulder shell — 2026-12-06

ChatGPT reservoir owner; base `9fee283cb86ee17d69e9f71cdf3308430deb7139`. User marked excess material on underside of existing printed funnel (revision of photographed part not independently confirmed) and requested trimming exterior to follow interior without reducing basin capacity. Approved V3.4 proposal. New separate source [V3.4](cad/Reservoir_Funnel_V3.4_Thin_Shell.scad), exact blob 48ec52b00f537f54742075c40b6753e2f4082818. Only underside clipping profile changed geometrically from V3.3: preserve points through X=-51, then [-48,34.9],[-38,31.0],[-32,27.5],[-25,23.5],[-19,20.0],[-17,18.7],[-12,-23/12], then existing [16,-20],[200,-130]. Original hull seeds, top contact through X=-51, recess key 3, bowl_void, lightening cavity, tube path and mating geometry unchanged. Nominal floor-to-clip profile minimum separation 2.254 mm (2D line distance; not a full mesh wall-thickness audit); target approximately 3 mm, not uniform thickness. V3.3 near-flat 8 mm extension is superseded by this more extensive shoulder relief. Exact capacity not measured; cavity definition unchanged. No changes to shared interfaces.

OpenSCAD CSG and full CGAL render successful, simple object, volumes 2 including exterior. Raw STL had numerical artifacts; merged vertices at four decimals, removed coincident face groups and degenerate faces, removed isolated six-face component of signed volume -3.04e-7 mm³, retained watertight main component. Reloaded binary STL: 23342 triangles, one connected watertight solid, consistent winding, bounds 130.0104×80×97.6556 mm; volume 148649.37 mm³ (8.03% less than V3.3). Area of downward-facing triangles above 45/55/60/65/80 degrees from build vertical excluding bed: 6217.51/3567.19/34.14/23.48/2.83 mm². Support metrics essentially unchanged; slicer and physical verification pending. Actual mesh comparison at print Y=24 generated for owner. Export `Reservoir_Funnel_V3.4_Thin_Shell_Rim_Down.stl`, 1167184 bytes, SHA-256 `4c9f3fdbd46002fbab8d957ddf8405bbc122cf144bea9731adb159e7321f3d68`; binary import pending. Next: inspect slicer, verify thinner shell and installation, tube insertion/retention, supervised water tests. No new physical tests or full wall-thickness audit performed.

## V3.5 continuous shoulder-to-neck relief — 2026-12-06

ChatGPT reservoir owner; implementation base `16d9af5f7d61597c620b2f40952b11d01e1ec35c`. User identified unwanted notch in V3.4 near inclined snap-fit and approved trimming rather than filling it. New independent revision [V3.5](cad/Reservoir_Funnel_V3.5_Continuous_Relief.scad), Git blob 9372cb58a939f75458e61443be80fe4ee15bce75 (matches local source). Only geometric source edit: replace underside relief point [-12,-23/12] with [-10,9] between [-17,18.7] and existing [16,-20]. This removes the abrupt descent and extends the slope toward the flange. Cavity, original hull seeds, recess, rear lightening, tube guide, keepout and V2.1 adapter definitions unchanged. Actual section at print Y=24 shows main projection reduced, with a small residual kink at the flange junction; further trimming there not attempted to avoid risking throat thickness. No measured clearance, full wall-thickness or swept insertion audit. No shared interface changes.

OpenSCAD CSG and CGAL render succeeded; simple object, two volumes including exterior. Raw STL not watertight. Four-decimal vertex merge, duplicate-group and degenerate-face removal yielded main body with one non-manifold edge plus a detached 12-face artifact (~0.000005 mm³); retain main body only. Local weld of two vertex pairs around the edge (each separation 0.021717 mm) and removal of resulting coincident/degenerate faces resolved edge topology. This is an explicit minor mesh repair, not an exact raw CAD export; no deliberate change to functional dimensions. Reloaded binary STL: 23258 triangles, one connected watertight solid, consistent winding, volume 147590.64 mm³, bounds 130.0104×80×97.6556 mm. Downward-facing area exceeding 45/55/60/65/80° from build vertical excluding bed: 6217.51/3567.19/34.14/23.48/2.83 mm² (same as V3.4 to shown precision). Solid volume reduced ~0.71% relative to V3.4. Actual section comparison generated locally. STL `Reservoir_Funnel_V3.5_Continuous_Relief_Rim_Down.stl`, 1162984 bytes, SHA-256 `ec6b6560a165892361239e7bb4e8b562aabf8b35650ffd45aafc47e115632092`. Binary import pending. No physical print, slicer or wet test. Next gate: inspect revised shoulder and flange in slicer, dry-fit, verify tube feed and retention, then supervised refill and pumping.
