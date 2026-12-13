# Weighing platform handoff

2026-12-10 | ChatGPT | Independent optional wired peripheral W1.1.

Current [CAD](cad/Weighing_Platform_W1.1_Overload_Stops.scad) is an unloaded geometry study only, two identical halves. Read [specifications](Current_Specifications.md) and [development log](Development_Log.md). User approved handle-located narrow H-frame, central HX711 in one half, wiring between halves and single cable to controller above jug. Actual load cells still unmeasured; sensor mounts, overload stop hardware and calibration, cover/retention, cable strain relief and stability qualification pending. Do not use with filled jug yet. Controller must support operation without weight sensing; define safe fault behavior before integration. Shared interface ../../docs/Interface_Specifications.md unchanged. Next obtain sensor photographs and dimensions and verify fit of empty jug. STL binary transfer pending.

W1.1 adds provisional M4 stop mounting recesses; no calibrated protection yet. See development log. W1.0 preserved.

W1.2-T01: [single sensor unloaded coupon](cad/W1.2-T01_Sensor_Mount.scad) available. Sensor dimensions now recorded in specifications; test slide fit, strain gauge and wire clearance, rubber foot projection and original bearing surfaces. Full W1.2 with bottom-loaded captive nut and candidate M5 hardware is pending fit results. W1.1 remains latest complete frame study.

Latest coupon: [W1.2-T02](cad/W1.2-T02_Sensor_Mount.scad), 30° slot roof replaces T01 flat overhang. Print and unloaded fit pending. Full frame unchanged.

Latest coupon [T03](cad/W1.2-T03_Sensor_Mount.scad) extends right slot through retaining column; M2.5×8 candidate screw crosses slot. Physical fit, floor clearance, retention and original bearing verification pending. Full frame W1.1 unchanged.

## W1.2 integrated fit prototype — 2026-12-10
Latest [source](cad/Weighing_Platform_W1.2.scad) integrates T03 side-entry geometry, M5 bottom-loaded captive nuts and removable covers with captive heat-shrink cable collar. Owner reports heat shrink worked, measured cable3.1 and sleeve4.7 OD; sleeve length and pull force unmeasured. Print one frame half and cover first, then unloaded sensor/fastener/cable/PCB fit; verify actual foot height and support stability before load calibration. Outer footprint preserved but lateral sensor pitch reduced to approximately64, local mount depth increased3.5, ears and cable side pod added. M5 screw length16 candidate. See specs/log for provisional dimensions and validation. Full W1.2 is not rated or commissioned. W1.1 and T01–T03 preserved. No controller-side changes; shared interface remains provisional.

## W1.3 inverted prototype — 2026-12-10
[Source](cad/Weighing_Platform_W1.3.scad). Owner corrected handle to flush with inverted jug base, approved bottom-down printing, raised registration, top-facing wiring and electronics and selective 30° slopes. New top-entry sensor pockets with separate screwed bearing caps are an engineering choice, not physical fit approval. Print and inspect one frame half, one cap and one cover first. Verify actual sensor bearing plane, cap load path and fastening, foot projection, stop gap and handle recess before load testing. W1.2 preserved. No controller changes.

## W1.3a CAD review — 2026-12-10
[Source](cad/Weighing_Platform_W1.3a.scad). Owner rejected inaccessible top-entry sensor caps; intact factory assembly must slide in from side without removing screws. T03 concept restored with top-access pin and open foot path. CAD review only. **Approval gate: supply SCAD only for CAD revisions; export STL only after explicit design approval. Visual review feedback is not physical test evidence.** Next review insertion, actual sensor envelope, bearing surfaces and stop clearance before export. W1.3 preserved.

## W1.3b CAD review — 2026-12-10
[Source](cad/Weighing_Platform_W1.3b.scad). Owner approved closed side-entry mounts, flat shelves and 18×2 relief, rounded wire routes, mirrored halves, centered HX711, 45° print chamfer and footprint expansion as necessary. Current CAD review only; previous revisions preserved. Digital checks identify possible 0.16 mm interference with estimated gauge height when seated against upper shelf; actual gauge measurement and relief decision needed before load qualification. Review central structural joint, register relocation, captive collar, stop adjustment and tilted pose. No STL until explicit owner approval. No shared interface change.

