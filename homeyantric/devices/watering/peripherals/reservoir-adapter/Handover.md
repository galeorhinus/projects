# Reservoir adapter handoff

Updated 2026-12-10 | ChatGPT (reservoir owner) | Migration base `c8a5fa1f02fa50938325fdcef3f9e6484d87ef59`.
Independent peripheral revision series V1.x–V4.x, not controller H021. No redesign in this import.

## Resume here

- **Current experimental CAD:** [V4.1 continuous reinforcement slope](cad/Reservoir_Funnel_V4.1_Sloped_Anchor.scad). One printed part: V2.1 neck fit + refill basin + jug-supported saddle + curved silicone dip-tube guide. No bayonet, no separate feet, no separate collar. Rim-down print pose is default. V3.5 user-reported successful physical funnel baseline. V3.7 printed tube snag reported; V3.8 raises guide and smooths internal lead-out. V3.9 rear-facing guide and corrected support heights superseded experimentally by V4.0 upper-edge route with sidewall integration and peaked bore roof; physical validation pending.
- **Last user-confirmed physical fit:** [V2.1 docking ring](cad/Reservoir_Adapter_V2.1_Docking_Ring.scad). V1.3 also fit well. V2.1 long thin inner lip with friction lands restored neck support after V2.0 omitted it. Preserve mating geometry, including thin lip, pads, flexible fingers and slot roots; do not assume an integrated funnel will necessarily fit as well.
- **Next gate:** inspect V4.1 rim-down slicer preview for residual overhangs, bridges and isolated islands (support-free not established); verify corrected saddle seating, tube feed and retention, kink/suction behavior and spillage around low rear exit. V3.5 user-reported successful; preserve as physical baseline. No wet or unattended system test confirmed.
- Read [Current_Specifications.md](Current_Specifications.md) for measured versus provisional geometry and shared interfaces; [Development_Log.md](Development_Log.md) for revision history, decisions, evidence and discrepancies. The source is the exact geometry authority. Read ../../AGENTS.md, ../../handoff/Handover.md and [shared interface register](../../docs/Interface_Specifications.md).
- Local original print exports and three section/overhang PNGs were inspected during migration but cannot be transferred as local binary bytes through the available GitHub connector. [Original artifact checksums](Original_Artifacts_SHA256.txt) enumerate intended paths. A separate binary-only archive named Reservoir_Original_Print_Exports_2026-12-06.zip was supplied to the owner for exact import; extract into this directory, verify checksums and commit only those files. Do not regenerate and call them the originals. V1.0 STL has no recovered parametric source. Nine available SCAD files imported byte-for-byte with matching Git blob IDs. No household photographs or conversation dumps were published.
- V3.1 historical STL has 8 disconnected zero-volume two-face artifacts in the supplied bytes; full mesh fails current watertight check despite earlier report. Its main component is watertight. Do not print V3.1 without deliberate validation/repair. V3.2 supplied STL passed current independent mesh checks. See log.
- No electrical or mechanical dependency on controller housing. The existing nominal 1/4 in ID x 3/8 in OD silicone is the shared hydraulic connection. This reservoir is upright and vented, with a suction/dip tube. Confirm actual tubing and pump inlet fit, pump priming, flow and siphon safety with controller/integration owner; no GPIO or firmware changes.

## Next actions (ordered)
1. Import original STL/PNG bytes from archive, compare SHA-256 to manifest; use V3.2 for slicer evaluation. If generating a new STL from SCAD, label it as a new export and validate it (historical mesh cleanup was reported, not in source).
2. With jug in operating orientation and preferably filled, measure actual neck inclination, height of flange face relative to jug plateau, recess position/width/depth, available support length/width and transverse curvature. Photo estimates are not measured. Verify swept insertion path along neck and recess engagement; no forced installation on flexible jug.
3. Dry-fit integrated part, confirm thin inner lip and outer fingers remain compliant; record actual installation/removal force and rotation/retention behavior, seating contact and printed dimensions. If changes are needed, revise V3.2 independently; retain V2.1 known-good baseline.
4. Verify tube OD at multiple points, tube feed through vertical collar/R35 guide, pull-out resistance, lack of kinks or lumen restriction, depth to bottom, and guide printability. Test coupon if needed. Check drain is unobstructed and free of pooling with tube installed.
5. Supervised refill and pumping tests: pouring rate/overflow, adequate atmospheric air admission (no separate vent geometry committed), suction/priming, water-tightness of printed shell as needed, low-water and siphon/overflow protections. Avoid unsupported claims of leak-proofness; interface sealing not a requirement, but prevent water escaping onto surroundings/electronics. Confirm no load concentration on flexible neck.
6. Coordinate any change to tubing, reservoir load-cell arrangement, pump or system safety with affected owners; update shared register only for shared interfaces. Record physical results and source revisions in Git in the same scoped commit.

