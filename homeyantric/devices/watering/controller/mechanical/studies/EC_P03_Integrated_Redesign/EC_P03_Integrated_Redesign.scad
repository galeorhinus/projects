// EC P03 — integrated compact packaging and structural concept; mm. REVIEW ONLY.
// C02k hydraulic/drive stack retained. New pump supports are not qualified for printing.
use <../../trials/C02k_3_Outlet/C02k_3_Outlet.scad>
use <../../trials/C02k_3_Outlet/Selector_3_Outlet.scad>
use <../../studies/Compact_Axial_Separation/Compact_Axial_Study.scad>
use <../../lib/Design_D_v7_2a_Remaining_Parts.scad>
/* [View] */
view_mode="assembly"; // [assembly,core,board,section,stator,base]
show_hood=true;
show_slots=true;
show_rear=true;
show_flow_sensor=true;
show_usb_corridor=false;
show_target=false;
/* [PCB position - native +X down, +Z dryward] */
board_x=37;
board_y=-17.1;
board_z=26;
board_w=50.2;
board_l=70;
board_t=1.6;
/* [Pump location] */
pump_x=54;
pump_y=16;
pump_d=33.2;
pump_z0=-6.1;
pump_z1=88;
pump_bore_r=17.1;
pump_ring_r=18.5;
/* [Enclosure] */
mount_plane=91.5;
hood_height=121;
hood_y_min=-33.4;
hood_y_max=36.6;
side_wall=1.2;
roof_t=2.5;
cap_t=3;
wet_end=-9; // wet barbs project past open hood, not into its volume
dry_end=99;
/* [Flow sensor placeholder - not measured] */
flow_y=-12;
flow_z=12;
flow_x0=33;
flow_x1=78;
flow_d=20;
/* [Hidden] */
$fn=96;
module bx(x0,x1,y0,y1,z0,z1){translate([x0,y0,z0])cube([x1-x0,y1-y0,z1-z0]);}
module installed(){multmatrix([[0,0,1,0],[0,1,0,0],[-1,0,0,mount_plane],[0,0,0,1]])children();}
module rib2(p,q,r=3.0){hull(){translate(p)circle(r=r);translate(q)circle(r=r);}}
// Lower closed collar; upper open saddle with PCB-facing side relieved.
// Load paths attach to retained selector/cradle outer material. Strap/fasteners TBD.
module p03_pump_support(z0,z1,upper=false){
 translate([0,0,z0])linear_extrude(z1-z0)difference(){union(){
  difference(){translate([pump_x,pump_y])circle(r=pump_ring_r);
   if(upper)translate([pump_x-pump_ring_r-1,-100])square([2*pump_ring_r+2,100+1]);}
  rib2([25,9],[pump_x-13,pump_y+1],3.2);
  rib2([26,13],[pump_x-11,pump_y+12],3.2);
  rib2([pump_x+pump_ring_r-2,pump_y],[mount_plane-3,pump_y],3.0);
  translate([mount_plane-5,pump_y-5])square([5,10]);
 }translate([pump_x,pump_y])circle(r=pump_bore_r);}
}
// Retain the exact C02k three-outlet hydraulic solid and registration cuts;
// replace only its external pump appendage with the new collar and load paths.
module p03_stator(){
 difference(){union(){
  intersection(){stator_full_3();bx(-100,28.5,-100,100,-100,150);}
  p03_pump_support(-8,0,false);
 }translate([pump_x,pump_y,-8.2])cylinder(r=pump_bore_r,h=8.4);}
}
module p03_drive_base(){
 sa=42; pts=[[-11.5,-22],[23.5,-8],[5,24]]; e=.03;
difference(){union(){
 translate([0,0,29])linear_extrude(5)difference(){union(){
 for(i=[0:1])translate(pts[i])circle(r=5);
 ln(pts[0],pts[1],5,5);ln(pts[0],sp([-24,-5]),5,5);ln(pts[0],sp([-24,5]),5,5);
 for(y=[-5,5])ln(pts[1],sp([34.75,y]),5,4.5);
 for(s=[-1,1]){ln(pts[s<0?1:0],ep([-5,s*15.5]),5,4.5);ln(ep([-5,s*15.5]),ep([7,s*15.5]),4.5,4.5);}
 // Original pump-side rib extensions removed; new positive-Y load paths below.
 // Continuous curved load path on selector left, full base thickness.
 for(a=[140:5:220])ln([21.5*cos(a),21.5*sin(a)],[21.5*cos(a+5),21.5*sin(a+5)],3.8,3.8);
 ln([21.5*cos(225),21.5*sin(225)],sp([-24,5]),3.8,4.5);
 ln([21.5*cos(140),21.5*sin(140)],ep([-5,15.5]),3.8,4.5);
 // Bed-reaching support ear and rounded clamp pad.
 ln(ep([4,15.5]),ep([-8,15.5]),5.5,4.5);
 ln(ep([-5,15.5]),[-12,11],4.5,3.5);
 ln(ep([-5,-15.5]),[12,11],4.5,3.5);
 ln([12,11],[0,13.5],3.5,3.5);
 ln([0,13.5],[-12,11],3.5,3.5);
 } eb()translate([-8,-12.3])square([20,24.6]);circle(d=25);}
 // Mount 3: reduced flat pad, M3 socket head sits above Z31.5.
 cc(pts[2],10,29,31.5);
 translate([0,0,29])linear_extrude(2.5)ln(pts[2],ep([2,-15.5]),5,4);
 // New pump saddle and bridge ribs; no old X44 pump collar or lugs.
 p03_pump_support(29,34,true);
 // Integrated near ear: 45 degree underside gusset; preserve seat.
 rotate([0,0,sa]){bb(-29,-18,-10,10,29,66.25);hull(){bb(-29,-18,-10,10,51.75,51.78);bb(-29,-10.5,-10,10,59.25,66.25);}for(y=[-5,5])cc([34.75,y],9,29,66.25);bb(31,38,-5,5,29,66.25);}
 // Rail stops (nominal gear centre23) and two M3 nut-backed clamps.
 eb()for(y=[-15.5,15.5])bb(-10,-7.5,y-3.5,y+3.5,34-e,36.5);
 }
 cc([0,0],14.5,28.8,34.2);
 for(a=[45:90:315])cc(rr([28,0],a),3.4,28.8,34.3);
 cc(rr([0,10],42),3,28.8,34.3);
 for(i=[0:1])cc(pts[i],3.3,28.8,34.2);
 cc(pts[2],3.3,28.8,31.7);
 // Flat bearing seat: no countersink.
 rotate([0,0,sa])for(y=[-5,5]){cc([-14.75,y],2.7,56.25,66.45);cc([34.75,y],2.7,56.25,66.45);}
 // Restore rib slots, open toward servo body; 1.6 wide, 4 mm deep candidate.
 rotate([0,0,sa]){bb(-16.15,-10.15,-.8,.8,62.25,66.45);bb(30.15,36.15,-.8,.8,62.25,66.45);}
 eb()for(y=[-15.5,15.5]){cc([clamp_x(y),y],3.4,28.8,34.2);hex([clamp_x(y),y],5.7,28.8,31.8);}
 // Preserve full relocated motor clearance through base.
 translate([pump_x,pump_y,28.8])cylinder(r=pump_bore_r,h=38);
 // Servo flange extraction relief R12.5.
 cc([0,0],26.5,47,66.45);
 // C02e: global shell-parallel trim, preserve all mount axes.
 bb(-100,-26,-100,100,28,70);
 // Reserve driver access over original two ordinary screws.
 for(i=[0:1])cc(pts[i],7.2,34,70);
 cc(pts[2],7.2,31.5,70);
 }}

