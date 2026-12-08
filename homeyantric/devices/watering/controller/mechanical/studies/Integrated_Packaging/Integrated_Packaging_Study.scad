// HomeYantric Design D — integrated 3D packaging study, 2026-12-07.
// ENVELOPES ONLY, not manufacturing CAD. mm, selector datum fixed.
// Presets from sampled slab-envelope search; no P01 mount geometry modified.
/* [Preset] */
layout=2; // [0:Lower horizontal,1:Upper horizontal,2:Vertical portrait preferred,3:Vertical landscape,4:Lower horizontal without old wing,5:Upper horizontal without old wing,6:Portrait without old wing,7:Landscape without old wing,8:User pocket lower horizontal,9:User pocket upper horizontal,10:User pocket portrait,11:User pocket landscape,12:Custom]
/* [Custom layout] */
servo_angle=90; // [0:1:359]
encoder_azimuth=0; // [0:1:359]
pump_xy=[45,45];
board_xy=[0,55];
board_dims=[45,25,92];
board_z=-35;
power_xy=[-3.5,48];
power_dims=[45,30,20];
power_z=68;
retain_stator_wing=true;
shell_min=[-29,-45,-41];
shell_max=[67.6,70.5,98];
/* [Display] */
view="iso"; // [iso,plan,front,right]
show_shell=true;
show_service=true;
show_reservations=true;
show_actual_selector=true;
flip_board=false;
/* [Hidden] */
$fn=64;
use <../../lib/Design_D_v7_1z_Keyed_Selector_Assembly.scad>
// Each row: servo, encoder, pump XY, board XY, board reserved XYZ, board Z,
// old wing retained, shell min, shell max, power XY, power XYZ, power Z.
presets=[
 [42,327,[-5,-50],[55,-15],[45,92,25],2,true,[-40.9034,-72.6,-41],[80.5,37.7356,98],[39.5966,-54.6],[45,30,20],68],
 [180,75,[-35,45],[45,20],[45,92,25],67,true,[-57.6,-29.5,-41],[70.5,69,98],[12.9,48.5],[45,30,20],6],
 [90,0,[45,45],[0,55],[45,25,92],-35,true,[-29,-45,-41],[67.6,70.5,98],[-3.5,48],[45,30,20],68],
 [90,0,[45,-45],[20,45],[92,25,45],-35,true,[-29,-67.6,-41],[69,60.5,98],[-3.5,-49.6],[45,30,20],68],
 [42,147,[0,50],[-55,15],[45,92,25],-27,false,[-80.5,-38.535,-41],[39.9375,72.6,98],[-55,-20.5349],[45,30,20],68],
 [42,297,[-50,15],[-20,-45],[92,45,25],67,false,[-72.6,-70.5,-41],[40.7517,37.7356,98],[-47.1,-52.5],[45,30,20],6],
 [0,90,[45,40],[55,-5],[25,45,92],-35,false,[-45,-30.5,-41],[70.5,62.6,98],[-19.5,37.5],[45,30,20],68],
 [42,297,[-50,10],[-15,-45],[92,25,45],-35,false,[-72.6,-60.5,-41],[40.7517,37.7356,98],[-47.1,-42.5],[45,30,20],68],
 [90,180,[-35,45],[55,5],[45,92,25],2,true,[-61.5,-45,-41],[80.5,67.6,98],[14,48],[45,30,20],68],
 [90,180,[-35,45],[45,5],[45,92,25],50,true,[-61.5,-45,-41],[70.5,67.6,98],[-43.5,-19.5],[30,45,20],68],
 [90,180,[-35,45],[35,45],[45,25,92],-35,true,[-61.5,-45,-41],[67.0126,67.6,98],[14,48],[45,30,20],68],
 [90,180,[-35,45],[40,5],[25,92,45],48,true,[-61.5,-45,-41],[67.0126,67.6,98],[-43.5,-19.5],[30,45,20],68]
];
r=layout==12?[servo_angle,encoder_azimuth,pump_xy,board_xy,board_dims,board_z,retain_stator_wing,shell_min,shell_max,power_xy,power_dims,power_z]:presets[layout];
a=r[0]; b=r[1]; e=[32.5*cos(b),32.5*sin(b)]; p=r[2]; q=r[3]; d=r[4]; z=r[5]; lo=r[7]; hi=r[8];
$vpr=view=="plan"?[0,0,0]:view=="front"?[90,0,0]:view=="right"?[90,0,90]:[62,0,35];
$vpt=(lo+hi)/2;
$vpd=3.0*max(hi-lo);
module box3(x0,x1,y0,y1,z0,z1){translate([x0,y0,z0])cube([x1-x0,y1-y0,z1-z0]);}
module cyl_at(xy,rad,z0,z1){translate([xy[0],xy[1],z0])cylinder(r=rad,h=z1-z0);}
module reserve_box(xy,dims,z0){translate([xy[0]-dims[0]/2,xy[1]-dims[1]/2,z0])cube(dims);}
module selector(){
 if(show_actual_selector){
  color("steelblue",.85)if(r[6])stator_full();else intersection(){stator_full();box3(-100,28.2,-100,100,-30,1);}
  color("steelblue",.6)study_frame();color("steelblue",.85)study_cover();
 }else{color("steelblue",.65)cyl_at([0,0],29,-8,29);if(r[6])color("steelblue",.35)box3(26,64.013,-17.5,17.5,-8,0);}
 if(show_reservations)color([.25,.48,.8,.12])cyl_at([0,0],25,-38,-8);
}
module servo(){
 color("slategray")rotate([0,0,a]){
  box3(-10,30,-10,10,51.75,92.15);box3(-17.5,-10,-10,10,61.25,64);box3(30,37.5,-10,10,61.25,64);
 }
 color("royalblue",.55)rotate([0,0,a]){box3(-42,-30,-10,10,29,54.25);box3(29,40.25,-10.5,10.5,29,61.25);}
 color("mediumpurple",.65)rotate([0,0,a])box3(-42,-10.5,-10,10,54.25,61.25);
 color("orange")cyl_at([0,0],17.5,40,44);
 color("silver")cyl_at([0,0],12,35.2,40);
 color("silver")cyl_at([0,0],10.5,44,48);
}
module encoder(){
 color("orange")cyl_at(e,17.5,40,44);
 color("seagreen")translate([e[0],e[1],0])rotate([0,0,b])box3(-11.5,11.5,-11.5,11.5,46.7,48.2);
 // Candidate compact support envelope, not a solid carrier shape.
 if(show_reservations)color([.15,.65,.35,.15])cyl_at(e,20.5,29,46.7);
 if(show_service){
  color([.9,.55,.15,.12])hull(){cyl_at(e,20.5,29,48.2);cyl_at([38*cos(b),38*sin(b)],20.5,29,48.2);}
  color([.9,.55,.15,.10])cyl_at([0,0],17.5,40,98);
 }
}
module pump(){color("gray")cyl_at(p,16.6,-6.1,88);if(show_reservations)color([.5,.5,.5,.15])cyl_at(p,19.6,-28,88);}
module board_local(){
 rotate([0,0,flip_board?180:0]){
 if(show_reservations)color([.2,.7,.4,.12])box3(-46,46,-22.5,22.5,0,25);
 color("seagreen",.8)box3(-37.5,37.5,-22.5,22.5,0,1.6);
 color("darkgreen")box3(-31.895,31.895,-14,14,7,8.6);
 color("silver")box3(-31.895,-24,-7,7,8.6,13);
 color("goldenrod")box3(24,31.895,-12,12,8.6,10);
 if(show_reservations)color([.95,.7,.1,.2])box3(31.895,46,-22.5,22.5,0,25);
}
}
module board_pose(){
 translate([q[0],q[1],z]){
  if(d==[92,45,25])board_local();
  else if(d==[45,92,25])rotate([0,0,90])board_local();
  else if(d==[45,25,92])multmatrix([[0,1,0,0],[0,0,1,-12.5],[1,0,0,46],[0,0,0,1]])board_local();
  else if(d==[25,45,92])multmatrix([[0,0,1,-12.5],[0,1,0,0],[1,0,0,46],[0,0,0,1]])board_local();
  else if(d==[92,25,45])multmatrix([[1,0,0,0],[0,0,1,-12.5],[0,1,0,22.5],[0,0,0,1]])board_local();
  else if(d==[25,92,45])multmatrix([[0,0,1,-12.5],[1,0,0,0],[0,1,0,22.5],[0,0,0,1]])board_local();
  else assert(false,"Choose one of the six board dimension permutations");
 }
}
// Wireframe shell rather than a closed solid, to inspect interior.
module shell_edges(){
 t=.7;for(x=[lo[0],hi[0]-t],y=[lo[1],hi[1]-t])box3(x,x+t,y,y+t,lo[2],hi[2]);
 for(z=[lo[2],hi[2]-t],y=[lo[1],hi[1]-t])box3(lo[0],hi[0],y,y+t,z,z+t);
 for(z=[lo[2],hi[2]-t],x=[lo[0],hi[0]-t])box3(x,x+t,lo[1],hi[1],z,z+t);
}
selector();servo();encoder();pump();board_pose();
color("mediumpurple",.65)reserve_box(r[9],r[10],r[11]);
if(show_shell)color([.45,.5,.55,.55])shell_edges();
echo(layout=layout,servo=a,encoder=b,pump=p,board=q,board_dims=d,board_z=z,retain_wing=r[6],shell_size=hi-lo);
