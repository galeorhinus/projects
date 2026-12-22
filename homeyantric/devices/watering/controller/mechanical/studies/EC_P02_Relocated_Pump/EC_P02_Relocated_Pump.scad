// EC P02: relocated pump and nested PCB packaging review, mm. NOT a print release.
use <../../trials/C02k_3_Outlet/C02k_3_Outlet.scad>
use <../../trials/C02k_3_Outlet/Selector_3_Outlet.scad>
use <../../studies/Compact_Axial_Separation/Compact_Axial_Study.scad>
use <../../lib/Design_D_v7_2a_Remaining_Parts.scad>
/* [View] */
view_mode="assembly"; // [assembly,core,board,section,target]
show_hood=true;
show_mounts=true;
show_original_pump=false;
show_slots=true;
show_usb_corridor=false; // off by default: external plugs enlarge viewer bounds
show_rear=true;
/* [PCB pose in native C02k coordinates] */
board_x=22; // upper edge in native X; +X is downward
board_y=-30.5; // component surface, facing +Y
board_z=33; // USB towards +Z
board_w=50.2;
board_l=70;
board_t=1.6;
/* [Packaging study] */
mount_plane=76.5;
hood_height=106;
hood_y_min=-48;
hood_y_max=41;
/* [Pump relocation] */
pump_x=54;
pump_y=20;
pump_d=33.2;
pump_z0=-6.1;
pump_z1=88;
// These two planes hide obsolete pump wings ONLY in this review model.
base_trim_x=34;
stator_trim_x=28.5;
/* [Enclosure axial dimensions] */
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
// New lid-mount support references only. Original pump-side pilots are removed
// in the trimmed preview; no production fastening or seal geometry is defined.
module mount_ref(){
 color("slategray",.8)for(z=[-4,33]){
  translate([pump_x,pump_y,z-4])difference(){cylinder(r=18.5,h=8);translate([0,0,-.1])cylinder(r=17.1,h=8.2);}
  bx(pump_x+17.5,mount_plane,pump_y-5,pump_y+5,z-4,z+4);
 }
 // Proposed independent supports for the clipped selector/base. No screw details.
 color("goldenrod",.5)for(z=[-4,33])bx(z<0?stator_trim_x-.5:base_trim_x-.5,mount_plane,-4,4,z-3,z+3);
}
module new_pump(){color("gray",.65)translate([pump_x,pump_y,pump_z0])cylinder(d=pump_d,h=pump_z1-pump_z0);}
module old_pump_ref(){color("red",.16)translate([44,0,-6.1])cylinder(d=33.2,h=94.1);}
// Preserve the selector and drive stack; cut back only the pump-side appendages
// as a packaging abstraction. These are NOT printable replacement components.
module relocated_core(){
 color("steelblue",.5)study_frame();
 color("steelblue",.6)study_cover_3();
 color("steelblue",.6)intersection(){stator_full_3();bx(-100,stator_trim_x,-100,100,-100,150);}
 color("khaki")washer_assembly(60);
 color("royalblue")intersection(){base();bx(-100,base_trim_x,-100,100,-100,150);}
 c02g_fixed_screws();
 theta=42;
 color("mediumpurple")rotate([0,0,theta])extended_rotor();
 color("orange")rotate([0,0,theta])c02d_adapter();
 color("gray",.65)servo_envelope();
 color("silver")rotate([0,0,theta]){c02d_disc();c02d_screws();}
 eb(0)encoder_detail(theta);
}
// Side panel carrier concept: short rail sections in 4.8 mm clear edge margins.
// Geometry is visual only; connector envelopes intentionally conservative and may touch these rails.
module slot_ref(){pcb_local(){
 color("slategray",.8)for(v=[9,47])for(side=[0,1]){
 x=side?board_w+0.3:-0.3;
 translate([x,0,v])scale([side?-1:1,1,1]){
 bx(-2.4,0,hood_y_min+wall-board_y,2.2,0,16);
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
 if(view_mode!="board"){relocated_core();new_pump();if(show_original_pump)old_pump_ref();}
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
echo("Pump native center",[pump_x,pump_y]);
echo("Outer bounding box volume cm3",(dry_end+cap_t-wet_end)*(hood_y_max-hood_y_min)*hood_height/1000);