module pcb_local(){translate([board_x,board_y,board_z])children();}
module electronics(){pcb_local(){
 color("steelblue")bx(0,board_w,-board_t,0,0,board_l);
 color("darkslategray")bx(10,40.2,0,15,5,68);
 color("silver")for(u=[17,32])bx(u-4.5,u+4.5,9,13,64,68);
 color("dimgray")bx(37,50.2,0,25,26,43);
 color("black")bx(42,50.2,0,20,40,52);
 color("ivory")bx(0,9,0,12,1,37);
 color("ivory")bx(42,50.2,0,12,5,66);
 if(show_rear)color("orange",.25)bx(4.8,board_w-4.8,-board_t-12.5,-board_t,2,68);
}}
module pump_ref(){color("gray",.75)translate([pump_x,pump_y,pump_z0])cylinder(d=pump_d,h=pump_z1-pump_z0);}
// Provisional sensor envelope only; no verified sensor or hose routing.
module flow_ref(){color("gold",.55)translate([flow_x0,flow_y,flow_z])rotate([0,90,0])cylinder(d=flow_d,h=flow_x1-flow_x0);}
module usb_corridor(){pcb_local()color("limegreen",.25)bx(9,41,4,20,68,dry_end-board_z+20);}
// Retention lips are schematic; measured PCB edge margins 4.8, lip depth3.
// Connector bodies remain oversized P02 clearance envelopes and may overlap lips.
module slot_ref(){pcb_local(){color("slategray",.8)for(v=[10,45])for(side=[0,1]){
 x=side?board_w+0.3:-0.3;
 translate([x,0,v])scale([side?-1:1,1,1]){
 bx(-2.4,0,hood_y_min+side_wall-board_y,2.2,0,12);
 bx(0,3,-3.8,-1.8,0,12);
 bx(0,3,.2,2.2,0,12);
 }}}}