No controller CAD, H021 release checksums, electronics, firmware or optional scale geometry changed by this migration.

## V3.2 first physical print feedback — 2026-12-06

ChatGPT, reservoir owner; implementation base `a1ae3d3d18497a086465aacee8b4ad5a718f316e`. User reports the print came out largely well and supplied three photos of funnel mounted on water jug. Local interference remains; apparent contact at near-neck shoulder/underside and possibly recess key; exact location and depth require user confirmation. Tube insertion takes substantial effort; withdrawal is very easy. No quantitative force, printed bore dimensions, support settings, full seating/retention, leak, refill or pumping results supplied. Silicone compression/buckling and curved-guide friction are plausible causes, not verified. Proposed V3.3 (not implemented): localized 2–3 mm tapered shoulder relief, only if contact confirmed; reduce recess key 3 to 1.5 mm only if it contributes to interference. Proposed collar rib ID 9.3→9.5, main bore 9.8→10.2, curve bore 10.8→11.4; retain 15 OD, 20 length, R35, tube axis and V2.1 snap geometry. Larger rib ID may reduce already weak pull-out grip; test actual tube and consider separate external retention clip if needed. Preserve rim-down support optimization; verify wall thickness and overhangs after changes. No source changes or new CAD revision committed. Photos not published.

## V3.3 checkpoint — 2026-12-06

Current CAD revised with user-approved 8 mm near-flat shelf extension and delayed shoulder contour; three tube bore increases. Recess key and attachment unchanged. See current specs and development log for exact parameters and mesh checks. V3.3 STL delivered to user; binary import pending. No new physical validation.

## V3.4 checkpoint — 2026-12-06

User approved floor-following exterior relief instead of jug shoulder support. Top contact, recess, cavity definition, V3.3 tube guide and V2.1 mating geometry retained. See current specs and development log for profile, nominal thickness and mesh validation. V3.4 STL delivered; binary import pending. Physical fit, strength and hydraulic performance unverified.

## V3.5 checkpoint — 2026-12-06

Approved local shoulder-to-neck trim implemented. Main abrupt transition reduced; small residual flange kink remains. Source and repaired STL digitally checked; see Development_Log.md for explicit local weld and checksum. No physical verification, binary transfer pending. V3.4 preserved.

## V3.6 checkpoint — 2026-12-07

User confirmed V3.5 worked. V3.6 changes only tube routing and front wall extension; physical qualification pending. See current specs and development log for exact profile, repair, increased overhang area, low-port spill concern and export checksum. Binary import pending.

## V3.7 checkpoint — 2026-12-07

Approved continuous front with enlarged rim and 5 mm horizontal grip implemented. V3.5 attachment profile retained. V3.7 source and repaired STL digitally validated; see current specs and development log. Low exit leakage, single-rib retention, supports and physical fit pending. Binary transfer pending.

## V3.8 checkpoint — 2026-12-07

V3.7 internal tube snag confirmed by user and sampled mesh constriction. V3.8 approved axis shift and tapered exit implemented; sampled neck clearance improved, repaired STL digitally validated. See development log. Physical push-through, retention and low-port leakage remain unverified; binary transfer pending.

## V3.9 checkpoint — 2026-12-10

User approved rear-facing tube routing for proposed controller location on top of jug, 3.5 mm support correction, larger 13 mm curve bore and relaxed 9.8 mm rib. Source and cleaned mesh digitally validated; actual guide is long (~160 mm) with 161° main arc and 20° return arc to reach low outlet. See Development_Log.md for exact path, sampled clearance, overhang increase and checksum. Physical tests pending; no controller mount or lid CAD. Binary transfer pending. Jug nominal capacity 9.46 L per user product label; existing 10 kg scale requires gross-load verification before full fill. No shared interface change.

## V4.0 checkpoint — 2026-12-10

Owner approved wall-integrated upper-edge guide and 30°-above-bed support-free design target. R25 retained, oblique entry10°, offset -6.7/Y5.5, guide112.878 mm, peaked roof33° at horizontal, V3.9 saddle and rim preserved. Repaired STL digitally validated and sampled tube clearance passed. Remaining >60° overhang area462.74 mm², so support-free printing requires slicer/physical verification. Side fillet adds solid material and occupies basin space. See development log for exact source, parameters, mesh repair, and checksum. Binary import pending; no V4.0 physical testing.

## V4.1 checkpoint — 2026-12-10

Owner-approved local shelf removal: side anchor now continues 35° incline to wall, preserving tube geometry and saddle. Targeted overhang patch eliminated in mesh analysis, total >60° area342.12 mm²; residual rear guide overhang remains. Future lid locating skirt may need local relief, rim itself unchanged. Source and repaired STL digitally validated; binary import and physical testing pending. See development log.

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
