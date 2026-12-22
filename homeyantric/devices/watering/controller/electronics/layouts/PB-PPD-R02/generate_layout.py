#!/usr/bin/env python3
"""PB-PPD-R02 as-built drawing, reconstructed from records for owner audit.

Reads the R01 board model (../../PB-PPD-R01.py) and this folder's layout.json.
Applies the R02 changes (J3 moved, J6 power pins swapped, C1 and D1 moved,
ground hub bridge in column 29), runs the R01 net check on the result, and
tests the model against every owner continuity check in layout.json before
drawing anything.

All labels are the PHYSICAL column,row printed on the board
(R01 drawing coordinates +6 columns, +1 row). The board has rows 1-24, so the
R01 drawing's row 0 is physical row 1 and its row 24 is off the board.

Usage: python3 generate_layout.py [output_dir]
Writes PB-PPD-R02_front.svg and PB-PPD-R02_back.svg (mirrored solder side).
"""
import importlib.util
import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True   # importing the R01 model must not leave __pycache__ in the repo
HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("r01", HERE.parent.parent / "PB-PPD-R01.py")
L = importlib.util.module_from_spec(spec)
spec.loader.exec_module(L)
LAY = json.loads((HERE / "layout.json").read_text())
DC, DR = LAY["coordinate_system"]["offset_from_R01"]          # 6, 1

def d(p):   # physical -> R01 drawing coordinates (used by the R01 board model)
    return (p[0] - DC, p[1] - DR)
def ph(p):  # drawing -> physical
    return (p[0] + DC, p[1] + DR)
def pt(p):
    c, r = ph(p)
    return f"({c},{r})"

R01_PARTS = dict(L.PARTS)
R01_WIRES = list(L.WIRES)
R01_BRIDGES = list(L.BRIDGES)

# ------------------------------------------------------------------ R02 model
STAGE1 = ["J1", "J2", "J3", "J4", "J6", "C1", "Q1", "D1", "R1", "R2"]
STAGE2 = ["J7", "J8", "J9", "R3", "R4", "R5", "Q2"]
PARTS = {}
for name in STAGE1:
    pins = sorted(LAY["parts"][name], key=lambda p: (p["pad"][1], p["pad"][0]))
    PARTS[name] = [(*d(p["pad"]), p["label"], p["net"]) for p in pins]
for name in STAGE2:
    PARTS[name] = R01_PARTS[name]
# Parts recorded as unchanged must sit exactly where R01 put them.
for name in ("J1", "J2", "J4", "Q1", "R1", "R2"):
    assert sorted((c, r, n) for c, r, _, n in PARTS[name]) == \
           sorted((c, r, n) for c, r, _, n in R01_PARTS[name]), name

# Stage 1 link and bridge numbers follow the R01 Stage 1 guide (W/B are 1-based).
S1_WIRES = {1, 2, 3, 4, 5, 8, 9, 10, 11, 21, 22, 23, 24, 26, 27}
S1_BRIDGES = {1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 17, 18, 19, 20, 21, 22}
ROUTE_NOTE = "connection confirmed by continuity; route and landing hole not recorded"

WIRES = []      # dicts: id, a, b, net, st (s1 | unrec | s2), note
for i, (a, b, net) in enumerate(R01_WIRES, 1):
    w = dict(id=f"W{i}", a=a, b=b, net=net, st="s1" if i in S1_WIRES else "s2", note="")
    if i == 8:      # J6 VCC now lands on the top J6 row (30,4)
        w.update(b=d((29, 4)), st="unrec", note="J6 3V3 now on the top pin; " + ROUTE_NOTE)
    if i == 9:      # J6 GND now lands on the second row (30,5)
        w.update(b=d((29, 5)), st="unrec", note="J6 GND now on pin 2; " + ROUTE_NOTE)
    if i == 27:     # R01 lands it at drawing (15,24) = physical (21,25): not on the board
        w.update(b=d((21, 23)), st="unrec", note="hub to GND strip; R01 landing is off the board, real landing not recorded")
    WIRES.append(w)
WIRES.append(dict(id="J3a", a=d((13, 2)), b=d((21, 2)), net="GND", st="unrec",
                  note="J3 GND to ground bus; bus landing row not recorded"))
WIRES.append(dict(id="J3b", a=d((13, 3)), b=d((28, 3)), net="V5", st="unrec",
                  note="J3 +5 V to 5 V bus; bus landing row not recorded"))