## W1.3c cover fastener simplification — 2026-12-10
[Source](cad/Weighing_Platform_W1.3c.scad). Owner approved two diagonal M2.5 screws, one per half, with optional third at cable collar disabled by default. All other W1.3b geometry unchanged. Verify cover seating and collar retention physically after CAD approval; gauge relief and prior load qualification blockers remain. No STL until explicit approval.

## W1.3d exposed mirrored joint — 2026-12-10
[Source](cad/Weighing_Platform_W1.3d.scad). Owner approved exposed fastening lugs with hex recesses on both halves and four mirrored cover screws, right pair closer to cable collar. Two exact mirrored halves restored. Nominal axial tool clearance and cover/frame intersection checks passed, physical access/fastener fit and joint strength unverified. Gauge relief and load qualification blockers remain. No STL until explicit approval.

## W1.3e flange, cable and hollow cover CAD review — 2026-12-10
[Source](cad/Weighing_Platform_W1.3e.scad). Owner visual review found blocky lugs and blocked cable outlet. Rounded and lowered lugs, extended outlet relief, hollow cover and two sensor-wire notches. Added isolated underside and exploded poses. Nominal cable/PCB clearance checked; actual wire bundle, hex recess strength and fastener fit, gauge clearance, printability and load qualification pending. No STL until explicit approval.

## W1.3e unloaded print authorization — 2026-12-10
Owner explicitly authorized STL exports. Same W1.3e source, no geometry modifications. Three print-oriented STLs delivered locally; checksums and repeatable export commands in [print record](W1.3e_Print_Record.md). Mesh checks passed. Slicer and physical tests pending. Do not load filled jug; verify sensor relief, joints, actual feet, stop clearance and calibration first. Binary repository import pending.

## W1.3f printability CAD review — 2026-12-10
[Source](cad/Weighing_Platform_W1.3f.scad). Owner slicer preview W1.3e shows tall tree supports and local notch supports; not a physical print. Added tapered lug/pod lead-ins, inclined sensor shoulders, lower lip chamfers, tapered stop recess entry and sensor_coupon_45/stop_section poses. Layer comparison improves at 30 degrees, not at 45 degrees; residual sensor notch support risk remains. Re-slice after explicit export approval. No STL this revision. No filled jug before qualification. W1.3e cover unchanged.

## W1.4 modular side-entry cartridge CAD review — 2026-12-10
[Source](cad/Weighing_Platform_W1.4.scad). Owner identified floating left lip in W1.3e slicer preview and requested four separate sensor blocks, chassis at45°, reversed5° taper in vertical section and horizontal insertion. Wider top/narrower bottom captures cartridge vertically; no axial taper or additional cartridge retaining screws. Nominal fit checks passed sampled withdrawal positions; actual friction, sensor relief, chassis roof strength and printability pending. No STL until explicit approval. W1.3f and W1.3e retained.

## W1.4 print authorization — 2026-12-10
Owner visually approved W1.4 and explicitly requested STLs. Four print-oriented binary STL files and complete ZIP delivered locally, unchanged source. [Print record](W1.4_Print_Record.md) gives quantities, checksums and checks. Mesh validation passed; slicer and unloaded physical fit pending. Print one cartridge first; verify fit and retention before printing all parts. No filled jug or load qualification. Repository binary import pending.

## W1.4 physical print feedback — 2026-12-11
Owner reports all parts printed as expected, cartridge-to-chassis fit good and friction judged sufficient to hold it. Preserve existing 5° dovetail and nominal 0.15mm per-side clearance. Sensor metal-frame fit slightly loose. Owner requests discussion of screwless captive sensor, shorter cartridge/pocket at unchanged sensor spacing, removal of redundant sensor relief step, tighter metal-frame fit, snug jug-handle registration and narrowed wire-channel entrances. No revised geometry or STL authorized at this discussion checkpoint. Long-term withdrawal retention, sensor functional/load tests, actual gauge clearance and overload calibration remain unverified.

## W1.4a compact captive cartridge CAD review — 2026-12-11
[Source](cad/Weighing_Platform_W1.4a.scad). Owner confirmed vertical play only, lateral fit satisfactory, individual sensor wire OD0.67mm; defer snug handle registration to separate revision. Shorter rear-loaded captive cartridge, tightened vertical slot, simplified relief and intermittent tapered wire gates. Preserve proven dovetail fit, sensor pitch, existing handle register, cover and chassis print orientation. CAD only; print approval pending. Actual wire insertion, sensor fit, retention, stop calibration and load qualification pending. Previous response interrupted during checkpoint; source recovered and exact blob verified.

