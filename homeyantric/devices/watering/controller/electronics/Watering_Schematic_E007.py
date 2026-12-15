#!/usr/bin/env python3
"""E007 - schematic of the E006 controller board, one SVG per block.

Nets match Watering_Protoboard_E006.py (proposal v7). Needs schemdraw
(pip install schemdraw). Usage: python3 Watering_Schematic_E007.py outdir
Then Watering_Schematic_E007_pdf.py builds the Letter PDF from the SVGs.
"""
import os, sys
import schemdraw
import schemdraw.elements as elm

schemdraw.config(fontsize=11, font="Helvetica", lw=1.3)
OUT = sys.argv[1] if len(sys.argv) > 1 else "."
NET = {"GND": "#262a30", "V5": "#c2185b", "3V3": "#c62828"}

def tag(d, at, name, right=True):
    """Short stub from an anchor to a net label."""
    ln = d.add(elm.Line().at(at).length(0.6).right() if right else elm.Line().at(at).length(0.6).left())
    d.add(elm.Tag().at(ln.end).right().label(name, fontsize=10) if right
          else elm.Tag().at(ln.end).left().label(name, fontsize=10))

def below(el, dy):
    b = el.get_bbox(transform=True)
    return ((b.xmin + b.xmax) / 2, b.ymin - dy)

def gnd(d, at):
    d.add(elm.Ground().at(at))

def v5(d, at):
    d.add(elm.Vdd().at(at).label("+5V", fontsize=10))

def above(el, dy):
    b = el.get_bbox(transform=True)
    return ((b.xmin + b.xmax) / 2, b.ymax + dy)

def title(d, el, text):
    d.add(elm.Label().at(above(el, 0.35)).label(text, fontsize=11, halign="center", valign="bottom"))

def pin_net(d, a, net, right=True):
    tag(d, a, net, right)

def connector(fname, ref, title_, pins, note=""):
    # schemdraw stacks pins from the bottom up, so reverse to read pin 1 at the top
    with schemdraw.Drawing(file=os.path.join(OUT, fname), show=False) as d:
        ic = d.add(elm.Ic(pins=[elm.IcPin(name=f"{i+1} {p}", side="right", anchorname=f"p{i+1}")
                                for i, (p, _) in reversed(list(enumerate(pins)))],
                          edgepadW=1.4, pinspacing=0.8, leadlen=0.4))
        title(d, ic, f"{ref}  {title_}")
        for i, (_, net) in enumerate(pins):
            pin_net(d, getattr(ic, f"p{i+1}"), net)
        if note:
            d.add(elm.Label().at(below(ic, 0.5)).label(note, fontsize=9, halign="center"))

def esp32():
    left = [("3V3", "L1", "3V3"), ("IO4", "L4", "IO4"), ("IO5", "L5", "IO5"), ("IO6", "L6", "IO6"),
            ("IO7", "L7", "IO7"), ("IO15", "L8", "IO15"), ("IO16", "L9", "IO16"), ("IO17", "L10", "IO17"),
            ("IO18", "L11", "IO18"), ("IO9", "L15", "IO9"), ("5V", "L21", "+5V"), ("GND", "L22", "GND")]
    right = [("GND", "R1", "GND"), ("IO1", "R4", "IO1"), ("IO47", "R17", "IO47"),
             ("GND", "R21", "GND"), ("GND", "R22", "GND")]
    pins = [elm.IcPin(name=f"{n} ({p})", side="left", anchorname=f"l{i}") for i, (n, p, _) in reversed(list(enumerate(left)))]
    pins += [elm.IcPin(name=f"{n} ({p})", side="right", anchorname=f"r{i}") for i, (n, p, _) in reversed(list(enumerate(right)))]
    with schemdraw.Drawing(file=os.path.join(OUT, "esp32.svg"), show=False) as d:
        ic = d.add(elm.Ic(pins=pins, edgepadW=4.0, pinspacing=0.75, leadlen=0.5))
        title(d, ic, "U1  ESP32-S3 N16R8 DevKitC (on sockets)")
        for i, (_, _, net) in enumerate(left):
            pin_net(d, getattr(ic, f"l{i}"), net, right=False)
        for i, (_, _, net) in enumerate(right):
            pin_net(d, getattr(ic, f"r{i}"), net)
        d.add(elm.Label().at(below(ic, 0.5)).label(
            "Unused socket pins left unsoldered (IO37 soldered for strength only, no net).\n"
            "3V3 comes from the DevKit's own regulator; the 5V pin is fed from the +5V rail.", fontsize=9, halign="center"))

def power():
    with schemdraw.Drawing(file=os.path.join(OUT, "power.svg"), show=False) as d:
        j = d.add(elm.Ic(pins=[elm.IcPin(name="2 −", side="right", anchorname="n"), elm.IcPin(name="1 +", side="right", anchorname="p")],
                         edgepadW=1.2, pinspacing=1.6, leadlen=0.4))
        title(d, j, "J3  5 V in (screw terminal)")
        l1 = d.add(elm.Line().at(j.p).right().length(1.5))
        d.add(elm.Dot())
        top = d.add(elm.Line().right().length(2.0)); d.add(elm.Dot())
        d.add(elm.Tag().at(top.end).right().label("+5V", fontsize=10))
        c = d.add(elm.Capacitor(polar=True).at(l1.end).down().toy(j.n).label("C1 470 µF 10 V", loc="bot", ofst=0.25))
        d.add(elm.Line().at(j.n).right().tox(c.end)); d.add(elm.Dot())
        g = d.add(elm.Line().at(c.end).down().length(0.5)); gnd(d, g.end)
        d.add(elm.Label().at((j.n[0] - 2.4, j.n[1] - 2.2)).label(
            "Board buses: col 22 = +5V, col 15 = GND, col 8 = 3V3 (from U1 3V3).\n"
            "Supply: 5 V 30 W USB-C board on the chassis. All grounds common.", fontsize=9, halign="left"))