BRIDGES = []    # dicts: id, a, b, st (s1 | legacy | inferred | s2), note
for i, (a, b) in enumerate(R01_BRIDGES, 1):
    if i in (5, 6, 7):
        continue    # R01 hub in column 30; the owner built it in column 29 (below)
    st = "s1" if i in S1_BRIDGES else "s2"
    note = ""
    if i == 4:
        st, note = "legacy", "old J3 +5 V pad to 5 V bus; J3 no longer fitted there"
    BRIDGES.append(dict(id=f"B{i}", a=a, b=b, st=st, note=note))
for k, r in enumerate((9, 10, 11), 5):
    BRIDGES.append(dict(id=f"B{k}", a=d((29, r)), b=d((29, r + 1)), st="s1",
                        note="ground hub, owner-confirmed run (29,9)–(29,12)"))
BRIDGES.append(dict(id="C1−", a=d((29, 12)), b=d((29, 13)), st="inferred",
                    note="C1 − reaches GND (checked); how its joint meets the hub is not recorded"))
# Owner-proposed Stage 2 changes (layout.json stage2.planned_changes): drawn, not built.
PLAN = LAY["stage2"].get("planned_changes")
if PLAN:
    PARTS["J9"] = [(*d(p["pad"]), p["label"], p["net"]) for p in sorted(PLAN["J9"], key=lambda p: p["pad"][1])]
    assert [n for *_, n in PARTS["J9"]] == [n for *_, n in R01_PARTS["J9"]], "J9 pin order changed"
    for k in PLAN["links"]:
        WIRES.append(dict(id=k["id"], a=d(k["a"]), b=d(k["b"]), net=k["net"], st="plan", note=k["note"]))
    for k in PLAN["bridges"]:
        BRIDGES.append(dict(id=k["id"], a=d(k["a"]), b=d(k["b"]), st="plan", note=k["note"]))
BRIDGES.sort(key=lambda b: (len(b["id"]), b["id"]))

# ------------------------------------------------------------------ checks
# The R01 checker accepts rows 1-24, which are exactly the printed rows, so run it
# in physical row numbers (ESP32 pin 1 in row 3) and shift back for drawing.
PROWS = range(1, 25)    # rows printed on the board
DROWS = [r - DR for r in PROWS]
def rows(p, k): return (p[0], p[1] + k)
L.PARTS = {n: [(c, r + DR, lab, net) for c, r, lab, net in pins] for n, pins in PARTS.items()}
L.WIRES = [(rows(w["a"], DR), rows(w["b"], DR), w["net"]) for w in WIRES]
L.BRIDGES = [(rows(b["a"], DR), rows(b["b"], DR)) for b in BRIDGES]
L.PIN1_ROW = 2 + DR
USED = {rows(h, -DR): who for h, who in L.check().items()}   # every net joined, no shorts, no hole reused
L.PIN1_ROW = 2
L.PARTS = PARTS
L.WIRES = [(w["a"], w["b"], w["net"]) for w in WIRES]
L.BRIDGES = [(b["a"], b["b"]) for b in BRIDGES]

def copper(skip=None):
    """Copper-only graph as built (no ESP32 fitted, no part conducts, no planned changes)."""
    parent = {}
    def f(x):
        parent.setdefault(x, x)
        while parent[x] != x:
            parent[x] = parent[parent[x]]; x = parent[x]
        return x
    for w in WIRES:
        if w["id"] != skip and w["st"] != "plan":
            parent[f(L.pad_of(*w["a"]))] = f(L.pad_of(*w["b"]))
    for b in BRIDGES:
        if b["id"] != skip and b["st"] != "plan":
            parent[f(L.pad_of(*b["a"]))] = f(L.pad_of(*b["b"]))
    return lambda p: f(L.pad_of(*d(p)))

root = copper()
for chk in LAY["checks"]:
    got = root(chk["a"]) == root(chk["b"])
    assert got == chk["continuity"], ("owner check disagrees with drawing", chk)
# C1 negative to J3 GND (assembly checkpoint, not in the pair list)
assert root((29, 13)) == root((12, 2)) and root((28, 12)) == root((12, 3))
N_CHECKS = len(LAY["checks"]) + 2
print(f"PASS: R01 net check on the R02 model{' with planned changes' if PLAN else ''}; "
      f"all {N_CHECKS} recorded owner continuity results agree with the as-built part.")

# ------------------------------------------------------------------ drawing
P = L.P
L.OX = 330
L.OY = 220
add = L.add
X, Y = (lambda c: L.X(c)), (lambda r: L.Y(r))
STAGE2_NETS = {"FLOW5", "IO9", "IO15", "IO16", "IO17", "IO18", "BUZB", "BUZC"}

