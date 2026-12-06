// F1.0 bayonet docking test collar ONLY, not a complete funnel.
// mm. Print top face on bed Z0; installed Z increases toward jug.
$fn=240;
bore=35.2; od=55; socket_id=47.0;
seat=2.5; lug_h=3; axial_clearance=0.4; height=7.7;
lug_angle=20; angular_clearance=3; travel=22; lug_count=3;
entry_angle=lug_angle+angular_clearance;
module sector_cut(a,z0,z1){
 rotate_extrude(angle=a,convexity=5)
 polygon([[socket_id/2-0.6,z0],[od/2+0.5,z0],[od/2+0.5,z1],[socket_id/2-0.6,z1]]);
}
difference(){
 rotate_extrude(convexity=8)
 polygon([[bore/2,0],[od/2,0],[od/2,height],[(socket_id+0.8)/2,height],
 [socket_id/2,height-0.4],[socket_id/2,seat],[bore/2,seat]]);
 for(k=[0:lug_count-1]) rotate([0,0,k*360/lug_count-entry_angle/2]) {
  sector_cut(entry_angle,seat-0.05,height+0.5);
  sector_cut(entry_angle+travel,seat-0.05,seat+lug_h+axial_clearance);
 }
}
