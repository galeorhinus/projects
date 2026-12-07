// Reservoir Funnel V3.8 — raised tube path / tapered internal lead-out / rim-down low-support saddle shell / horizontal curved tube guide / V2.1 snap-fit.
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
recess_engagement=3; // shallow key, NOT measured groove depth; set 0 to bridge
/* [Tube guide — provisional] */
tube_od=9.525;
tube_offset=8.75; // neck-local +X = lower/right edge
holder_start=6; // axial distance OUTWARD from adapter face
bend_start=10;
bend_radius=35;
curve_bore=11.4;
curve_steps=14;
holder_length=5; // original front envelope reference
leadout_radius=6.5;
holder_od=15;
holder_bore=10.2;
holder_rib_id=9.5;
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
function support_pts()=[for(p=saddle_bottom) [p[0],p[1]+saddle_z_adjust]];
// Keep the original outer hull seeds; only remove material below the relieved contour.
// Retain the original top contact and recess key; remove the shoulder-side bulk.
// Floor-following relief: preserve top support through X=-51 and blend back before flange.
// Extend relief toward flange without the abrupt drop at X=-12; cavity unchanged.
shoulder_relief=[[-48,34.9],[-38,31.0],[-32,27.5],[-25,23.5],[-19,20.0],[-17,18.7],[-10,9]];
function underside()=concat([[-200,25+saddle_z_adjust]],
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
   translate([entry_x-0.2,-14,original_entry_z-8]) cube([0.2,28,16]);
   for(st=original_outer_path()) disk_at(st);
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
// Outward tangent rotates from neck_angle to 90 degrees (horizontal +X).
function neck_point(t)=[tube_offset*cos(neck_angle)+t*sin(neck_angle),0,
                      -tube_offset*sin(neck_angle)+t*cos(neck_angle)];
function bend_point(a)=let(p=neck_point(bend_start))
 [p[0]+bend_radius*(cos(neck_angle)-cos(a)),0,
  p[2]+bend_radius*(sin(a)-sin(neck_angle))];
end_bend=bend_point(90);
entry_z=end_bend[2];
grip_x=end_bend[0];
// Keep the V3.7 front envelope fixed; extend straight guide by offset shift in X.
original_offset=10.75;
original_dx=(original_offset-tube_offset)*cos(neck_angle);
original_dz=-(original_offset-tube_offset)*sin(neck_angle);
original_entry_z=entry_z+original_dz;
entry_x=grip_x+original_dx+holder_length;
actual_grip_length=entry_x-grip_x;
rim_x_max=entry_x; // full front wall reaches flush tube exit
transition_x_max=entry_x;
assert(holder_length>=5,"Grip must fit single rib and lead-ins.");
assert(holder_start>2 && bend_start>=holder_start,"Guide must stop above flange.");
assert(tube_offset+leadout_radius<J,"Lead-out must clear neck bore.");
assert(tube_offset+tube_od/2<J,"Tube must clear original neck bore.");
function station(p,a,r)=[p,a,r];
function cvpath(r)=concat([station(neck_point(holder_start),neck_angle,r)],
 [for(k=[0:curve_steps]) let(a=neck_angle+(90-neck_angle)*k/curve_steps) station(bend_point(a),a,r)]);
module disk_at(s){
 translate(s[0]) rotate([0,s[1],0]) cylinder(r=s[2],h=0.12,center=true,$fn=48);
}
module sweep(path){for(k=[0:len(path)-2]) hull(){disk_at(path[k]);disk_at(path[k+1]);}}
function outer_path()=concat(cvpath(holder_od/2),
 [station([entry_x-0.06,0,entry_z],90,holder_od/2)]);
function original_outer_path()=concat([for(st=cvpath(holder_od/2)) station(st[0]+[original_dx,0,original_dz],st[1],st[2])],
 [station([entry_x-0.06,0,original_entry_z],90,holder_od/2)]);
module guide_outer(){sweep(outer_path());}
hr=holder_bore/2; rr=holder_rib_id/2;
function rib_pts(c)=[[hr,c-holder_rib_width/2-0.35],[rr,c-holder_rib_width/2],
 [rr,c+holder_rib_width/2],[hr,c+holder_rib_width/2+0.35]];
module guide_void(){
 sweep(concat([station(neck_point(0.35),neck_angle,leadout_radius)],
 cvpath(curve_bore/2),[station([grip_x+0.35,0,entry_z],90,curve_bore/2)]));
 translate([0,0,entry_z]) rotate([0,90,0]) rotate_extrude(convexity=8,$fn=48)
 polygon(concat([[0,grip_x-1],[curve_bore/2,grip_x-1],[curve_bore/2,grip_x+0.8],
 [hr,grip_x+1.2]],rib_pts(grip_x+actual_grip_length/2),
 [[hr,entry_x-0.9],[hr+0.8,entry_x],[hr+0.8,entry_x+2],[0,entry_x+2]]));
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
  union(){difference(){bowl_outer();bowl_void();}guide_outer();}
  guide_void();adapter_keepout();
  if(lighten_saddle) saddle_lightening();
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