def board(used, mirror):
    bridged = {L.pad_of(*p) for b in BRIDGES for p in (b["a"], b["b"])}
    used_pads = {L.pad_of(*h) for h in used} | bridged
    x0, x1 = min(X(L.C0), X(L.C1)) - 0.5 * P, max(X(L.C0), X(L.C1)) + 0.5 * P
    y0, y1 = Y(DROWS[0]) - 0.6 * P, Y(DROWS[-1]) + 0.6 * P
    add(f'<rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" fill="#eef4fc" stroke="#9db8de" stroke-width="1.5"/>')
    for c in range(L.C0, L.C1 + 1):
        k = L.KIND[c]
        if k == "B":
            add(f'<rect x="{X(c)-0.34*P}" y="{Y(DROWS[0])-0.4*P}" width="{0.68*P}" height="{(len(DROWS)-1)*P+0.8*P}" rx="{0.34*P}" fill="{L.COPPER}" stroke="#c9a86a" stroke-width="0.8"/>')
        elif k == "a":
            for r in DROWS:
                xl = min(X(c), X(c + 1)) - 0.4 * P
                if ("pair", c, r) in used_pads:
                    add(f'<rect x="{xl}" y="{Y(r)-0.34*P}" width="{1.8*P}" height="{0.68*P}" rx="{0.34*P}" fill="{L.COPPER}" stroke="#c9a86a" stroke-width="0.8"/>')
                else:
                    add(f'<rect x="{xl}" y="{Y(r)-0.34*P}" width="{1.8*P}" height="{0.68*P}" rx="{0.34*P}" fill="none" stroke="#aebbcb" stroke-width="1.2"/>')
        for r in DROWS:
            if (c, r) in used:
                add(f'<circle cx="{X(c)}" cy="{Y(r)}" r="{0.14*P}" fill="#15171a"/>')
            else:
                add(f'<circle cx="{X(c)}" cy="{Y(r)}" r="{0.11*P}" fill="none" stroke="#9aa7b8" stroke-width="1.2"/>')
    for c in range(L.C0, L.C1 + 1):
        add(f'<text x="{X(c)}" y="{y0-20}" class="ax" text-anchor="middle">{c+DC}</text>')
        add(f'<text x="{X(c)}" y="{y1+32}" class="ax" text-anchor="middle">{c+DC}</text>')
    for r in DROWS:                    # outside the connector pin labels
        add(f'<text x="{x0-RL}" y="{Y(r)+4}" class="ax" text-anchor="end">{r+DR}</text>')
        add(f'<text x="{x1+RL}" y="{Y(r)+4}" class="ax">{r+DR}</text>')
    add(f'<text x="{x0-RL}" y="{Y(DROWS[0])-0.9*P}" class="ax" text-anchor="end">row</text>')
    add(f'<text x="{x1+RL}" y="{Y(DROWS[0])-0.9*P}" class="ax">row</text>')
    for c, t in ((8, "3V3"), (15, "GND"), (22, "+5 V")):
        add(f'<text x="{X(c)}" y="{y1+16}" class="bus" text-anchor="middle">{t}</text>')
    add(f'<text x="{(x0+x1)/2}" y="{y0-38}" class="dim" text-anchor="middle">column numbers as printed on your board (12–30); rows 1–24</text>')
    return x0, y0, x1, y1

RL, TT = 48, 3.3 * P      # row-number offset from the board edge; title offset from the pins

def header(name, pins, title, side):
    """L.header with the title pushed out past the row numbers."""
    rs = [p[1] for p in pins]; c = pins[0][0]
    add(f'<rect x="{X(c)-0.45*P}" y="{Y(min(rs))-0.45*P}" width="{0.9*P}" height="{(max(rs)-min(rs))*P+0.9*P}" rx="3" fill="#15171a"/>')
    for c_, r_, lab, _ in pins:
        add(f'<rect x="{X(c_)-3.5}" y="{Y(r_)-3.5}" width="7" height="7" fill="#d6b35a"/>')
        add(f'<text x="{X(c_) + side*0.75*P}" y="{Y(r_)+4}" class="pl" text-anchor="{"start" if side>0 else "end"}">{lab}</text>')
    my = (Y(min(rs)) + Y(max(rs))) / 2
    lines = title.split("|")
    for k, t in enumerate(lines):
        add(f'<text x="{X(c) + side*TT}" y="{my - 8*(len(lines)-1) + k*16 + 4}" class="{"jt" if k==0 else "js"}" text-anchor="{"start" if side>0 else "end"}">{t}</text>')

def ghost(fn):
    add('<g opacity="0.3">'); fn(); add('</g>')

