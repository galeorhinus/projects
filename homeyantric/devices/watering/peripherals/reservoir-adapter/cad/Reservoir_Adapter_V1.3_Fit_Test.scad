// Reservoir Adapter V1.3 - reduced snap force, independent friction pads
// Millimetres. Print annular flange on bed. Mouth seat z=3.
$fn=240;
cap_od=46.4;
cap_top=3;
outer_cavity_id=42.8;
inner_lip_od=34.1;
inner_lip_wall=1.5;
inner_lip_depth=7;
skirt_depth=12.7;
// Reduced snap force: 0.25 mm radial interference on measured 42 mm ridge.
snap_id=41.5;
snap_start=9.5;
snap_throat_start=10.6;
snap_throat_end=11.0;
slot_count=6;
slot_width=2.2;
slot_root=1.2;
flex_wall=1.5;
// Grip pads at finger centers; nominal 0.15 mm radial compression on ridge.
grip_id=41.7;
grip_angle=8; // ~2.9 mm arc width
pad_start=6.2;
pad_full_start=7.4;
pad_full_end=8.9;
pad_end=10.0;
R=cap_od/2; C=outer_cavity_id/2; I=inner_lip_od/2; J=I-inner_lip_wall; F=C+flex_wall;
module profile(){
 polygon([[J,0],[R,0],[R,cap_top],[F,cap_top+1.0],[F,cap_top+skirt_depth],
 [C,cap_top+skirt_depth],[snap_id/2,cap_top+snap_throat_end],
 [snap_id/2,cap_top+snap_throat_start],[C,cap_top+snap_start],
 [C,cap_top],[I,cap_top],[I,cap_top+inner_lip_depth-0.5],
 [I-0.5,cap_top+inner_lip_depth],[J,cap_top+inner_lip_depth],[J,cap_top]]);
}
module relief_slot(){
 zc=cap_top+slot_root+slot_width/2;
 translate([19,-slot_width/2,zc]) cube([7,slot_width,cap_top+skirt_depth-zc+1]);
 translate([19,0,zc]) rotate([0,90,0]) cylinder(h=7,r=slot_width/2,$fn=64);
}
module friction_pad(){
 // overlap base wall by 0.35 mm; gentle lead-in/out at both axial ends
 rotate_extrude(angle=grip_angle,convexity=4)
 polygon([[C+0.35,cap_top+pad_start],[C+0.35,cap_top+pad_end],
 [C,cap_top+pad_end],[grip_id/2,cap_top+pad_full_end],
 [grip_id/2,cap_top+pad_full_start],[C,cap_top+pad_start]]);
}
difference(){
 union(){
  rotate_extrude(convexity=10) profile();
  for(k=[0:slot_count-1]) rotate([0,0,(k+0.5)*360/slot_count-grip_angle/2]) friction_pad();
 }
 for(k=[0:slot_count-1]) rotate([0,0,360*k/slot_count]) relief_slot();
}
