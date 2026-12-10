// W1.2-T03 single sensor unloaded fit coupon; mm.
// Print flat back down. Insertion from Y=0 toward +Y.
// Outer U-frame rails only; gauge, screws, rubber foot stay free.
slot_w=26.4; slot_h=1.3; slot_l=26.3;
roof_angle=30; // degrees above print bed
lip=1.2; lip_h=2; wall=3; cavity_w=22; cavity_depth=4;
back=3; endwall=4; chamfer=0.5; wire_w=5;
// Retainer is an optional M2.5 screw in a printed pilot, not a clamp.
pilot=2.1; boss_l=5; boss_inner=11.3; boss_outer=20.1;
retainer_x=12.5; retainer_y=-2.5; retainer_length=8;
pose="print"; // [print,fit]
$fn=48;
W=slot_w+2*wall; L=slot_l+endwall; seat=back+cavity_depth;
module coupon(){
 difference(){
 union(){
 translate([-W/2,0,0]) cube([W,L,seat]);
 for(s=[-1,1]) scale([s,1,1]) {
  // Side wall and upper retaining lip.
  translate([slot_w/2,0,seat-0.2]) cube([wall,L,slot_h+lip_h+0.2]);
  // Inclined underside rises inward; minimum slot height at outer wall.
  translate([0,slot_l,0]) rotate([90,0,0]) linear_extrude(height=slot_l) polygon([[slot_w/2+wall,seat+slot_h],[slot_w/2,seat+slot_h],[slot_w/2-lip,seat+slot_h+lip*tan(roof_angle)],[slot_w/2-lip,seat+slot_h+lip_h],[slot_w/2+wall,seat+slot_h+lip_h]]);
 }
 translate([-W/2,slot_l,seat-0.2]) cube([W,endwall,slot_h+lip_h+0.2]);
 // Slotted column overlaps the main body by 0.2 mm.
 translate([boss_inner,-boss_l,0]) cube([boss_outer-boss_inner,boss_l+0.2,seat+slot_h+lip_h]);
 }
 // Cavity extends through insertion mouth; wire exit through rear wall.
 translate([-cavity_w/2,-0.1,back]) cube([cavity_w,slot_l-3+0.1,cavity_depth+0.1]);
 translate([-wire_w/2,slot_l-3-0.1,back]) cube([wire_w,endwall+3+0.2,seat+slot_h+lip_h-back+0.1]);
 // Flare rail entry horizontally; triangular clearance in lip only.
 for(s=[-1,1]) scale([s,1,1]) translate([0,0,seat+slot_h-0.01]) linear_extrude(height=lip_h+0.02) polygon([[slot_w/2-lip,-0.1],[slot_w/2-lip+chamfer,-0.1],[slot_w/2-lip,chamfer]]);
 // Continue the right slot through the entire retaining column.
 // Roof retains 30 degree slope, including at the column.
 translate([0,0.3,0]) rotate([90,0,0]) linear_extrude(height=boss_l+0.41)
 polygon([[boss_inner-0.2,seat],[slot_w/2,seat],[slot_w/2,seat+slot_h],[boss_inner-0.2,seat+slot_h+(slot_w/2-boss_inner+0.2)*tan(roof_angle)]]);
 // Screw passes across the slot and threads into the solid floor below it.
 translate([retainer_x,retainer_y,seat+slot_h+lip_h-retainer_length]) cylinder(d=pilot,h=retainer_length+0.1);
 }
}
module sensor(){
 color("silver") translate([0,0.2,seat]) difference(){translate([-25.97/2,0,0]) cube([25.97,25.89,0.97]);translate([-21.46/2,-0.1,-0.1]) cube([21.46,25.89-5.46+0.1,1.2]);}
 color("gray") translate([-18.07/2,0.2,seat]) cube([18.07,20,0.97]);
 color("gray") translate([0,13,seat+0.97]) cylinder(d=20,h=4.5);
}
coupon();
if(pose=="fit") { %sensor(); %color("silver") translate([retainer_x,retainer_y,seat+slot_h+lip_h-retainer_length]) union(){cylinder(d=2.5,h=retainer_length);translate([0,0,retainer_length]) cylinder(d=4.5,h=2.5);} }