def side_note(r, lines, cls="js"):
    for k, t in enumerate(lines):
        add(f'<text x="{X(24)+TT}" y="{Y(r)+4+k*15}" class="{cls if k else "jt"}">{t}</text>')

def front():
    hd = header
    hd("J3", PARTS["J3"], "J3 5 V in|2-pin JST, GND on top", -1)
    hd("J1", PARTS["J1"], "J1 HX711|4-pin JST", -1)
    hd("J2", PARTS["J2"], "J2 Servo|3-pin header", -1)
    ghost(lambda: (hd("J7", PARTS["J7"], "J7 flow|not fitted", -1),
                   hd("J8", PARTS["J8"], "J8 panel|not fitted", -1)))
    hd("J6", PARTS["J6"], "J6 AS5600|3V3 on top, not R01", 1)
    hd("J4", PARTS["J4"], "J4 Pump|− is switched, not GND", 1)
    ghost(lambda: hd("J9", PARTS["J9"], "J9 buzzer|planned here, not fitted", 1))
    if PLAN:
        add(f'<text x="{X(24)+TT}" y="{Y(d((30, 19))[1])+4}" class="warn">R01 J9 spot (30,19–20): no room</text>')
        add(f'<text x="{X(24)+TT}" y="{Y(d((30, 19))[1])+19}" class="js">beside Q1; J9 moves to (30,1–2)</text>')
    # old J3 position, now empty
    for r in (7, 8):
        add(f'<rect x="{X(24)-7}" y="{Y(r)-7}" width="14" height="14" fill="none" stroke="#b3261e" stroke-width="1.6" stroke-dasharray="3 2"/>')
    add(f'<text x="{X(24)+TT}" y="{Y(7.5)+4}" class="warn">old J3 pads (30,8–9): empty</text>')
    # R1, R2 flat under the ESP32
    L.resistor_flat((12, 8), (12, 12), "", ["#d22", "#d22", "#a52"], 1)
    L.resistor_flat((14, 12), (14, 16), "", ["#8b4513", "#000", "#f80"], 1)
    L.ulabel(12.45, 9.6, "R1 220"); L.ulabel(13.6, 14.6, "R2", "end"); L.ulabel(13.6, 15.4, "10k", "end")
    def s2parts():
        L.resistor_flat((13, 2), (13, 6), "", ["#8b4513", "#000", "#f80"], 1)
        L.resistor_flat((14, 6), (14, 10), "", ["#d22", "#000", "#f80"], 1)
        L.resistor_flat((17, 15), (17, 19), "", ["#8b4513", "#000", "#d22"], 1)
        add(f'<rect x="{X(16)-0.62*P}" y="{Y(18)-0.45*P}" width="{0.5*P}" height="{2.9*P}" rx="6" fill="#222"/>')
    ghost(s2parts)
    L.ulabel(12.6, 4.0, "R3?", "end"); L.ulabel(14.45, 8.0, "R4?"); L.ulabel(17.45, 17.0, "R5?")
    L.ulabel(15.2, 21.4, "Q2?", "end")
    # C1: + in the 5 V bus (28,12), − at (29,13)
    (pc, pr), (nc, nr) = PARTS["C1"][0][:2], PARTS["C1"][1][:2]
    cx, cy = (X(pc) + X(nc)) / 2, (Y(pr) + Y(nr)) / 2
    add(f'<circle cx="{cx}" cy="{cy}" r="{1.45*P}" fill="#1d3b6e" fill-opacity="0.55" stroke="#9fb6d9" stroke-width="2"/>')
    for c, r, lab in ((pc, pr, "+"), (nc, nr, "−")):
        add(f'<circle cx="{X(c)}" cy="{Y(r)}" r="5" fill="#d0d0d0" stroke="#333"/>')
        add(f'<text x="{X(c)+(-9 if lab == "+" else 9)}" y="{Y(r)+(-6 if lab == "+" else 14)}" class="ul" text-anchor="middle">{lab}</text>')
    side_note(10.6, ["C1 1000 µF 35 V", "(stands in for 470 µF 10 V)", "+ (28,12) bus · − (29,13)"])
    # Q1 standing on column 30, rows 15–17
    add(f'<rect x="{X(24)-0.38*P}" y="{Y(14)-0.5*P}" width="{0.76*P}" height="{3*P}" rx="3" fill="#1d1f22" fill-opacity="0.85"/>')
    for c, r, lab, _ in PARTS["Q1"]:
        add(f'<circle cx="{X(c)}" cy="{Y(r)}" r="4" fill="#d0d0d0"/>')
        add(f'<text x="{X(c)+0.75*P}" y="{Y(r)+4}" class="pl">{lab}</text>')
    side_note(14.4, ["Q1 IRLZ34N", "G D S top to bottom", "standing or folded? check"])
    # D1 from K (28,20) in the 5 V bus to A (29,24)
    (kc, kr), (ac, ar) = PARTS["D1"][0][:2], PARTS["D1"][1][:2]
    xk, yk, xa, ya = X(kc), Y(kr), X(ac), Y(ar)
    add(f'<line x1="{xk}" y1="{yk}" x2="{xa}" y2="{ya}" stroke="#a9a9a9" stroke-width="2.4"/>')
    t0, t1 = 0.25, 0.75
    add(f'<line x1="{xk+(xa-xk)*t0}" y1="{yk+(ya-yk)*t0}" x2="{xk+(xa-xk)*t1}" y2="{yk+(ya-yk)*t1}" stroke="#202326" stroke-width="14"/>')
    add(f'<line x1="{xk+(xa-xk)*t0}" y1="{yk+(ya-yk)*t0}" x2="{xk+(xa-xk)*(t0+0.06)}" y2="{yk+(ya-yk)*(t0+0.06)}" stroke="#ddd" stroke-width="14"/>')
    for x_, y_ in ((xk, yk), (xa, ya)):
        add(f'<circle cx="{x_}" cy="{y_}" r="4.5" fill="#d0d0d0" stroke="#333"/>')
    L.ulabel(kc - 0.25, kr - 0.4, "K", "end"); L.ulabel(ac - 0.25, ar + 0.2, "A", "end")
    side_note(22.3, ["D1 1N5822", "stripe (K) at (28,20) in the bus", "A at (29,24); may sit on solder side"])

