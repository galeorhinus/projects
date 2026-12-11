# Weighing platform (optional wired sensor)

Independent reservoir support; start with [Handover.md](Handover.md), [Current_Specifications.md](Current_Specifications.md), [Development_Log.md](Development_Log.md).
Current [W1.1 unloaded frame study with overload stop provisions](cad/Weighing_Platform_W1.1_Overload_Stops.scad). Open in TapSCAD with pose="assembly"; export one half using pose="print" and print twice for unloaded fit. Sensor geometry is not implemented; do not load. No final electrical interface or safety qualification.

Latest isolated trial: [W1.2-T01 sensor mount](cad/W1.2-T01_Sensor_Mount.scad), unloaded fit only. Full frame remains W1.1 until fit verified.

Latest coupon [T02 inclined roof](cad/W1.2-T02_Sensor_Mount.scad) supersedes T01 for next fit test.

Latest isolated trial [T03 slotted retainer](cad/W1.2-T03_Sensor_Mount.scad), supersedes T02 for next fit test.

Latest full prototype: [W1.2](cad/Weighing_Platform_W1.2.scad), with T03-derived mounts, M5 stop pockets and heat-shrink cable collar. Export using pose="print" and pose="print_cover"; two identical copies of each. Unloaded fit only. 

Latest [W1.3 inverted prototype](cad/Weighing_Platform_W1.3.scad); export pose print (2), print_cover (2), sensor_cap (4). Unloaded fit only. W1.2 retained.

Latest CAD review [W1.3a side-entry](cad/Weighing_Platform_W1.3a.scad). Do not export STL until explicit owner approval. W1.3 preserved.

Latest [W1.3b CAD review](cad/Weighing_Platform_W1.3b.scad): mirrored closed sensor housings, one central HX711, 45° print poses. No STL until owner explicitly approves. Estimated loaded gauge clearance remains open.

Latest [W1.3c CAD review](cad/Weighing_Platform_W1.3c.scad) reduces cover screws to two, optional third via extra_cover_screw. STL export only after explicit approval.

Latest [W1.3d CAD review](cad/Weighing_Platform_W1.3d.scad): exposed mirrored hex-recess lugs, four mirrored cover screws. No STL until explicit approval.

Latest [W1.3e CAD review](cad/Weighing_Platform_W1.3e.scad) rounds lugs, opens outlet, hollows cover with wire entries and adds cover_underside/exploded views. No STL until approval.

W1.3e now explicitly approved for unloaded print trial; see [print record](W1.3e_Print_Record.md) for exact export commands, checksums and limitations. Source unchanged.

Latest [W1.3f CAD review](cad/Weighing_Platform_W1.3f.scad) addresses slicer support feedback; includes sensor_coupon_45 and stop_section. Explicit approval required for STL; W1.3e cover unchanged.

Latest [W1.4 modular cartridge CAD review](cad/Weighing_Platform_W1.4.scad); two chassis halves, four identical side-entry cartridges and unchanged cover. Explicit approval required before STL.

W1.4 approved for unloaded prototype printing; see [print record](W1.4_Print_Record.md) for four STL exports, quantities, checksums and limitations. Source unchanged.

Latest [W1.4a CAD review](cad/Weighing_Platform_W1.4a.scad), compact captive cartridge, tightened vertical slot and wire retention gates. Handle register unchanged; no STL until approved.