def pump():
    with schemdraw.Drawing(file=os.path.join(OUT, "pump.svg"), show=False) as d:
        d.add(elm.Tag().left().label("IO7", fontsize=10))
        r1 = d.add(elm.Resistor().right().label("R1 220 Ω"))
        d.add(elm.Dot())
        node = r1.end
        r2 = d.add(elm.Resistor().at(node).down().label("R2 10 kΩ", loc="bot"))
        gnd(d, r2.end)
        gl = d.add(elm.Line().at(node).right().length(1.5))
        q = d.add(elm.NFet(bulk=False).reverse().anchor("gate").at(gl.end))
        d.add(elm.Label().at((q.drain[0] + 0.4, q.gate[1])).label("Q1 IRLZ34N", fontsize=10, halign="left"))
        gs = d.add(elm.Line().at(q.source).down().length(0.6)); gnd(d, gs.end)
        dr = d.add(elm.Line().at(q.drain).up().length(0.6)); d.add(elm.Dot())
        m = d.add(elm.Motor().up().label("J4 pump\n(screw terminal)", loc="top", ofst=0.35))
        d.add(elm.Dot())
        tp = d.add(elm.Line().up().length(0.6))
        d.add(elm.Tag().at(tp.end).up().label("+5V", fontsize=10))
        d.add(elm.Line().at(dr.end).right().length(2.2))
        dd = d.add(elm.Diode().up().toy(m.end).label("D1\n1N5822", loc="bot", ofst=0.25))
        d.add(elm.Line().at(dd.end).tox(m.end))
        d.add(elm.Label().at((r1.start[0] - 1.0, r2.end[1] - 1.4)).label(
            "Low-side switch; R2 holds the gate low at boot.\nPump never runs while the servo moves (firmware).", fontsize=9, halign="left"))

def buzzer():
    with schemdraw.Drawing(file=os.path.join(OUT, "buzzer.svg"), show=False) as d:
        d.add(elm.Tag().left().label("IO18", fontsize=10))
        r5 = d.add(elm.Resistor().right().label("R5 1 kΩ"))
        q = d.add(elm.BjtNpn(circle=True).right().anchor("base").at(r5.end).label("Q2\nS8050", ofst=(0.3, 0)))
        ge = d.add(elm.Line().at(q.emitter).down().length(0.6)); gnd(d, ge.end)
        c = d.add(elm.Line().at(q.collector).up().length(0.6))
        b = d.add(elm.RBox().up().label("J9\npassive buzzer\n(on chassis)", loc="bot", ofst=0.3))
        tp = d.add(elm.Line().up().length(0.5))
        d.add(elm.Tag().at(tp.end).up().label("+5V", fontsize=10))
        d.add(elm.Label().at((r5.start[0] - 0.4, r5.start[1] - 2.2)).label(
            "PWM tones (LEDC) on IO18: pitch per event.\nAdd a 1N4148 across a magnetic buzzer.", fontsize=9, halign="left"))

def flow():
    with schemdraw.Drawing(file=os.path.join(OUT, "flow.svg"), show=False) as d:
        d.add(elm.Tag().left().label("FLOW", fontsize=10))
        r3 = d.add(elm.Resistor().right().label("R3 10 kΩ"))
        d.add(elm.Dot())
        r4 = d.add(elm.Resistor().at(r3.end).down().label("R4 20 kΩ", loc="bot"))
        gnd(d, r4.end)
        ln = d.add(elm.Line().at(r3.end).right().length(1.2))
        d.add(elm.Tag().at(ln.end).right().label("IO9", fontsize=10))
        d.add(elm.Label().at((r3.start[0] - 0.5, r3.start[1] - 3.2)).label(
            "FLOW = J7 SIG (5 V pulses). Divider gives 3.3 V at IO9.", fontsize=9, halign="left"))

def main():
    os.makedirs(OUT, exist_ok=True)
    esp32(); power(); pump(); buzzer(); flow()
    connector("j1.svg", "J1", "HX711 (scale)\nJST-XH 4", [("GND", "GND"), ("VCC", "3V3"), ("DT", "IO5"), ("SCK", "IO6")])
    connector("j2.svg", "J2", "Servo\n3-pin header", [("GND", "GND"), ("+5V", "+5V"), ("SIG", "IO4")])
    connector("j6.svg", "J6", "AS5600\nJST-XH 4", [("GND", "GND"), ("VCC", "3V3"), ("SDA", "IO1"), ("SCL", "IO47")], "I2C 0x36")
    connector("j7.svg", "J7", "Flow YF-S401\nJST-XH 3", [("GND", "GND"), ("+5V", "+5V"), ("SIG", "FLOW")])
    connector("j8.svg", "J8", "Display panel\nJST-XH 7", [("GND", "GND"), ("3V3", "3V3"), ("SDA", "IO1"), ("SCL", "IO47"),
              ("BTN1", "IO15"), ("BTN2", "IO16"), ("BTN3", "IO17")], "OLED 0x3C; buttons to GND,\ninternal pull-ups")

if __name__ == "__main__":
    main()