PLAN_COL = "#2e7d32"

def wire(w, k):
    pts = L.wire_path(w["a"], w["b"], k)
    path = "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in pts)
    col = L.NET_COL[w["net"]]
    if w["st"] == "plan":
        add(f'<path d="{path}" stroke="#ffffff" stroke-width="7" fill="none" stroke-linejoin="round" stroke-linecap="round"/>')
        add(f'<path d="{path}" stroke="{PLAN_COL}" stroke-width="3.4" fill="none" stroke-dasharray="10 4" stroke-linejoin="round" stroke-linecap="round"/>')
        for x, y in (pts[0], pts[-1]):
            add(f'<circle cx="{x}" cy="{y}" r="4.5" fill="{PLAN_COL}" stroke="#fff" stroke-width="1.2"/>')
        i = len(pts) // 2
        (xa, ya), (xb, yb) = pts[i - 1], pts[i]
        add(f'<rect x="{(xa+xb)/2-17}" y="{(ya+yb)/2-8}" width="34" height="16" rx="8" fill="{PLAN_COL}"/>')
        add(f'<text x="{(xa+xb)/2}" y="{(ya+yb)/2+4}" class="q" text-anchor="middle">NEW</text>')
        return
    if w["st"] == "s2":
        add('<g opacity="0.3">')
    add(f'<path d="{path}" stroke="#0b1d3a" stroke-width="5.5" fill="none" stroke-linejoin="round" stroke-linecap="round" opacity="0.55"/>')
    dash = "2 5" if w["st"] == "unrec" else "7 3"
    add(f'<path d="{path}" stroke="{col}" stroke-width="3.2" fill="none" stroke-dasharray="{dash}" stroke-linejoin="round" stroke-linecap="round"/>')
    for x, y in (pts[0], pts[-1]):
        add(f'<circle cx="{x}" cy="{y}" r="4.5" fill="{col}" stroke="#fff" stroke-width="1.2"/>')
    if w["st"] == "s2":
        add('</g>')
    if w["st"] == "unrec":
        i = len(pts) // 2
        (xa, ya), (xb, yb) = pts[i - 1], pts[i]
        mx, my = (xa + xb) / 2, (ya + yb) / 2
        add(f'<circle cx="{mx}" cy="{my}" r="8" fill="#b3261e" stroke="#fff" stroke-width="1.5"/>')
        add(f'<text x="{mx}" y="{my+4}" class="q" text-anchor="middle">?</text>')

