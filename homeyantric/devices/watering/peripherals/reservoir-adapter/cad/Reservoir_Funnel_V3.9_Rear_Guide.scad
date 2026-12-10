// Reservoir Funnel V3.9 — low rear tube exit / corrected saddle / rim-down low-support saddle shell / horizontal curved tube guide / V2.1 snap-fit.
// Units mm. OpenSCAD 2021.01+. Operating frame: X outward/right, Y across jug,
// Z vertical up. Origin = outward flange face center of V2.1 (NOT jug mouth seat).
// Photo-derived saddle and angle are provisional; do not treat as measured.
/* [Output] */
pose="print"; // [operating,print]
section_view=false; // preview half section; turn OFF for STL export
show_jug_reference=false; // ghosted approximate shoulder, preview only
/* [Jug and basin — provisional] */
neck_angle=51;
rim_z=70; // 5 mm taller than V3.1 to allow a steeper basin floor
// Rim-down: angles measured FROM build vertical; 60 deg = 30 deg above bed.
// Narrow basin cavity continuously towards the throat; no shallow rear floor.
// Underside pocket opens towards jug; continuous saddle perimeter retained.
lighten_saddle=true;
rim_x_min=-95;
rim_width=80;
rim_corner=8;
wall=2.5;
transition_z=34;
transition_x_min=-78;
transition_width=66;

saddle_width=60;
saddle_z_adjust=0;
saddle_drop=3.5; // contact surfaces only; drainage floor unchanged
recess_engagement=3; // shallow key, NOT measured groove depth; set 0 to bridge
/* [Tube guide — provisional] */
tube_od=9.525;
tube_offset=8.75; // neck-local +X = lower/right edge
holder_start=6; // axial distance OUTWARD from adapter face
bend_start=10;
bend_radius=25;
curve_bore=13;
curve_steps=42;
holder_length=5;
rear_exit_z=30.5; // operating Z, provisional
leadout_radius=6.5;
holder_od=17;
holder_bore=10.5;
holder_rib_id=9.8;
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

// Continuous outer envelope, with underside sculpted to the provisional jug contour.
module xz_extrude(points,y0,w){
 translate([0,y0+w,0]) rotate([90,0,0]) linear_extrude(height=w,convexity=10) polygon(points);
}
saddle_bottom=[[-94,25],[-92,25],[-87,25-recess_engagement],[-82,25-recess_engagement],
 [-77,25],[-69,25],[-51,24],[-38,17],[-32,11]];
function support_pts()=[for(p=saddle_bottom) [p[0],p[1]+saddle_z_adjust-(p[0]<=-51?saddle_drop:0)]];
// Keep the original outer hull seeds; only remove material below the relieved contour.
// Retain the original top contact and recess key; remove the shoulder-side bulk.
// Floor-following relief: preserve top support through X=-51 and blend back before flange.
// Extend relief toward flange without the abrupt drop at X=-12; cavity unchanged.
shoulder_relief=[[-48,34.9],[-38,31.0],[-32,27.5],[-25,23.5],[-19,20.0],[-17,18.7],[-10,9]];
function underside()=concat([[-200,25+saddle_z_adjust-saddle_drop]],
 [for(p=support_pts()) if(p[0]<=-51) p],
 [for(p=shoulder_relief) [p[0],p[1]+saddle_z_adjust]],[[16,-20],[200,-130]]);
module underside_clip(){
 xz_extrude(concat(underside(),[[200,200],[-200,200]]),-100,200);
}
module saddle_seed(){
 for(p=support_pts()) translate([p[0],-saddle_width/2,p[1]-0.2]) cube([0.2,saddle_width,0.35]);
}
module bowl_outer(){
 intersection(){
  hull(){
   axial_disk(-0.35,R);
   saddle_seed();
   // Continuous front envelope: full rim and transition reach the exit plane.
   translate([front_x-0.2,-14,front_z-8]) cube([0.2,28,16]);
   for(st=original_outer_path()) disk_at(st);
   translate([rim_x_min,-10,rear_exit_z-8.5]) cube([0.2,20,17]);
   rounded_slice(transition_x_min,transition_x_max,transition_width,rim_corner,transition_z);
   rounded_slice(rim_x_min,rim_x_max,rim_width,rim_corner,rim_z-0.20);
  }
  underside_clip();
 }
}
module bowl_void(){
 union(){
  hull(){axial_disk(-0.65,J+0.02); axial_disk(2,J+0.02);}
  difference(){
   intersection(){
   hull(){
    axial_disk(1.5,J+0.02);
    rounded_slice(rim_x_min+wall,rim_x_max-wall,rim_width-2*wall,
      max(2,rim_corner-wall),rim_z+0.5);
   }
   xz_extrude([[-200,128+saddle_z_adjust],[-94,67.16+saddle_z_adjust],[-69,52.66+saddle_z_adjust],
    [-51,42.22+saddle_z_adjust],[-38,34.68+saddle_z_adjust],[-32,31.2+saddle_z_adjust],
    [-17,22.5],[-10,13],[80,-90],[200,-90],[200,200],[-200,200]],-100,200);
   }
   neck_frame() translate([0,0,-40]) cylinder(r=R+4,h=41.45);
  }
 }
}
// Preserve V3.8 rim and front hull; rear guide routes independently.
front_x=10.75*cos(neck_angle)+10*sin(neck_angle)+35*cos(neck_angle)+5;
front_z=-10.75*sin(neck_angle)+10*cos(neck_angle)+35*(1-sin(neck_angle));
rim_x_max=front_x;
transition_x_max=front_x;
function station(p,a,r)=[p,a,r];
function np(t,o=tube_offset)=[o*cos(neck_angle)+t*sin(neck_angle),0,-o*sin(neck_angle)+t*cos(neck_angle)];
function oldbend(a)=np(10,10.75)+[35*(cos(neck_angle)-cos(a)),0,35*(sin(a)-sin(neck_angle))];
function original_outer_path()=concat([station(np(6,10.75),neck_angle,7.5)],
 [for(k=[0:14]) let(a=neck_angle+(90-neck_angle)*k/14) station(oldbend(a),a,7.5)],
 [station([front_x-0.06,0,front_z],90,7.5)]);
