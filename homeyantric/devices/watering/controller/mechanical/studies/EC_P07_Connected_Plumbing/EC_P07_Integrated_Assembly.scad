// EC P07 full repository review; prior mounts are obsolete and intentionally not redesigned.
use <EC_P07_Connected_Plumbing.scad>
use <../EC_P04_Raised_Board/EC_P04_Raised_Board.scad>
use <../EC_P05_Integrated_Lid/EC_P05_Integrated_Lid.scad>
view_mode="assembly"; // [assembly,top,front,left,right,native,plumbing]
show_core=true;
show_board=true;
show_lid=true;
show_limit_box=false;
module layout(){
 if(show_core&&view_mode!="plumbing")p04_core();
 if(show_board&&view_mode!="plumbing")board();
 p07_hydraulics();
 if(show_limit_box)p07_limit();
}
$vpr=view_mode=="top"?[0,0,0]:view_mode=="front"?[90,0,0]:view_mode=="left"?[90,0,270]:view_mode=="right"?[90,0,90]:[60,0,35];
if(view_mode=="native")layout();
else {
 if(show_lid&&view_mode!="plumbing"){color("tan")rim();p07_deck(false);}
 p07_install()layout();
}