def bridge(b):
    (c1, r1), (c2, r2) = b["a"], b["b"]
    xa, ya, xb, yb = X(c1), Y(r1), X(c2), Y(r2)
    if b["st"] == "inferred":
        add(f'<line x1="{xa}" y1="{ya}" x2="{xb}" y2="{yb}" stroke="#e08a00" stroke-width="9" stroke-linecap="round" stroke-dasharray="3 4"/>')
        return
    if b["st"] == "plan":
        add(f'<line x1="{xa}" y1="{ya}" x2="{xb}" y2="{yb}" stroke="{PLAN_COL}" stroke-width="9" stroke-linecap="round" opacity="0.85"/>')
        return
    op = {"s1": 1, "legacy": 0.7, "s2": 0.35}[b["st"]]
    add(f'<g opacity="{op}"><line x1="{xa}" y1="{ya}" x2="{xb}" y2="{yb}" stroke="#8f99a3" stroke-width="9" stroke-linecap="round"/>'
        f'<line x1="{xa}" y1="{ya}" x2="{xb}" y2="{yb}" stroke="#7d868f" stroke-width="2"/></g>')

def back(used):
    for (c, r), who in used.items():
        add(f'<circle cx="{X(c)}" cy="{Y(r)}" r="5.2" fill="#c9ced4" stroke="#6b737c" stroke-width="1"/>')
    for b in BRIDGES:
        bridge(b)
    for k, w in enumerate(WIRES, 1):
        wire(w, k)
    for name, pins in PARTS.items():
        xs = [X(c) for c, r, _, _ in pins]; ys = [Y(r) for c, r, _, _ in pins]
        mx, my = sum(xs) / len(xs), sum(ys) / len(ys)
        s_ = 1 if mx > X(15) else -1
        cls = "ghost " if name in STAGE2 else ""
        if name.startswith("J"):
            add(f'<text x="{mx + s_*TT}" y="{my+4}" class="{cls}jt" text-anchor="{"start" if s_ > 0 else "end"}">{name}</text>')
            for c, r, lab, _ in pins:
                add(f'<text x="{X(c) + s_*0.45*P}" y="{Y(r)+3.5}" class="{cls}bl" text-anchor="{"start" if s_ > 0 else "end"}">{lab}</text>')
        elif name not in STAGE2:
            add(f'<text x="{mx+7}" y="{my-7}" class="ul">{name}</text>')
    for i in range(22):
        r = L.PIN1_ROW + i
        for c, lab in ((L.HL, L.LEFT[i]), (L.HR, L.RIGHT[i])):
            if (c, r) in used:
                s_ = 1 if X(c) > X(15) else -1
                add(f'<text x="{X(c) - s_*0.5*P}" y="{Y(r)+3.5}" class="pin on" text-anchor="{"end" if s_ > 0 else "start"}">{lab}</text>')
    hc, hr = d((30, 10))     # beside the hub run (29,9)–(29,12), outside column 30
    s_ = -1 if L.MIRROR else 1
    add(f'<text x="{X(hc) + s_*0.45*P}" y="{Y(hr + 0.5)+4}" class="ul" text-anchor="{"start" if s_ > 0 else "end"}">GND hub</text>')

def front_list(y):
    add(f'<text x="30" y="{y}" class="h2">Parts on your board (physical column,row)</text>'); y += 22
    rows = [
        ("J3 5 V in", "(12,2) GND · (12,3) +5 V", "moved from (30,8–9) on R01; those pads are empty"),
        ("J1 HX711", "(12,5–8) GND · VCC · DT · SCK", "same as R01"),
        ("J2 Servo", "(12,10–12) GND · +5 V · SIG", "same as R01"),
        ("J6 AS5600", "(30,4–7) 3V3 · GND · SDA · SCL", "3V3 and GND swapped against R01; re-pin the cable"),
        ("C1", "+ (28,12) · − (29,13)", "1000 µF 35 V stand-in; − moved down one row"),
        ("Q1 IRLZ34N", "(30,15–17) G · D · S", "same as R01"),
        ("D1 1N5822", "K (28,20) · A (29,24)", "K moved into the 5 V bus; stripe at the top"),
        ("J4 Pump", "(30,21–22) + · −", "same as R01; − is the switched drain"),
        ("R1 220 Ω", "(18,9)–(18,13)", "flat under the ESP32, same as R01"),
        ("R2 10 kΩ", "(20,13)–(20,17)", "flat under the ESP32, same as R01"),
        ("Stage 2 (faded)", "J7, J8, J9 · R3, R4, R5, Q2", "connectors not fitted; resistors and Q2 not recorded"),
        ("J9 buzzer (plan)", "(30,1) BZ− · (30,2) BZ+", "moved from (30,19–20), no room beside Q1; same pin order"),
    ]
    for a, b, c in rows:
        add(f'<text x="30" y="{y}" class="tb"><tspan font-weight="700">{a}</tspan></text>')
        add(f'<text x="180" y="{y}" class="tb">{b}</text>')
        add(f'<text x="470" y="{y}" class="sm">{c}</text>'); y += 19
    return y + 8

