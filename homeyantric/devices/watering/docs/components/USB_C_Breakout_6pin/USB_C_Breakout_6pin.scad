// USB_C_Breakout_6pin | reference envelope ONLY; not a printable mount | mm
// Connector faces -Y, PCB front edge Y=0, bottom Z=0.
// W=owner measured; depth/height/span from listing; other parameters provisional.
// Confirm hole spacing, connector shell/axis and underside solder height before freezing mount.
pcb_w=21.76; pcb_d=13; pcb_t=1.6;
overall_h=5; port_overhang=1; port_w=9.1; shell_depth=8.0;
hole_pitch=16.3; hole_d=3.5; hole_y=2.5;
pad_pitch=2.54; pad_y=11.9; pad_d=1.0;
$fn=48;
module usb_c_breakout_6pin(){
 color("firebrick") difference(){
  translate([-pcb_w/2,0,0]) cube([pcb_w,pcb_d,pcb_t]);
  for(x=[-hole_pitch/2,hole_pitch/2]) translate([x,hole_y,-.05]) cylinder(d=hole_d,h=pcb_t+.1);
  for(i=[-2.5:1:2.5]) translate([i*pad_pitch,pad_y,-.05]) cylinder(d=pad_d,h=pcb_t+.1);
 }
 color("silver") translate([-port_w/2,-port_overhang,pcb_t]) cube([port_w,shell_depth,overall_h-pcb_t]);
}
usb_c_breakout_6pin();