## W1.4b cartridge end-shelf CAD review — 2026-12-11
[Source](cad/Weighing_Platform_W1.4b.scad). Owner visual feedback: upper closed-end shelf too deep by about0.25mm; side shelves satisfactory. Extended upper relief only, lower capture and original handle registration preserved. Static source change only, no full render or physical check. No STL authorization.

## W1.4c handle registration CAD review — 2026-12-11
[Active review source](cad/Weighing_Platform_W1.4c.scad) builds cumulatively on W1.4b; W1.4 remains printed baseline. Owner requests 20mm raised registers,18.3 entry /18.8 seated internal width and90mm longitudinal clear span. Opposed split end returns leave10mm opening for wires; existing 16mm side engagement length retained. Isolated registration test solid rendered watertight in OpenSCAD OFF; complete assembly, actual handle profile/vertical seating, insertion force, printability and load qualification pending. Review the assembly and 45-degree print pose, then unloaded fit after explicit STL approval. Earlier loaded sensor clearance and insertion checks still unresolved. No filled jug use before qualification. No new shared interface.

## W1.4d open-ended reinforced registration CAD review — 2026-12-11
[Active review source](cad/Weighing_Platform_W1.4d.scad). Owner rejected inward-facing end returns because handle remains approximately18.3mm wide along its length. Removed both returns, widened wall bases outward to4.0, retained top2.75, internal taper18.3/18.8, height20 and16mm wall length. Nominal outer longitudinal span90; no positive end stop. Check actual longitudinal engagement, jug bearing contact, insertion force, strength and 45-degree printability. Static source revision only; no full render or new physical verification. W1.4 remains printed baseline; prior sensor clearance and load blockers remain. No STL until explicitly approved.

## W1.4e longer filleted handle registration CAD review — 2026-12-11
[Active review source](cad/Weighing_Platform_W1.4e.scad). Length23.5 toward cover, 1.5 nominal cover gap, outer span90 unchanged. Rounded R2.5 inner roots preserve18.8 floor opening, widen to23.8 locally, smooth taper to18.3 entry; continuous outward buttress supports32mm local base width, top height20. No discrete ribs yet; avoid unnecessary stiffness or protrusions until actual jug clearance checked. Isolated exact register module on simplified spine rendered as one watertight OFF solid, not full frame or slicer validation. Confirm fit of rounded handle/recess and vertical bearing, insertion force, longitudinal engagement and full assembly/print pose before explicit STL approval. No load qualification or filled jug use. W1.4 remains printed baseline.

## W1.4f combined R5 handle/cartridge CAD review — 2026-12-11
[Active review source](cad/Weighing_Platform_W1.4f.scad). Owner requested R5 roots, nominal13.8 floor,23.8 maximum cavity at about6–7 above floor and combined cartridge correction. Max cavity reached at5 by R5 tangent and held to6.5; taper18.3 entry at20 height. Maintain23.5 wall length,90 span,1.5 cover gap,32 base and6 deep outward buttress. Minimum horizontal thickness2.75 analytically; isolated exact register module on representative half-spine with open 8mm trunk rendered watertight, one component. Cartridge cut compared identical to W1.4b; no non-register change from W1.4e. Full frame/assembly and print orientation not rendered, physical fit and strength pending. Earlier sensor clearance/load blockers remain. No STL generated; explicit approval required. W1.4 remains printed baseline.

## W1.4g narrower rounded handle/cartridge CAD review — 2026-12-11
[Active review source](cad/Weighing_Platform_W1.4g.scad). Owner requested floor11.3, R3.5, max18.8 instead of23.8. Arc reaches18.3 at3.5; smooth flare reaches18.8 at6.5, then tapers to18.3 at20. Existing exterior reinforcement and longitudinal geometry unchanged, cartridge0.25 upper shelf trim retained. Analytical nominal cross-section sampling minimum horizontal thickness2.75, maximum cavity18.8; source comparison confirms cartridge and non-register geometry unchanged. No new CAD render, slicer or physical tests. Full assembly, actual handle/recess seating, wire clearance, strength and load qualification pending. No STL until explicitly approved; W1.4 remains printed baseline.

