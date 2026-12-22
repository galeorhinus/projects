// EC P09 — detailed C02k/P04 mechanical assembly, REVIEW ONLY.
// Derived from P04 blob 62706dd3f49794a345923be6411241281e185f67; unchanged drive cuts and hydraulic passages.
// Independent pump saddles, integrated structural feet and lid-mounted PCB rails.
use <../../trials/C02k_3_Outlet/C02k_3_Outlet.scad>
use <../../trials/C02k_3_Outlet/Selector_3_Outlet.scad>
use <../../studies/Compact_Axial_Separation/Compact_Axial_Study.scad>
use <../../lib/Design_D_v7_2a_Remaining_Parts.scad>
use <EC_P09_Mechanical_Integration.scad>
view_mode="assembly"; // [assembly,native,stator,base,core,board,core_pump_check,core_board_check,rim_check]
show_core=true;
show_mounts=true;
show_board=true;
show_straps=true;
show_lid=true;
show_limit_box=false;
pump_x=54;
pump_y=16;
pump_bore_r=17.1;
$fn=96;

module p09_detailed_stator(mounts=true){
 union(){
  // Same x28.5 crop as P04; preserve actual C02k passage and clamp geometry.
  intersection(){stator_full_3();p09_box3([-100,-100,-100],[28.5,100,150]);}
  if(mounts)p09_front_foot();
 }
}
module p09_base_without_old_pump(){
 sa=42; pts=[[-11.5,-22],[23.5,-8],[5,24]]; e=.03;
difference(){union(){
 translate([0,0,29])linear_extrude(5)difference(){union(){
 for(i=[0:1])translate(pts[i])circle(r=5);
 ln(pts[0],pts[1],5,5);ln(pts[0],sp([-24,-5]),5,5);ln(pts[0],sp([-24,5]),5,5);
 for(y=[-5,5])ln(pts[1],sp([34.75,y]),5,4.5);
 for(s=[-1,1]){ln(pts[s<0?1:0],ep([-5,s*15.5]),5,4.5);ln(ep([-5,s*15.5]),ep([7,s*15.5]),4.5,4.5);}
 // Original pump-side rib extensions removed; new positive-Y load paths below.
 // Continuous curved load path on selector left, full base thickness.
 for(a=[140:5:220])ln([21.5*cos(a),21.5*sin(a)],[21.5*cos(a+5),21.5*sin(a+5)],3.8,3.8);
 ln([21.5*cos(225),21.5*sin(225)],sp([-24,5]),3.8,4.5);
 ln([21.5*cos(140),21.5*sin(140)],ep([-5,15.5]),3.8,4.5);
 // Bed-reaching support ear and rounded clamp pad.
 ln(ep([4,15.5]),ep([-8,15.5]),5.5,4.5);
 ln(ep([-5,15.5]),[-12,11],4.5,3.5);
 ln(ep([-5,-15.5]),[12,11],4.5,3.5);
 ln([12,11],[0,13.5],3.5,3.5);
 ln([0,13.5],[-12,11],3.5,3.5);
 } eb()translate([-8,-12.3])square([20,24.6]);circle(d=25);}
 // Mount 3: reduced flat pad, M3 socket head sits above Z31.5.
 cc(pts[2],10,29,31.5);
 translate([0,0,29])linear_extrude(2.5)ln(pts[2],ep([2,-15.5]),5,4);
 // New pump saddle and bridge ribs; no old X44 pump collar or lugs.
 // Old P04 pump saddle omitted; independent saddles now mount on lid.
 // Integrated near ear: 45 degree underside gusset; preserve seat.
 rotate([0,0,sa]){bb(-29,-18,-10,10,29,66.25);hull(){bb(-29,-18,-10,10,51.75,51.78);bb(-29,-10.5,-10,10,59.25,66.25);}for(y=[-5,5])cc([34.75,y],9,29,66.25);bb(31,38,-5,5,29,66.25);}
 // Rail stops (nominal gear centre23) and two M3 nut-backed clamps.
 eb()for(y=[-15.5,15.5])bb(-10,-7.5,y-3.5,y+3.5,34-e,36.5);
 }
 cc([0,0],14.5,28.8,34.2);
 for(a=[45:90:315])cc(rr([28,0],a),3.4,28.8,34.3);
 cc(rr([0,10],42),3,28.8,34.3);
 for(i=[0:1])cc(pts[i],3.3,28.8,34.2);
 cc(pts[2],3.3,28.8,31.7);
 // Flat bearing seat: no countersink.
 rotate([0,0,sa])for(y=[-5,5]){cc([-14.75,y],2.7,56.25,66.45);cc([34.75,y],2.7,56.25,66.45);}
 // Restore rib slots, open toward servo body; 1.6 wide, 4 mm deep candidate.
 rotate([0,0,sa]){bb(-16.15,-10.15,-.8,.8,62.25,66.45);bb(30.15,36.15,-.8,.8,62.25,66.45);}
 eb()for(y=[-15.5,15.5]){cc([clamp_x(y),y],3.4,28.8,34.2);hex([clamp_x(y),y],5.7,28.8,31.8);}
 // Preserve full relocated motor clearance through base.
 translate([pump_x,pump_y,28.8])cylinder(r=pump_bore_r,h=38);
 // Servo flange extraction relief R12.5.
 cc([0,0],26.5,47,66.45);
 // C02e: global shell-parallel trim, preserve all mount axes.
 bb(-100,-26,-100,100,28,70);
 // Reserve driver access over original two ordinary screws.
 for(i=[0:1])cc(pts[i],7.2,34,70);
 cc(pts[2],7.2,31.5,70);
 }}

