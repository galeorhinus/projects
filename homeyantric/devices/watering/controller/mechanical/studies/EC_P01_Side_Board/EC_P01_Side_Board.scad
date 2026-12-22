// EC P01: first-pass side-board packaging review, millimetres. No print release.
use <../../trials/C02k_3_Outlet/C02k_3_Outlet.scad>
/* [View] */
view_mode="assembly"; // [assembly,core,board,section,target]
show_hood=true;
show_mounts=true;
show_slots=true;
show_usb_corridor=true;
show_rear=true;
/* [PCB pose in native C02k coordinates] */
board_x=12; // bottom edge toward positive X
board_y=-44; // component surface, facing +Y
board_z=33; // USB towards +Z
board_w=50.2;
board_l=70;
board_t=1.6;
/* [Packaging study] */
mount_plane=64.5;
hood_height=95;
hood_y_min=-63.5;
hood_y_max=38.5;
wet_end=-24;
dry_end=106;
wall=2;
cap_t=3;
roof_t=2.5;
$fn=96;
module bx(x0,x1,y0,y1,z0,z1){translate([x0,y0,z0])cube([x1-x0,y1-y0,z1-z0]);}
// native +X down; selector +Z toward dry end. Installed Z=0 is lid seating plane.
module installed(){multmatrix([[0,0,1,0],[0,1,0,0],[-1,0,0,mount_plane],[0,0,0,1]])children();}
module pcb_local(){translate([board_x,board_y,board_z])children();}
module electronics(){pcb_local(){
 color("steelblue")bx(0,board_w,-board_t,0,0,board_l);
 // Approximate mechanical envelopes; placement inferred from R02 layout and photos.
 color("darkslategray")bx(10,40.2,0,15,5,68);
 color("silver")for(u=[17,32])bx(u-4.5,u+4.5,9,13,64,68);
 color("dimgray")bx(37,50.2,0,25,26,43); // C1 maximum-depth reservation
 color("black")bx(42,50.2,0,20,40,52); // Q1 reservation
 color("ivory")bx(0,9,0,12,1,37); // J1/J2/J3 connector/wire reserve
 color("ivory")bx(42,50.2,0,12,5,66); // J4/J6 connector/wire reserve
 if(show_rear)color("orange",.25)bx(4.8,board_w-4.8,-board_t-12.5,-board_t,2,68); // rear wiring & diode reserve
 }}
module usb_corridor(){pcb_local()color("limegreen",.25)bx(9,41,4,20,68,dry_end-board_z+20);}
// Four ORIGINAL pilot axes, not hydraulic corner clamps. Small pad placeholders only.
module mount_ref(){for(y=[-14.5,14.5],z=[-4,33]){
 color("goldenrod")translate([64.01258,y,z])rotate([0,90,0])cylinder(d=7,h=mount_plane-64.01258);
 color("silver")translate([59,y,z])rotate([0,90,0])cylinder(d=2.6,h=mount_plane-59);
 }}
// Side panel carrier concept: short rail sections in 4.8 mm clear edge margins.
// Geometry is visual only; connector envelopes intentionally conservative and may touch these rails.
module slot_ref(){pcb_local(){
 color("slategray",.8)for(v=[9,47])for(side=[0,1]){
 x=side?board_w+0.3:-0.3;
 translate([x,0,v])scale([side?-1:1,1,1]){
 bx(-2.4,0,-16.5,2.2,0,16);
 bx(0,3,-3.8,-1.8,0,16);
 bx(0,3,.2,2.2,0,16);
 }
 }}}
module hood(){
 // Bottomless shell study, wall face includes the electronics side panel.
 color("lightgray",.18) difference(){
 bx(mount_plane-hood_height,mount_plane,hood_y_min,hood_y_max,wet_end,dry_end+cap_t);
 bx(mount_plane-hood_height+roof_t,mount_plane+1,hood_y_min+wall,hood_y_max-wall,wet_end-1,dry_end);
 // Generous combined service window, not production port dimensions.
 pcb_local()bx(9,41,4,20,68,dry_end-board_z+cap_t+1);
 }}
module target(){color("red",.13) difference(){bx(mount_plane-95,mount_plane,-31.5,38.5,wet_end,dry_end+cap_t);bx(mount_plane-92.5,mount_plane+1,-29.5,36.5,wet_end-1,dry_end);}}
module layout(){
 if(view_mode!="board")assy();
 if(view_mode!="core")electronics();
 if(show_mounts && view_mode!="board")mount_ref();
 if(show_slots && view_mode!="core")slot_ref();
 if(show_usb_corridor && view_mode!="core")usb_corridor();
 if(show_hood && view_mode!="core" && view_mode!="board")hood();
 if(view_mode=="target")target();
}
installed(){if(view_mode=="section")intersection(){layout();bx(-40,70,-100,5,-40,140);}else layout();}
echo("Outer study envelope: length,width,height",dry_end+cap_t-wet_end,hood_y_max-hood_y_min,hood_height);
echo("Board native component surface origin",[board_x,board_y,board_z]);
