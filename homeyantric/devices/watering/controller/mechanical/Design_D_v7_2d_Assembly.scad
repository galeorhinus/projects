// Design D v7.2d | H021 | D017 R02 / D019 R02: fit-confirmed stem diameters.
// D007 R26, D016 R03, D018 R02 and all other H020 geometry retained.
// Keep lib/ beside this file. No external libraries or imported STL geometry.
/* [Output] */
part="assembly"; // [assembly,exploded,D001,D002,D003,D004,D005,D006,D007,D012,D013,D014,D015,D016,D017,D018,D019,caps_washer_print_set,encoder_print_set,gear_insert_print_set,axle_pins_print_set]
/* [Assembly] */
logical_angle=120; // [0:1:240]
rotor_lift=0; // [0:0.1:1]
exploded_gap=12;
show_stator=true;
show_frame=true;
show_rotor=true;
show_washer=true;
show_cover=true;
show_adapter=true;
show_cradle=true;
show_encoder=true;
show_control=true;
show_caps=true;
show_shell=false;
show_hardware=false;
/* [Washer] */
washer_roof_angle=60; // [55:1:70]
/* [Hidden] */
$fn=96;
use <lib/Design_D_v7_1z_Keyed_Selector_Assembly.scad>
use <lib/Design_D_v7_1o_Rotor_Horn_Adapter.scad>
use <lib/Design_D_v7_2d_Encoder_Hardware.scad>
use <lib/Design_D_v7_2a_Remaining_Parts.scad>
// Isolate legacy source modules (all geometry defined in the respective libraries).
// Rotor angle = packaging 42 + physical phase 120 - logical angle.
function rotor_angle(theta)=162-theta;
function encoder_angle(theta)=120+180-(180-28*(120-42-120))/20+28/20*theta;
module assembled_encoder(theta){
 translate([-9.6,19.2*sin(120),35.4])rotate([0,0,encoder_angle(theta)])color("orange")gear();
 translate([-9.6,19.2*sin(120),41.3])rotate([180,0,0])color("tan")axle();
 translate([-9.6,19.2*sin(120),41.5])color("purple")insert();
 encframe()color("gold")for(x=[-8,8],y=[-8,8])translate([x,y,49.2])rotate([180,0,0])pin(); // PCB underside Z46.7 + 1.5 board + 1.0 head
}
// D007 R26: the 45-degree hydraulic clamp tip protrudes into the 5 mm base.
// All other clamp axes are already clear at the mating plane. No nut/head recess.
module cradle_r26(){
 difference(){
  study_cradle();
  translate([28*cos(45),28*sin(45),28.8]) cylinder(d=3.4,h=5.4,$fn=96);
 }
}
module full_assembly(gap=0){
 assert(logical_angle>=0 && logical_angle<=240);assert(rotor_lift>=0 && rotor_lift<=1);
 if(show_caps)translate([0,0,-gap])color("goldenrod")enclosure_cap(false);
 if(show_stator)color("steelblue")stator_full();
 if(show_rotor)translate([0,0,gap+rotor_lift])rotate([0,0,rotor_angle(logical_angle)])color("seagreen")rotor();
 if(show_frame)translate([0,0,2*gap])color("orange")study_frame();
 if(show_washer)translate([0,0,3*gap+rotor_lift])color("khaki")washer_assembly(washer_roof_angle);
 if(show_cover)translate([0,0,4*gap])color("mediumpurple")study_cover();
 if(show_adapter)translate([0,0,32+5*gap])rotate([0,0,rotor_angle(logical_angle)])color("salmon")adapter();
 if(show_cradle)translate([0,0,6*gap])color("seagreen")cradle_r26();
 if(show_encoder)translate([0,0,6*gap])assembled_encoder(logical_angle);
 if(show_control)translate([0,0,7*gap])color("indianred")control_frame();
 if(show_caps)translate([0,0,8*gap])color("plum")enclosure_cap(true);
 if(show_shell && gap==0)color([.55,.72,.85,.20])enclosure_shell();
 if(show_hardware && gap==0){fasteners();color([.35,.35,.35,.55])rotate([0,0,42])translate([-10,-10,51.75])cube([40,20,40.4]);encframe()color("green",.6)pcb_ref();translate([44,0,-6.1])color([.45,.45,.45,.5])cylinder(r=16.6,h=94.1);}
}
module printable(id){
 if(id=="D001")rotate([180,0,0])stator_full();
 else if(id=="D002")translate([0,0,25])rotate([180,0,0])study_frame();
 else if(id=="D003")rotor();
 else if(id=="D004")translate([0,0,29])rotate([180,0,0])study_cover();
 else if(id=="D005")washer_local(washer_roof_angle);
 else if(id=="D006")adapter_print();
 else if(id=="D007")translate([0,0,-29])cradle_r26();
 else if(id=="D012")translate([0,0,101])rotate([180,0,0])enclosure_cap(true);
 else if(id=="D013")translate([0,0,48])enclosure_cap(false);
 else if(id=="D014")translate([0,0,45])enclosure_shell();
 else if(id=="D015")translate([0,0,-20.5])control_local();
 else if(id=="D016")gear_print();
 else if(id=="D017")axle();
 else if(id=="D018")insert();
 else if(id=="D019")pin();
 else assert(false,str("Unknown part: ",id));
}
if(part=="assembly")full_assembly();
else if(part=="exploded")full_assembly(exploded_gap);
else if(part=="encoder_print_set"){printable("D016");translate([15,0,0])printable("D017");translate([24,0,0])printable("D018");for(i=[0:3])translate([-8+i*9,15,0])printable("D019");}
else if(part=="axle_pins_print_set"){for(i=[0:3])translate([i*9,0,0])printable("D019");translate([0,12,0])printable("D017");}
else if(part=="gear_insert_print_set"){printable("D016");translate([16,0,0])printable("D018");}
else if(part=="caps_washer_print_set"){ // 3-part small bed grouping; shell and control use individual export.
 printable("D005");translate([55,0,0])printable("D012");translate([55,77,0])printable("D013");
}
else printable(part);