module p03_core(){
 color("steelblue",.55)study_frame();
 color("steelblue",.65)study_cover_3();
 color("steelblue",.65)p03_stator();
 color("khaki")washer_assembly(60);
 color("royalblue")p03_drive_base();
 c02g_fixed_screws();
 theta=42;
 color("mediumpurple")rotate([0,0,theta])extended_rotor();
 color("orange")rotate([0,0,theta])c02d_adapter();
 color("gray",.65)servo_envelope();
 color("silver")rotate([0,0,theta]){c02d_disc();c02d_screws();}
 eb(0)encoder_detail(theta);
}
module hood(){color("lightgray",.18)difference(){
 bx(mount_plane-hood_height,mount_plane,hood_y_min,hood_y_max,wet_end,dry_end+cap_t);
 bx(mount_plane-hood_height+roof_t,mount_plane+1,hood_y_min+side_wall,hood_y_max-side_wall,wet_end-1,dry_end);
 pcb_local()bx(9,41,4,20,68,dry_end-board_z+cap_t+1);
}}
module target_ref(){color("red",.12)difference(){bx(mount_plane-105,mount_plane,hood_y_min,hood_y_min+70,wet_end,wet_end+115);bx(mount_plane-102.5,mount_plane+1,hood_y_min+1.2,hood_y_min+68.8,wet_end-1,wet_end+112);}}
module layout(){
 if(view_mode!="board"){p03_core();pump_ref();if(show_flow_sensor)flow_ref();}
 if(view_mode!="core")electronics();
 if(show_slots&&view_mode!="core")slot_ref();
 if(show_usb_corridor&&view_mode!="core")usb_corridor();
 if(show_hood&&view_mode!="core"&&view_mode!="board")hood();
 if(show_target)target_ref();
}
if(view_mode=="stator")p03_stator();
else if(view_mode=="base")p03_drive_base();
else installed(){if(view_mode=="section")intersection(){layout();bx(-100,150,-100,0,-40,140);}else layout();}
echo("Hood L,W,H mm",dry_end+cap_t-wet_end,hood_y_max-hood_y_min,hood_height);
echo("Hood bounding volume cm3",(dry_end+cap_t-wet_end)*(hood_y_max-hood_y_min)*hood_height/1000);
echo("Overall axial span with bare barbs mm",dry_end+cap_t-min(wet_end,-18));
