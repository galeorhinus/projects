// C02k_EC_T01: dry-end PCB carrier fit coupon, mm.
// Two aligned print materials; PETG body and removable PLA slot inserts.
// Owner-selected future cap envelope 95 x 70 x 3; this is a local coupon only.
/* [Output] */
part="assembly"; // [assembly,PETG,PLA,board_preview]
/* [Board fit] */
board_width_min=48.6;
board_width_max=50.2;
board_thickness=1.6;
root_width=50.8;
slot_h=2.0;
engagement=3.0;
/* [Cap and rails] */
cap_t=3;
rear_clearance=15.5; // cap inner face to nominal board underside
wall=2.4;
lip_t=2;
rail_len=20;
tab_len=8;
tab_h=5;
pla_root_gap=0.10; // keep the removable strip slightly off outer slot root
/* [Hidden] */
e=.02;
w=root_width+2*wall;
l=rail_len+tab_len;
slot_z=cap_t+rear_clearance;
top_z=slot_z+slot_h+lip_t;
assert(root_width>=board_width_max);
assert(slot_h>board_thickness);
assert(engagement>(root_width-board_width_min));
assert(pla_root_gap>=0 && pla_root_gap<engagement);
assert(tab_len>=4);
module left_rail(){
    // Lower ledge is continuous and supports the PLA pull-tab extension.
    translate([0,0,cap_t-e])
        cube([wall+engagement,l,rear_clearance+e]);
    // Side wall and upper lip support contact faces; slot is open at both ends.
    translate([0,0,slot_z-e]) cube([wall,rail_len,slot_h+lip_t+e]);
    translate([0,0,slot_z+slot_h]) cube([wall+engagement,rail_len,lip_t]);
}
module petg(){
    union(){
        cube([w,l,cap_t]);
        left_rail();
        translate([w,0,0]) mirror([1,0,0]) left_rail();
    }
}
module left_pla(){
    union(){
        translate([wall+pla_root_gap,0,slot_z])
            cube([engagement-pla_root_gap,l,slot_h]);
        // Raised accessible tab is above the roof-free extension, outside the slot.
        translate([wall+pla_root_gap,rail_len+1,slot_z+slot_h-e])
            cube([engagement-pla_root_gap,tab_len-1,tab_h-slot_h+e]);
    }
}
module pla(){
    left_pla();
    translate([w,0,0]) mirror([1,0,0]) left_pla();
}
module board_preview(){
    color("seagreen",.8)
        translate([(w-board_width_max)/2,-21,slot_z+0.2])
        cube([board_width_max,70,board_thickness]);
}
if(part=="PETG") petg();
else if(part=="PLA") pla();
else if(part=="board_preview"){color("slategray")petg();board_preview();}
else if(part=="assembly"){color("slategray")petg();color("orange")pla();}
else assert(false,"Unknown part");