def back_list(y):
    add(f'<text x="30" y="{y}" class="h2">How to read it</text>'); y += 22
    keys = [
        ("solid", "Dashed coloured link: Stage 1 wire built from the R01 guide; your continuity checks confirm both ends."),
        ("unrec", "Dotted link with ?: both ends confirmed by continuity, but the route and landing hole were never recorded."),
        ("s2", "Faded: Stage 2 wiring. Present on the board, never audited."),
        ("inf", "Orange dotted bar: inferred joint. C1 − tests as GND, but how it meets the hub is not recorded."),
    ] + ([("plan", "Green with NEW: planned change, not built yet (J9 buzzer move).")] if PLAN else [])
    for k, t in keys:
        if k == "solid":
            add(f'<line x1="32" y1="{y-4}" x2="72" y2="{y-4}" stroke="#2f6db5" stroke-width="3.5" stroke-dasharray="7 3"/>')
        elif k == "unrec":
            add(f'<line x1="32" y1="{y-4}" x2="72" y2="{y-4}" stroke="#2f6db5" stroke-width="3.5" stroke-dasharray="2 5"/>')
            add(f'<circle cx="52" cy="{y-4}" r="7" fill="#b3261e"/><text x="52" y="{y}" class="q" text-anchor="middle">?</text>')
        elif k == "s2":
            add(f'<line x1="32" y1="{y-4}" x2="72" y2="{y-4}" stroke="#7e57c2" stroke-width="3.5" stroke-dasharray="7 3" opacity="0.3"/>')
        elif k == "plan":
            add(f'<line x1="32" y1="{y-4}" x2="72" y2="{y-4}" stroke="{PLAN_COL}" stroke-width="3.5" stroke-dasharray="10 4"/>')
            add(f'<rect x="38" y="{y-11}" width="28" height="14" rx="7" fill="{PLAN_COL}"/><text x="52" y="{y}" class="q" text-anchor="middle" style="font-size:9px">NEW</text>')
        else:
            add(f'<line x1="36" y1="{y-4}" x2="68" y2="{y-4}" stroke="#e08a00" stroke-width="9" stroke-dasharray="3 4"/>')
        add(f'<text x="84" y="{y}" class="tb">{t}</text>'); y += 22
    y += 8
    add(f'<text x="30" y="{y}" class="h2">Stage 1 wire links</text>'); y += 20
    s1 = [w for w in WIRES if w["st"] in ("s1", "unrec")]
    names = {"V5": "+5 V", "GATE": "gate", "DRAIN": "drain"}
    half = (len(s1) + 1) // 2
    for i, w in enumerate(s1):
        cx = 30 if i < half else 520
        yy = y + (i % half) * 19
        dash = "2 4" if w["st"] == "unrec" else "6 3"
        add(f'<line x1="{cx}" y1="{yy-4}" x2="{cx+22}" y2="{yy-4}" stroke="{L.NET_COL[w["net"]]}" stroke-width="3.5" stroke-dasharray="{dash}"/>')
        flag = "  ?" if w["st"] == "unrec" else ""
        add(f'<text x="{cx+30}" y="{yy}" class="tb"><tspan font-weight="700">{w["id"]}</tspan> {names.get(w["net"], w["net"])}: {pt(w["a"])} → {pt(w["b"])}<tspan class="qt">{flag}</tspan></text>')
    y += half * 19 + 10
    add(f'<text x="30" y="{y}" class="h2">Stage 1 solder bridges</text>'); y += 20
    s1b = [b for b in BRIDGES if b["st"] in ("s1", "legacy", "inferred")]
    third = (len(s1b) + 2) // 3
    for i, b in enumerate(s1b):
        cx = 30 + (i // third) * 330
        yy = y + (i % third) * 18
        tag = {"legacy": "  (old J3, harmless)", "inferred": "  (inferred)"}.get(b["st"], "")
        add(f'<text x="{cx}" y="{yy}" class="tb"><tspan font-weight="700">{b["id"]}</tspan> {pt(b["a"])}–{pt(b["b"])}{tag}</text>')
    y += third * 18 + 8
    if PLAN:
        add(f'<text x="30" y="{y}" class="h2">Planned: move J9 buzzer to (30,1–2)</text>'); y += 20
        for k in PLAN["links"]:
            add(f'<text x="30" y="{y}" class="tb"><tspan font-weight="700">{k["id"]}</tspan> buzzer −: ({k["a"][0]},{k["a"][1]}) → ({k["b"][0]},{k["b"][1]}), the free hole beside the W18 end</text>'); y += 18
        for k in PLAN["bridges"]:
            add(f'<text x="30" y="{y}" class="tb"><tspan font-weight="700">{k["id"]}</tspan> bridge ({k["a"][0]},{k["a"][1]})–({k["b"][0]},{k["b"][1]}): BZ+ to the 5 V strip</text>'); y += 18
        add(f'<text x="30" y="{y}" class="sm">If W18 was never installed, run one wire from the Q2 collector (23,21) straight to (29,1) instead.</text>'); y += 26
    n2 = sum(w["st"] == "s2" for w in WIRES); b2 = sum(b["st"] == "s2" for b in BRIDGES)
    add(f'<text x="30" y="{y}" class="sm">Stage 2: {n2} wire links and {b2} bridges shown faded at their R01 positions; see PB-PPD-R01 for the list.</text>')
    return y + 22

STYLE = """
.h1{font-size:24px;font-weight:700;fill:#1d2733} .h2{font-size:16px;font-weight:700;fill:#2b3642}
.sm{font-size:12.5px;fill:#4a5560} .ax{font-size:10px;fill:#6b737c} .dim{font-size:12px;fill:#56606b}
.tb{font-size:13px;fill:#2b3642} .bus{font-size:10px;font-weight:700;fill:#1d2733}
.pin{font-size:9px;fill:#b9c6d2;stroke:#0f1720;stroke-width:2.5px;paint-order:stroke} .pin.on{fill:#fff;font-weight:700;font-size:10px}
.esp{font-size:17px;font-weight:700;fill:#fff;stroke:#0f1720;stroke-width:3px;paint-order:stroke}
.esp2{font-size:11px;fill:#eef2f5;stroke:#0f1720;stroke-width:2.5px;paint-order:stroke} .esp2d{font-size:11px;fill:#1d2733;font-weight:700}
.pl{font-size:11px;fill:#0f3d8a;font-weight:700;stroke:#ffffff;stroke-width:3px;paint-order:stroke}
.jt{font-size:13px;font-weight:700;fill:#1d2733} .js{font-size:11.5px;fill:#4a5560} .cl{font-size:11px;fill:#fff}
.mir{font-size:15px;font-weight:700;fill:#b3261e} .warn{font-size:11px;font-weight:700;fill:#b3261e}
.bl{font-size:10px;fill:#fff;font-weight:700;stroke:#0f1720;stroke-width:2.5px;paint-order:stroke}
.ul{font-size:11px;font-weight:700;fill:#ffd54a;stroke:#0f1720;stroke-width:3px;paint-order:stroke}
.q{font-size:12px;font-weight:700;fill:#fff} .qt{fill:#b3261e;font-weight:700}
.ghost{opacity:0.35}
"""

def render(view, path):
    L.MIRROR = view == "back"
    L.out.clear()
    live = L.esp_live(USED)
    shown = {h: w for h, w in USED.items() if not (w.startswith("ESP") and h not in live and h not in L.MECH)}
    x0, y0, x1, y1 = board(shown, L.MIRROR)
    if view == "front":
        L.esp(live); front()
        yend = front_list(y1 + 70)
        title = "PB-PPD-R02 front (component side), as recorded"
    else:
        back(shown)
        add(f'<text x="{(x0+x1)/2}" y="{y0-58}" class="mir" text-anchor="middle">MIRRORED: board flipped left to right, solder side up</text>')
        yend = back_list(y1 + 70)
        title = "PB-PPD-R02 back (solder side), as recorded"
    W, H = int(x1 + 330), int(yend + 10)
    head = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" font-family="Helvetica, Arial, sans-serif">
<defs><marker id="a" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10z" fill="#56606b"/></marker></defs>
<style>{STYLE}</style>
<rect width="{W}" height="{H}" fill="#f4f1ea"/>
<text x="30" y="38" class="h1">{title}</text>
<text x="30" y="60" class="sm">Column,row numbers as printed on your board (R01 drawing +6 columns, +1 row). Antenna up, USB down. ESP32-S3 sockets in columns 16 and 26, rows 3–24.</text>
<text x="30" y="78" class="sm">Reconstructed from layout.json and the R01 model for owner audit, 2026-12-21. Not a build drawing. Matches all {N_CHECKS} recorded continuity results.</text>
'''
    Path(path).write_text(head + "\n".join(L.out) + "\n</svg>\n")

if __name__ == "__main__":
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE
    render("front", out / "PB-PPD-R02_front.svg")
    render("back", out / "PB-PPD-R02_back.svg")
    print("wrote", out / "PB-PPD-R02_front.svg", "and", out / "PB-PPD-R02_back.svg")
