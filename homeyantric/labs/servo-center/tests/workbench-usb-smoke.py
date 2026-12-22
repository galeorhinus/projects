"""Drive the workbench's USB mode against a fake VC1 port (no device opened).

The fake port speaks the VC1 HOLD / OFF / PING / RATE protocol and moves a
separate instance of the workbench's own servo/valve/encoder model, so the
real core.js closed loop runs through usb.js exactly as it would on hardware:
commission (two endpoints, automatic verification of five outlets, visual
check, save), run the VC2 pump channel (refused while the servo is held, a
five-outlet dose cycle, a move while pumping, pump lease), then check that the firmware lease stops a held pulse when the
browser stops pinging, and that disconnect sends OFF and RATE 0.
"""
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ui = Path(__file__).resolve().parents[1] / "ui"
chrome = os.environ.get("CHROME") or shutil.which("chromium") or "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

PROBE = r"""<script>
(() => {
  const log = [];
  const fail = m => { document.body.dataset.check = 'failed: ' + m; throw Error(m); };
  const wait = async (fn, ms, what) => { const t = performance.now(); while (!fn()) { if (performance.now() - t > ms) fail('timeout: ' + (typeof what === 'function' ? what() : what)); await new Promise(r => setTimeout(r, 20)); } };
  const enc = new TextEncoder(), dec = new TextDecoder();

  // ---- fake VC1 firmware over a fake Web Serial port ----
  const model = new HYSim.HardwareSim(); model.setVariant('nominal'); model.clock.speed = 1;
  let nvs = null;   // fake controller memory: survives reconnects
  let out, holding = false, pulse = 0, seen = 0, rate = 0, timer = null, leaseFired = false;
  // VC2 pump channel: mode 0 off, 1 steady, 2 tone
  const pump = { mode: 0, hz: 0, ms: 0, t0: 0, stop: 'NONE', runs: 0 };
  const pumpOff = why => { if (!pump.mode) return; emit(`VC1 EVENT PUMP_OFF ${why} ${now() - pump.t0}`); pump.mode = 0; pump.hz = 0; pump.stop = why; model._pumpOff(why); };
  const sent = [], filtersSeen = [];
  const emit = l => out && out.enqueue(enc.encode(l + '\n'));
  const now = () => Math.round(performance.now());
  function command(c) {
    sent.push(c); seen = now();
    const [, op, arg] = c.split(' ');
    if (op === 'PING') return 'PONG';
    if (op === 'CAL') {
      const sub = arg, rest = c.split(' ').slice(3);
      if (sub === 'GET') { emit('VC1 CAL ' + (nvs ? nvs.join(' ') + ' 0badc0de' : 'NONE')); return 'CAL'; }
      if (holding) return 'BUSY';
      if (sub === 'CLEAR') { nvs = null; return 'CAL_CLEARED'; }
      if (sub === 'SAVE') {
        const v = rest.map(Number);
        if (v.length !== 17 || !v.every(Number.isSafeInteger) || ((v[3] + v[8]) % 4096 + 4096) % 4096 !== v[6]) return 'INVALID_CAL';
        nvs = v; emit('VC1 CAL ' + v.join(' ') + ' 0badc0de'); return 'CAL_SAVED';
      }
    }
    if (op === 'RATE') { rate = +arg; return 'RATE'; }
    if (op === 'PUMP') {
      const f = c.split(' ').slice(2);
      if (f[0] === 'GET') return `PUMP ${pump.mode} ${pump.hz} ${pump.mode ? Math.max(0, pump.ms - (now() - pump.t0)) : 0} ${pump.stop} ${pump.runs}`;
      if (f[0] === 'OFF') { pumpOff('CMD'); return 'PUMP_OFF'; }
      const mode = f[0] === 'RUN' && f.length === 2 ? 1 : f[0] === 'TONE' && f.length === 3 ? 2 : 0;
      if (!mode) return 'UNKNOWN';
      const ms = +f[f.length - 1], hz = mode === 2 ? +f[1] : 0;
      if (!(ms >= 50 && ms <= 30000)) return 'INVALID_DURATION';
      if (mode === 2 && !(hz >= 100 && hz <= 5000)) return 'INVALID_TONE';
      if (holding) return 'SERVO_ACTIVE';
      if (pump.mode) return 'PUMP_ACTIVE';
      Object.assign(pump, { mode, hz, ms, t0: now() }); pump.runs++;
      model.pumpStart(mode === 2 ? 'tone' : 'steady', hz || 2000, ms);
      emit(`VC1 EVENT PUMP_ON ${mode} ${hz} ${ms}`); return 'PUMP_ON';
    }
    if (op === 'HOLD' && pump.mode) { pumpOff('MOTION'); return 'PUMP_ACTIVE'; }
    if (op === 'OFF') { pumpOff('CMD'); if (holding) emit('VC1 EVENT HOLD_END'); holding = false; pulse = 0; model.disablePwm(); return 'OFF'; }
    if (op === 'HOLD') { const us = +arg; if (us < 500 || us > 2500) return 'INVALID_WIDTH'; holding = true; pulse = us; model.setPwm(us); return 'HOLD'; }
    return 'UNKNOWN';
  }
  function loop() {
    if (pump.mode && now() - pump.t0 >= pump.ms) pumpOff('DONE');
    if (pump.mode && now() - seen > 1000) pumpOff('LEASE');
    if (holding && now() - seen > 1000) { holding = false; pulse = 0; model.disablePwm(); emit('VC1 EVENT HOLD_END'); emit('VC1 EVENT LEASE_EXPIRED'); leaseFired = true; }
    if (rate && now() - seen > 2000) rate = 0;
    if (rate) emit(`VC1 E ${now()} 1 ${model.lastRawInt} ${Math.round(model.unwrapped * 4096 / 360)} 103 60 ${holding ? 1 : 0} ${pulse}`);
    emit(`VC1 STATE 1 ${holding ? 1 : 0} 0 ${pulse} ${model.lastRawInt} 0 103 60 0 0 0 0 0 0`);
  }
  const port = {
    open: async () => {   // fresh streams per open, like a real port
      port.readable = new ReadableStream({ start(c) { out = c; } });
      port.writable = new WritableStream({ write(chunk) {
        dec.decode(chunk).split('\n').filter(Boolean).forEach(c => setTimeout(() => emit('VC1 ACK ' + command(c)), 2));
      } });
      model.connect(); timer = setInterval(loop, 20);
    },
    close: async () => { clearInterval(timer); model.disconnect(); out = null; }
  };
  Object.defineProperty(navigator, 'serial', { configurable: true, value: { requestPort: async o => { filtersSeen.push(o); return port; } } });

  addEventListener('load', async () => {
    try {
      const B = window.__bench, by = id => document.getElementById(id);
      // Switch to USB mode with a simulator calibration present: it must not leak into USB mode.
      localStorage.setItem('hy.bench.v1.assemblyCalibration', JSON.stringify({ marker: 'sim-cal' }));
      by('hwMode').value = 'usb'; by('hwMode').onchange({ target: by('hwMode') });
      if (B.S.cal) fail('simulator calibration leaked into USB mode');
      if (document.body.dataset.hw !== 'usb') fail('mode flag');
      by('linkBtn').click();
      await wait(() => /^Connected · VC[123]$/.test(by('linkPill').textContent), 5000, () => 'USB connect [' + by('linkErr').textContent + '] sent=' + sent.slice(0, 4) + ' open=' + B.USBHW.open + ' last=' + JSON.stringify(B.USBHW.last));
      if (filtersSeen[0].filters[0].usbVendorId !== 0x303a) fail('port filter');
      if (sent[0] !== 'VC1 OFF' || sent[1] !== 'VC1 VERSION' || sent[2] !== 'VC1 RATE 20' || sent[3] !== 'VC1 PUMP GET') fail('connect sequence ' + sent.slice(0, 4));
      if (!B.USBHW.pump.supported) fail('pump channel not detected');
      await wait(() => by('hPump').textContent === 'Off', 2000, () => 'header pump ' + by('hPump').textContent);
      if (sent.some(c => c.startsWith('VC1 PUMP RUN') || c.startsWith('VC1 PUMP TONE'))) fail('connecting ran the pump');
      if (!by('hwMode').disabled) fail('mode switch must lock while connected');
      if (sent.some(c => c.startsWith('VC1 HOLD'))) fail('connecting moved the servo');
      await wait(() => sent.includes('VC1 CAL GET'), 2000, 'calibration read on connect');

      // Commissioning: skip horn step, save outlet 1 and 5 where the servo lands.
      location.hash = 'commission';
      by('c1Skip').click();
      await wait(() => !B.S.busy && B.USBHW.pwmEnabled, 8000, 'move to outlet 1');
      by('c2Save').click();
      await wait(() => !B.S.busy && B.CS.cur === 5 && B.USBHW.pwm >= 2300, 8000, 'move to outlet 5');
      by('c2Save').click();
      if (!B.CS.draft || B.CS.draft.simulated !== false) fail('draft provenance');
      const span = B.CS.draft.spanDeg;
      if (Math.abs(span - 240) > 12) fail('span ' + span);
      by('c2Next').click();
      by('c3Run').click();
      await wait(() => !by('c3Spot').hidden || (B.CS.verify.length === 5 && !B.S.busy && B.CS.verify.some(v => v.result !== 'ok')), 90000, 'verification');
      const v = B.CS.verify.map(x => `${x.outlet}:${x.result}/${x.attempts}/${x.finalErrDeg.toFixed(2)}`);
      log.push('verify ' + v.join(' '));
      if (!B.CS.verify.every(x => x.result === 'ok')) fail('verification ' + v.join(' '));
      if (B.S.activeId !== 'HY-RSV5-C@1.4.0') fail('active profile ' + B.S.activeId);
      if (!B.CS.verify.every(x => Math.abs(x.finalErrDeg) <= 2.0)) fail('tolerance');
      const holds = sent.filter(c => c.startsWith('VC1 HOLD')).length;
      log.push('holds ' + holds);
      by('c3Yes').click();
      by('c3Next').click();
      by('c4Save').click();
      await wait(() => B.CS.saved, 4000, () => 'controller save: ' + by('c4Msg').textContent);
      if (!nvs || nvs[1] !== 1 || nvs[2] !== B.S.cal.endpoints.outlet1.pwmUs) fail('controller memory record ' + nvs);
      if (!nvs.slice(11, 16).every(us => us >= 500)) fail('verified PWM not stored');
      if (sent.lastIndexOf('VC1 OFF') > sent.findIndex(c => c.startsWith('VC1 CAL SAVE'))) fail('PWM must be off before the flash write');
      log.push('nvs ' + nvs.join(' '));
      const saved = JSON.parse(localStorage.getItem('hy.bench.hw1.assemblyCalibration'));
      if (!saved || saved.simulated !== false || saved.status !== 'commissioned') fail('hardware calibration not saved separately');
      if (JSON.parse(localStorage.getItem('hy.bench.v1.assemblyCalibration')).marker !== 'sim-cal') fail('simulator calibration overwritten');

      // ---- VC2 pump channel ----
      location.hash = 'diagnostics';
      B.USBHW.setPwm(1500); await wait(() => B.USBHW.last && B.USBHW.last.holding, 2000, 'hold before pump');
      by('pMode').value = 'steady'; by('pMs').value = '400'; by('pRun').click();
      await wait(() => /servo pulse is on/.test(by('pMsg').textContent), 2000, () => 'pump must be refused while held: ' + by('pMsg').textContent);
      if (pump.runs) fail('pump ran with the servo held');
      // Dose cycle: seat each outlet, servo off, pump, re-check.
      by('dsMs').value = '500'; by('dsRelease').value = '200';
      const before = sent.length;
      by('dsCycle').click();
      await wait(() => B.S.doses.length >= 5 && !B.S.busy, 120000, () => 'dose cycle: ' + by('dsMsg').textContent);
      const doses = B.S.doses.slice(-5);
      log.push('doses ' + doses.map(d => `${d.outlet}:${d.result}/${d.driftDeg}/${d.pumpedMs}`).join(' '));
      if (!doses.every(d => d.result === 'ok' && d.stop === 'DONE')) fail('dose cycle ' + JSON.stringify(doses.map(d => d.result + '/' + d.stop)));
      if (doses.map(d => d.outlet).join('') !== '12345') fail('dose order');
      const seq = sent.slice(before).filter(c => /^VC1 (HOLD|OFF|PUMP RUN)/.test(c));
      const runs = seq.filter(c => c.startsWith('VC1 PUMP RUN'));
      if (runs.length !== 5 || !runs.every(c => c === 'VC1 PUMP RUN 500')) fail('pump runs ' + runs);
      seq.forEach((c, i) => { if (c.startsWith('VC1 PUMP RUN') && seq[i - 1] !== 'VC1 OFF') fail('pump started without servo OFF first'); });
      // A move while pumping stops the pump and is refused.
      by('pMs').value = '3000'; by('pRun').click();
      await wait(() => B.USBHW.pump.mode === 'steady', 2000, 'pump on');
      if (!/^On · /.test(by('hPump').textContent)) fail('header pump ' + by('hPump').textContent);
      B.USBHW.setPwm(1500);
      await wait(() => B.USBHW.pump.mode === 'off' && B.USBHW.pump.lastStop === 'MOTION', 2000, 'move while pumping');
      await wait(() => B.USBHW.fault && B.USBHW.fault.code === 'HOLD_REJECTED', 2000, 'move refusal reported');
      // Pump lease: stop pinging during a run.
      by('pMs').value = '5000'; by('pRun').click();
      await wait(() => B.USBHW.pump.mode === 'steady', 2000, 'pump on for lease');
      clearInterval(B.USBHW._ping);
      await wait(() => B.USBHW.pump.mode === 'off' && B.USBHW.pump.lastStop === 'LEASE', 3000, 'pump lease');
      B.USBHW._ping = setInterval(() => B.USBHW.send('PING'), 250);
      await B.USBHW.send('PING');
      // Disable PWM is an all-stop.
      by('pMs').value = '3000'; by('pRun').click();
      await wait(() => B.USBHW.pump.mode === 'steady', 2000, 'pump on for all-stop');
      by('disableBtn').click();
      await wait(() => B.USBHW.pump.mode === 'off' && B.USBHW.pump.lastStop === 'CMD', 2000, 'Disable PWM stops the pump');
      log.push('pump runs ' + pump.runs);

      // Lease: stop pinging while the servo is held; the firmware must end the pulse.
      // Saving turned the PWM off; hold a position again so the lease can be exercised.
      B.USBHW.setPwm(1500); await wait(() => B.USBHW.last && B.USBHW.last.holding, 2000, 'hold for lease test');
      if (!B.USBHW.pwmEnabled) fail('expected a held pulse');
      clearInterval(B.USBHW._ping);
      await wait(() => leaseFired && !B.USBHW.pwmEnabled, 3000, 'lease expiry');
      if (!B.USBHW.fault || !/LEASE_EXPIRED|HOLD_END/.test(B.USBHW.fault.code)) fail('lease fault not reported');
      B.USBHW._ping = setInterval(() => B.USBHW.send('PING'), 250);

      // Disconnect sends OFF and RATE 0, then the mode can change again.
      const n = sent.length;
      by('linkBtn').click();
      await wait(() => !B.USBHW.open, 3000, 'disconnect');
      if (!sent.slice(n).includes('VC1 OFF') || !sent.slice(n).includes('VC1 RATE 0')) fail('disconnect sequence');
      if (by('hwMode').disabled) fail('mode switch should unlock');

      // The controller is the source of truth: a fresh browser loads its calibration.
      const want = JSON.stringify(B.S.cal.derivedTargets.map(t => [t.targetRawCount, t.pwmEstimateUs]));
      localStorage.removeItem('hy.bench.hw1.assemblyCalibration'); B.S.cal = null;
      by('linkBtn').click();
      await wait(() => B.S.cal, 5000, 'calibration loaded from controller');
      if (B.S.cal.source !== 'controller' || B.S.cal.status !== 'commissioned') fail('restored calibration');
      if (JSON.stringify(B.S.cal.derivedTargets.map(t => [t.targetRawCount, t.pwmEstimateUs])) !== want) fail('restored targets differ');
      if (!B.S.cal.verification.outlets.every(o => o.result === 'ok')) fail('restored verified PWM');
      by('linkBtn').click();
      await wait(() => !B.USBHW.open, 3000, 'second disconnect');
      document.body.dataset.log = log.join(' | ');
      document.body.dataset.check = 'passed';
    } catch (e) { if (!document.body.dataset.check) document.body.dataset.check = 'failed: ' + e.message; }
  });
})();
</script></body>"""

with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    shutil.copytree(ui, root / "ui")
    page = root / "ui/workbench/index.html"
    page.write_text(page.read_text().replace("</body>", PROBE))
    result = subprocess.run([chrome, "--headless", "--disable-gpu", "--disable-background-networking",
                             "--host-resolver-rules=MAP fonts.googleapis.com ~NOTFOUND",
                             "--user-data-dir=" + str(root / "chrome"), "--virtual-time-budget=180000",
                             "--dump-dom", page.as_uri() + "#commission"], capture_output=True, text=True, timeout=240)
    out = result.stdout
    import re
    check = re.search(r'data-check="([^"]*)"', out)
    logline = re.search(r'data-log="([^"]*)"', out)
    if not check or check.group(1) != "passed":
        print("FAIL", check.group(1) if check else "no result (page did not finish)", file=sys.stderr)
        sys.exit(1)
    print("PASS USB mode: connect, commission (endpoints, 5 outlets closed-loop, visual, save), pump interlock, dose cycle, pump lease, lease expiry, disconnect")
    if logline:
        print("  ", logline.group(1).replace("&amp;", "&"))