// First arc reverses direction; descending tangent and second arc return to horizontal.
turn_angle=-110;
function bend_point(a)=np(bend_start)+[bend_radius*(cos(a)-cos(neck_angle)),0,bend_radius*(sin(neck_angle)-sin(a))];
turn_end=bend_point(turn_angle);
second_drop=bend_radius*(1+sin(turn_angle));
descend_length=(turn_end[2]-second_drop-rear_exit_z)/(-cos(turn_angle));
second_start=turn_end+descend_length*[sin(turn_angle),0,cos(turn_angle)];
function second_point(a)=second_start+[bend_radius*(cos(turn_angle)-cos(a)),0,bend_radius*(sin(a)-sin(turn_angle))];
second_end=second_point(-90);
entry_x=rim_x_min;
grip_x=entry_x+holder_length;
assert(descend_length>=0 && second_end[0]>grip_x+2,"Rear path does not fit.");
assert(tube_offset+leadout_radius<J,"Lead-out must clear neck bore.");
function cvpath(r)=concat([station(np(holder_start),neck_angle,r)],
 [for(k=[0:curve_steps]) let(a=neck_angle+(turn_angle-neck_angle)*k/curve_steps) station(bend_point(a),a,r)],
 [for(k=[0:8]) let(a=turn_angle+(-90-turn_angle)*k/8) station(second_point(a),a,r)]);
module disk_at(s){
 translate(s[0]) rotate([0,s[1],0]) cylinder(r=s[2],h=0.12,center=true,$fn=48);
}
module sweep(path){for(k=[0:len(path)-2]) hull(){disk_at(path[k]);disk_at(path[k+1]);}}
function outer_path()=concat(cvpath(holder_od/2),[station([entry_x+0.06,0,rear_exit_z],-90,holder_od/2)]);
module guide_outer(){sweep(outer_path());}
// Narrow structural web ties the long rear guide into the floor above the lightening pocket.
module guide_web(){
 intersection(){
  bowl_outer();
  xz_extrude([[entry_x,rear_exit_z],[second_end[0],rear_exit_z],[second_end[0],55],[entry_x,72]],-1.5,3);
 }
}
hr=holder_bore/2; rr=holder_rib_id/2;
function rib_pts(c)=[[hr,c-holder_rib_width/2-0.35],[rr,c-holder_rib_width/2],
 [rr,c+holder_rib_width/2],[hr,c+holder_rib_width/2+0.35]];
module guide_void(){
 sweep(concat([station(np(0.35),neck_angle,leadout_radius)],cvpath(curve_bore/2),
 [station([grip_x-0.35,0,rear_exit_z],-90,curve_bore/2)]));
 translate([grip_x,0,rear_exit_z]) rotate([0,-90,0]) rotate_extrude(convexity=8,$fn=48)
 polygon(concat([[0,-1],[curve_bore/2,-1],[curve_bore/2,0.8],[hr,1.2]],
 rib_pts(holder_length/2),[[hr,holder_length-0.9],[hr+0.8,holder_length],[hr+0.8,holder_length+2],[0,holder_length+2]]));
}
module adapter_keepout(){
 neck_frame() translate([0,0,-40]) cylinder(r=R+1.5,h=39.70);
}
// Open underside weight-relief cavity: perimeter contact rails remain continuous.
// Cut only at rear, away from the validated neck and its installation clearance.
module saddle_lightening(){
 intersection(){
  xz_extrude([[-91,-20],[-91,61],[-70,49],[-52,38],[-36,29],[-36,-20]],-27,54);
  hull(){
   rounded_slice(-91,-36,54,5,-20);
   rounded_slice(-91,-36,54,5,64);
  }
 }
}
module new_body(){
 difference(){
  union(){
   difference(){bowl_outer();bowl_void();if(lighten_saddle) saddle_lightening();}
   guide_outer();
   difference(){guide_web();bowl_void();}
  }
  guide_void();adapter_keepout();
  neck_frame() translate([0,0,-1]) cylinder(r=J+0.02,h=2.9);
 }
}
module integrated(){union(){adapter();new_body();}}
module output(){
 if(section_view) intersection(){integrated();translate([-300,0,-150])cube([600,300,400]);}
 else integrated();
}
if(pose=="print") translate([0,0,rim_z]) rotate([180,0,0]) output(); else output();
if(show_jug_reference && pose=="operating" && $preview)
 %color([0.55,0.7,0.8,0.35]) xz_extrude(concat(saddle_bottom,[[-32,-100],[-94,-100]]),-75,150);