module p09_detailed_base(mounts=true){
 union(){p09_base_without_old_pump();if(mounts)p09_rear_foot();}
}

module p09_detailed_core(mounts=true){
 color("steelblue",.55)study_frame();
 color("steelblue",.65)study_cover_3();
 color("steelblue",.65)p09_detailed_stator(mounts);
 color("khaki")washer_assembly(60);
 color("royalblue")p09_detailed_base(mounts);
 c02g_fixed_screws();
 theta=42;
 color("mediumpurple")rotate([0,0,theta])extended_rotor();
 color("orange")rotate([0,0,theta])c02d_adapter();
 color("gray",.65)servo_envelope();
 color("silver")rotate([0,0,theta]){c02d_disc();c02d_screws();}
 eb(0)encoder_detail(theta);
}

module p09_rim_local(){
 include <../../../../peripherals/reservoir-adapter/studies/Integrated_Lid_L01/L02-T04_R25_Snug_Rim_Fit_Coupon.scad>
}
module p09_rim(){rotate([0,0,-90])mirror([0,0,1])p09_rim_local();}
module p09_exact_layout(){
 if(show_core)p09_detailed_core(show_mounts);
 if(show_board)p09_board();
 p08_plumbing();
 if(show_mounts){p09_independent_mounts();if(show_straps)p09_straps();}
 if(show_limit_box)p08_limit();
}
if(view_mode=="stator")p09_detailed_stator(show_mounts);
else if(view_mode=="base")p09_detailed_base(show_mounts);
else if(view_mode=="core")p09_detailed_core(show_mounts);
else if(view_mode=="board"){p09_board();if(show_mounts)p09_independent_mounts();}
else if(view_mode=="core_pump_check")color("red")intersection(){p09_detailed_core(show_mounts);p09_pump_body();}
else if(view_mode=="core_board_check")color("red")intersection(){p09_detailed_core(show_mounts);p09_board();}
else if(view_mode=="rim_check")color("red")intersection(){p09_rim();p09_blind_bosses();}
else if(view_mode=="native")p09_exact_layout();
else {if(show_lid){p09_lid(false);color("tan")p09_rim();}p08_install()p09_exact_layout();}