## W1.4h stiffened chamfered handle registration CAD review — 2026-12-11
[Active review source](cad/Weighing_Platform_W1.4h.scad). Owner clarified jug handle, not printed wall, supplies insertion compliance. Increase nominal upper wall thickness2.75→4.0 outward; preserve18.3 retaining throat now at19.25 above floor. Apply 0.75×45° chamfers to inner and outer longitudinal top edges; top mouth19.8, remaining top land2.5 per side, overall outer width26.3 at throat and24.8 at top. Interior maximum below lead-in remains18.8 at6.5, floor11.3/R3.5 unchanged; 20 height,23.5 length,90 span,1.5 cover gap,32 base and lower buttress unchanged. Cartridge0.25 shelf relief retained. Analytical nominal section checked, cartridge source unchanged. Full assembly/print pose, handle insertion and structural fit remain pending. W1.4 remains printed baseline; no STL until explicit approval.

## W1.4h approved print export — 2026-12-11
Owner approved W1.4h geometry and explicitly requested STL generation. [Print record](W1.4h_Print_Record.md) records four print-oriented binary STLs, exact source hash, quantities, checksums and digital validation. All meshes valid; nominal seated fit intersections checked. ZIP delivered locally with source and print record; STL binary import pending. Print one cartridge first, inspect slicer at tall register ends and wire gates, then unloaded assembly and empty-jug fit. Actual gauge envelope, sensor insertion sweep, handle fit, physical strength, overload-stop calibration and load qualification remain pending. W1.4 remains latest physically tested baseline.

## HC02 experimental handle fit coupon — 2026-12-11
[Coupon record](HC02_Print_Record.md). Owner approved coupon STL only: 8mm floor/trench, R5, width18 at6.5, neck15 at13.5, flare to existing18.3 throat and19.8 chamfered entry. Local render/mesh validation passed; end-down print. Test with empty jug; no production geometry change. W1.4h remains approved chassis print revision.

## W1.4i owner-approved chassis print trial — 2026-12-11
[Active CAD](cad/Weighing_Platform_W1.4i.scad), [print record](W1.4i_Print_Record.md). Owner reports HC02 widths perfect and handle snaps nicely; radius mismatch remains. Apply HC02 with provisional R6.5 clipped lower arc, keeping widths, outer geometry and other interfaces unchanged. Four valid print-oriented STL meshes delivered locally; only two chassis halves require reprint if W1.4h cartridge and cover already printed. Verify actual R6.5 fit with empty jug, slicer support requirements, sensor retention, wire clearance, stop calibration and load qualification. No physical qualification of W1.4i. W1.4 remains physically tested complete-platform baseline; HC02 physical fit feedback is coupon-only. Binary import pending.

## Empty-jug placement feedback — 2026-12-11
Owner supplied photograph of assembled printed platform on jug and reports one longitudinal end extends beyond jug base, slight bowing at center and tight handle fit. Exact photographed print revision not explicitly stated; latest repository print design W1.4i. Owner proposes shorter overhanging half, relaxing fit by 3–4 mm (dimension not yet identified), and 4–5 mm offset between sensor crossbars and bridge to avoid ground contact. Next CAD discussion: independent half lengths, preserve sensor positions if external trim sufficient, otherwise document changed pitch; retain 16 mm bridge and consider 5 mm floorward extension of sensor crossbars and overload-stop interfaces, preserve jug contact plane, cartridge and electronics geometry. Confirm actual overhang, handle adjustment direction and clearance; reassess print pose and load path. No CAD or STL change, no calibrated load or strength test.

## 2026-12-12 — HX711 bench wiring checkpoint

Owner reports HX711 connected to ESP32-S3; [bench wiring and remaining checks](../../controller/electronics/Current_Specifications.md#2026-12-12--hx711-bench-wiring-checkpoint). No powered data or calibration; preserve mechanical load gates. Next separate sensor-only diagnostic with actuators disconnected.

## 2026-12-12 — WT1 diagnostic ready for deployment approval (Claude, base `3ebbd722`)

[WT1 weighing diagnostic](../../../../labs/watering/weight-test/README.md) built and tested in simulation ([validation](../../../../labs/watering/weight-test/VALIDATION.md)); not flashed. Next: confirm terminals, flash with approval, then Stages A–C with small known weights on the empty platform. The dashboard never declares the platform qualified; mechanical gates unchanged.
