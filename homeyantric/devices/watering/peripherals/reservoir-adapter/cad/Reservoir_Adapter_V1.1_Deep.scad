// Reservoir Adapter V1.1 - deep second-ridge dry-fit prototype
// mm; print orientation: solid cap face on build plate, mouth seating plane z=3.
$fn=240;
cap_od=46.4;
cap_top=3;
outer_cavity_id=42.8;
inner_lip_od=34.1;
inner_lip_wall=1.5;
inner_lip_depth=7;
skirt_depth=12.7;
snap_id=40.6;
snap_start=10.1; // relative to jug mouth; second ridge ends at 9.96
snap_throat_start=11.2;
snap_throat_end=11.6;
slot_count=6;
slot_width=2.2;
slot_root=2.2; // lowest axial extent of rounded slot above seating plane
R=cap_od/2; C=outer_cavity_id/2; I=inner_lip_od/2; J=I-inner_lip_wall;
module profile(){
 polygon([[0,0],[R,0],[R,cap_top+skirt_depth],
 [C,cap_top+skirt_depth],[snap_id/2,cap_top+snap_throat_end],
 [snap_id/2,cap_top+snap_throat_start],[C,cap_top+snap_start],
 [C,cap_top],[I,cap_top],[I,cap_top+inner_lip_depth-0.5],
 [I-0.5,cap_top+inner_lip_depth],[J,cap_top+inner_lip_depth],
 [J,cap_top],[0,cap_top]]);
}
module relief_slot(){
 // Round root, radial cut through outer skirt only, never inner locating lip.
 zc=cap_top+slot_root+slot_width/2;
 translate([19,-slot_width/2,zc]) cube([7,slot_width,cap_top+skirt_depth-zc+1]);
 translate([19,0,zc]) rotate([0,90,0]) cylinder(h=7,r=slot_width/2,$fn=64);
}
difference(){
 rotate_extrude(convexity=10) profile();
 for(k=[0:slot_count-1]) rotate([0,0,360*k/slot_count]) relief_slot();
}
