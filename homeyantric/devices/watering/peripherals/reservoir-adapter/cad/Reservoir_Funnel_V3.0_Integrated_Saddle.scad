// Reservoir Funnel V3.0 — one-piece saddle / V2.1 snap-fit adapter.
// Units mm. OpenSCAD 2021.01+. Operating frame: X outward/right, Y across jug,
// Z vertical up. Origin = outward flange face center of V2.1 (NOT jug mouth seat).
// Photo-derived saddle and angle are provisional; do not treat as measured.
/* [Output] */
pose="operating"; // [operating,print]
section_view=false; // preview half section; turn OFF for STL export
show_jug_reference=false; // ghosted approximate shoulder, preview only
/* [Jug and basin — provisional] */
neck_angle=51;
rim_z=65;
rim_x_min=-95;
rim_x_max=35;
rim_width=80;
rim_corner=8;
wall=2.5;
transition_z=34;
transition_x_min=-78;
transition_x_max=38;
transition_width=66;
transition_neck_t=30;
straight_neck_t=25;
transition_neck_outer_r=22;
transition_neck_inner_r=17.5;
saddle_width=60;
saddle_skin=2.4;
saddle_z_adjust=0;
recess_engagement=3; // shallow key, NOT measured groove depth; set 0 to bridge
/* [Tube guide — provisional] */
tube_od=9.525;
tube_offset=10.75; // neck-local +X = lower/right edge
holder_start=6; // axial distance OUTWARD from adapter face
holder_length=20;
holder_od=15;
holder_bore=9.8;
holder_rib_id=9.3;
holder_rib_width=1.5;
/* [Hidden] */
$fn=240;
eps=0.05;

// Original V2.1 geometry, in its original coordinates (positive Z into jug).
// The only deletion is the three bayonet lugs. All mating profiles retained.
cap_od=46.4; cap_top=3; outer_cavity_id=42.8;
inner_lip_od=34.1; inner_lip_wall=0.9; inner_lip_depth=12;
inner_tip_chamfer=0.4;
bore=inner_lip_od-2*inner_lip_wall;
inner_grip_od=34.8; inner_grip_angle=10;
inner_grip_start=3; inner_grip_full_start=4.5;
inner_grip_full_end=9.5; inner_grip_end=11;
skirt_depth=12.7;
snap_id=41.5; snap_start=9.5; snap_throat_start=10.6; snap_throat_end=11.0;
slot_count=6; slot_width=2.2; slot_root=1.2; flex_wall=1.5;
grip_id=41.7; grip_angle=8; pad_start=6.2; pad_full_start=7.4; pad_full_end=8.9; pad_end=10.0;
R=cap_od/2; C=outer_cavity_id/2; J=bore/2; I=inner_lip_od/2; F=C+flex_wall;
module profile(){
 polygon([[J,0],[R,0],[R,cap_top],[F,cap_top+1.0],[F,cap_top+skirt_depth],
 [C,cap_top+skirt_depth],[snap_id/2,cap_top+snap_throat_end],
 [snap_id/2,cap_top+snap_throat_start],[C,cap_top+snap_start],
 [C,cap_top],[I,cap_top],
 [I,cap_top+inner_lip_depth-inner_tip_chamfer],
 [I-inner_tip_chamfer,cap_top+inner_lip_depth],
 [J,cap_top+inner_lip_depth],[J,cap_top]]);
}
module relief_slot(){
 zc=cap_top+slot_root+slot_width/2;
 translate([19,-slot_width/2,zc]) cube([7,slot_width,cap_top+skirt_depth-zc+1]);
 translate([19,0,zc]) rotate([0,90,0]) cylinder(h=7,r=slot_width/2,$fn=64);
}
module friction_pad(){
 rotate_extrude(angle=grip_angle,convexity=4)
 polygon([[C+0.35,cap_top+pad_start],[C+0.35,cap_top+pad_end],
 [C,cap_top+pad_end],[grip_id/2,cap_top+pad_full_end],
 [grip_id/2,cap_top+pad_full_start],[C,cap_top+pad_start]]);
}
module inner_grip_land(){
 rotate_extrude(angle=inner_grip_angle,convexity=4)
 polygon([[I-0.25,cap_top+inner_grip_start],
 [I,cap_top+inner_grip_start],
 [inner_grip_od/2,cap_top+inner_grip_full_start],
 [inner_grip_od/2,cap_top+inner_grip_full_end],
 [I,cap_top+inner_grip_end],
 [I-0.25,cap_top+inner_grip_end]]);
}
module adapter_original_frame(){
 difference(){
  union(){
   rotate_extrude(convexity=10) profile();
   for(k=[0:slot_count-1]) rotate([0,0,(k+0.5)*360/slot_count-grip_angle/2]) friction_pad();
   for(k=[0:slot_count-1]) rotate([0,0,(k+0.5)*360/slot_count-inner_grip_angle/2]) inner_grip_land();
  }
  for(k=[0:slot_count-1]) rotate([0,0,360*k/slot_count]) relief_slot();
 }
}
// Local outward frame: +Z outward, +X toward lower/right edge of opening.
module neck_frame(){rotate([0,neck_angle,0]) children();}
module adapter(){neck_frame() mirror([0,0,1]) adapter_original_frame();}
module axial_disk(t,r,h=0.20){neck_frame() translate([0,0,t]) cylinder(r=r,h=h);}
module rounded_slice(x0,x1,w,r,z,h=0.20){
 hull() for(x=[x0+r,x1-r]) for(y=[-w/2+r,w/2-r])
  translate([x,y,z]) cylinder(r=r,h=h,$fn=64);
}
// Convex loft of the neck aperture, enlarged inclined throat and horizontal basin.
// Lower inner slice exactly matches the validated 32.3 mm clear bore.
module bowl_outer(){
 union(){
 hull(){ axial_disk(-0.35,R); axial_disk(straight_neck_t+0.15,R); }
 hull(){
  axial_disk(straight_neck_t,R);
  axial_disk(transition_neck_t,transition_neck_outer_r);
  rounded_slice(transition_x_min,transition_x_max,transition_width,rim_corner,transition_z);
  rounded_slice(rim_x_min,rim_x_max,rim_width,rim_corner,rim_z-0.20);
 }
 }
}
module bowl_void(){
 union(){
 hull(){ axial_disk(-0.65,J+0.02); axial_disk(straight_neck_t+0.35,J+0.02); }
 difference(){
 intersection(){
 hull(){
  axial_disk(straight_neck_t,J+0.02);
  axial_disk(transition_neck_t,transition_neck_inner_r);
  rounded_slice(transition_x_min+wall,transition_x_max-wall,transition_width-2*wall,
    max(2,rim_corner-wall),transition_z+wall);
  rounded_slice(rim_x_min+wall,rim_x_max-wall,rim_width-2*wall,
    max(2,rim_corner-wall),rim_z+0.25);
 }
 // Raise the rear floor slightly to avoid a low pocket near the adapter clearance.
 xz_extrude([[-200,67],[-15,22.8],[-8,12.8],[80,-90],[200,-90],[200,200],[-200,200]],-100,200);
 }
 neck_frame() translate([0,0,-40]) cylinder(r=R+4,h=42);
 }
 }
}
// Simplified longitudinal contact curve from side photograph, relative to flange origin.
// Shallow key deliberately bridges most of the estimated deeper recess to allow angled insertion.
// Y curvature unknown: start with narrow, continuous contact band (not discrete feet).
saddle_bottom=[[-94,25],[-92,25],[-87,25-recess_engagement],[-82,25-recess_engagement],
 [-77,25],[-69,25],[-51,24],[-38,17],[-32,11]];
// Upper rib envelope is deliberately intersected with the bowl shell; cavity recut afterwards.
saddle_top=[[-94,64],[-86,57],[-78,43],[-68,37],[-51,34],[-38,30],[-32,26]];
module xz_extrude(points,y0,w){
 // rotate 90° about X maps sketch y to world Z, extrusion +Z to -Y
 translate([0,y0+w,0]) rotate([90,0,0]) linear_extrude(height=w,convexity=8) polygon(points);
}
function bottom_pts(d=0)=[for(p=saddle_bottom) [p[0],p[1]+saddle_z_adjust+d]];
function reverse_pts(p)=[for(i=[len(p)-1:-1:0]) p[i]];
module saddle(){
 union(){
  xz_extrude(concat(bottom_pts(),reverse_pts(bottom_pts(saddle_skin))),-saddle_width/2,saddle_width);
  // Three integral thin webs link broad saddle skin to the bowl; not supporting feet.
  for(y=[-saddle_width/2, -saddle_skin/2, saddle_width/2-saddle_skin])
   xz_extrude(concat(bottom_pts(saddle_skin-0.15),reverse_pts(saddle_top)),y,saddle_skin);
 }
}
// Continuous 20 mm friction sleeve, parallel to neck, above the adapter opening.
// Upper and lower ends chamfered; 3 trapezoidal annular ribs with sloped flanks.
module holder_outer(){
 neck_frame() translate([tube_offset,0,holder_start]) rotate([0,0,0.37]) cylinder(d=holder_od,h=holder_length,$fn=120);
}
hr=holder_bore/2; rr=holder_rib_id/2;
function rib_pts(c)=[[hr,c-holder_rib_width/2-0.35],[rr,c-holder_rib_width/2],
 [rr,c+holder_rib_width/2],[hr,c+holder_rib_width/2+0.35]];
module holder_void(){
 a=holder_start; b=a+holder_length;
 neck_frame() translate([tube_offset,0,0]) rotate([0,0,0.73]) rotate_extrude(convexity=8,$fn=122)
 polygon(concat([[0,-0.7],[hr,-0.7],[hr,a-0.8],[hr+0.7,a],[hr,a+1]],
 rib_pts(a+5),rib_pts(a+10),rib_pts(a+15),
 [[hr,b-1],[hr+0.7,b],[hr,b+0.8],[hr,b+2],[0,b+2]]));
}
// Protect the original adapter behind its flange. New material may overlap only the
// first 0.30 mm of its flange for a positive union. Full circumference of snap fingers free.
module adapter_keepout(){
 neck_frame() translate([0,0,-40]) cylinder(r=R+1.5,h=39.70);
}
module new_body(){
 difference(){
  union(){
   difference(){union(){bowl_outer(); saddle();} bowl_void();}
   holder_outer();
  }
  holder_void();
  adapter_keepout();
  // The straight throat cutter already clears the bore through the flange overlap.
 }
}
module integrated(){union(){adapter();new_body();}}
module output(){
 if(section_view) intersection(){integrated(); translate([-300,0,-150]) cube([600,300,400]);}
 else integrated();
}
// Rim-down is trial print pose; inspect support generation, protect thin snap fingers/lip.
if(pose=="print") translate([0,0,rim_z]) rotate([180,0,0]) output(); else output();
if(show_jug_reference && pose=="operating" && $preview)
 %color([0.55,0.7,0.8,0.35]) xz_extrude(concat(saddle_bottom,[[-32,-100],[-94,-100]]),-75,150);
