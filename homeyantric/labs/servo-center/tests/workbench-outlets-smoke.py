"""Commission a three-outlet valve through the workbench's USB mode (no device opened).

A fake controller speaks the VC1 protocol and stores calibration records the
way the version 2 firmware does (2 status outlets ... verified1..N saved; a
version 1 five-outlet record is accepted and upgraded). The run:
  1. picks "3 outlets" on the commissioning page,
  2. teaches outlet 1 and outlet 3, checks the derived middle target,
  3. verifies three outlets closed-loop, spot-checks outlet 2, saves,
  4. checks the stored record (outlet count 3, three verified PWMs),
  5. reconnects with an empty browser set to the five-outlet profile and
     checks the workbench follows the controller back to three outlets,
  6. checks that firmware which stores only five-outlet records gets a
     clear refusal instead of a wrong record.
"""
import os
import re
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

  const model = new HYSim.HardwareSim(); model.setVariant('nominal'); model.clock.speed = 1;
  const fw = { v1only: false };
  let nvs = null, out, holding = false, pulse = 0, seen = 0, rate = 0, timer = null;
  const sent = [];
  const emit = l => out && out.enqueue(enc.encode(l + '\n'));
  const now = () => Math.round(performance.now());
  // Mirrors vc_cal_parse / vc_cal_valid closely enough for the workbench's records.
  function parseCal(v) {
    if (!v.every(Number.isSafeInteger)) return null;
    if (v[0] === 1) return v.length === 17 ? [2, v[1], 5, ...v.slice(2)] : null;
    if (fw.v1only || v[0] !== 2 || v[2] < 2 || v[2] > 8 || v.length !== 13 + v[2]) return null;
    return v;
  }
  function command(c) {
    sent.push(c); seen = now();
    const [, op, arg] = c.split(' ');
    if (op === 'PING') return 'PONG';
    if (op === 'CAL') {
      const rest = c.split(' ').slice(3);
      if (arg === 'GET') { emit('VC1 CAL ' + (nvs ? nvs.join(' ') + ' 0badc0de' : 'NONE')); return 'CAL'; }
      if (holding) return 'BUSY';
      if (arg === 'SAVE') {
        const v = parseCal(rest.map(Number));
        if (!v || ((v[4] + v[9]) % 4096 + 4096) % 4096 !== v[7]) return 'INVALID_CAL';
        nvs = v; emit('VC1 CAL ' + v.join(' ') + ' 0badc0de'); return 'CAL_SAVED';
      }
    }
    if (op === 'RATE') { rate = +arg; return 'RATE'; }
    if (op === 'PUMP') return c.endsWith('GET') ? 'PUMP 0 0 0 NONE 0' : 'UNKNOWN';
    if (op === 'OFF') { if (holding) emit('VC1 EVENT HOLD_END'); holding = false; pulse = 0; model.disablePwm(); return 'OFF'; }
    if (op === 'HOLD') { const us = +arg; if (us < 500 || us > 2500) return 'INVALID_WIDTH'; holding = true; pulse = us; model.setPwm(us); return 'HOLD'; }
    return 'UNKNOWN';
  }
  function loop() {
    if (holding && now() - seen > 1000) { holding = false; pulse = 0; model.disablePwm(); emit('VC1 EVENT HOLD_END'); emit('VC1 EVENT LEASE_EXPIRED'); }
    if (rate && now() - seen > 2000) rate = 0;
    if (rate) emit(`VC1 E ${now()} 1 ${model.lastRawInt} ${Math.round(model.unwrapped * 4096 / 360)} 103 60 ${holding ? 1 : 0} ${pulse}`);
    emit(`VC1 STATE 1 ${holding ? 1 : 0} 0 ${pulse} ${model.lastRawInt} 0 103 60 0 0 0 0 0 0`);
  }
  const port = {
    open: async () => {
      port.readable = new ReadableStream({ start(c) { out = c; } });
      port.writable = new WritableStream({ write(chunk) {
        dec.decode(chunk).split('\n').filter(Boolean).forEach(c => setTimeout(() => emit('VC1 ACK ' + command(c)), 2));
      } });
      model.connect(); timer = setInterval(loop, 20);
    },
    close: async () => { clearInterval(timer); model.disconnect(); out = null; }
  };
  Object.defineProperty(navigator, 'serial', { configurable: true, value: { requestPort: async () => port } });

  addEventListener('load', async () => {
    try {
      const B = window.__bench, by = id => document.getElementById(id);
      const C = HYCore;
      by('hwMode').value = 'usb'; by('hwMode').onchange({ target: by('hwMode') });
      by('linkBtn').click();
      await wait(() => B.USBHW.open && sent.includes('VC1 CAL GET'), 5000, 'connect');

      // 1. The valve choice: every count from 2 to 7; 3 and 5 have approved profiles.
      location.hash = 'commission';
      await wait(() => by('c1Outlets').children.length, 2000, 'valve choice');
      const offered = [...by('c1Outlets').children].map(b => b.textContent).join(',');
      if (offered !== '2*,3,4*,5,6*,7*') fail('offered outlet counts ' + offered);
      // A count with no profile gets one generated: even spacing over 240°, experimental.
      by('c1Outlets').querySelector('[data-n="7"]').click();
      const p7 = B.S.profiles.find(p => p.id === B.S.activeId);
      if (!p7 || p7.id !== 'HY-RSV7-C@1.4.0-exp' || p7.status !== 'experimental') fail('7-outlet profile ' + B.S.activeId);
      if (p7.mechanics.nominalOutletAnglesDeg.join(',') !== '0,40,80,120,160,200,240') fail('7-outlet angles ' + p7.mechanics.nominalOutletAnglesDeg);
      if (p7.commissioning.spotCheckOutlet !== 4 || p7.approach.perOutletDirection.length !== 7) fail('7-outlet parameters');
      if (by('c2TabL').textContent.indexOf('Outlet 7') !== 0) fail('7-outlet endpoint tab ' + by('c2TabL').textContent);
      if (document.querySelectorAll('#selector .s-port').length !== 7) fail('7-outlet selector ports');
      if (!/experimental/i.test(by('c1Msg').textContent)) fail('7-outlet warning ' + by('c1Msg').textContent);
      by('c1Outlets').querySelector('[data-n="7"]').click();   // same count again: no second profile
      if (B.S.profiles.filter(p => p.mechanics.outletCount === 7).length !== 1) fail('duplicate 7-outlet profile');
      log.push('7 outlets ' + p7.mechanics.nominalOutletAnglesDeg.join('/'));
      by('c1Outlets').querySelector('[data-n="3"]').click();
      if (B.S.activeId !== 'HY-RSV3-C@1.4.0') fail('active profile ' + B.S.activeId);
      if (by('c2TabL').textContent.indexOf('Outlet 3') !== 0) fail('second endpoint tab ' + by('c2TabL').textContent);
      if (!/between outlets 2 and 3/.test(by('c1Point').textContent)) fail('horn hint ' + by('c1Point').textContent);
      if (document.querySelectorAll('#selector .s-port').length !== 3) fail('selector ports');

      // 2. Teach outlet 1 and outlet 3.
      by('c1Skip').click();
      await wait(() => !B.S.busy && B.USBHW.pwmEnabled, 8000, 'move to outlet 1');
      by('c2Save').click();
      await wait(() => !B.S.busy && B.CS.cur === 3 && B.USBHW.pwm >= 2300, 8000, () => 'move to outlet 3, cur ' + B.CS.cur);
      by('c2Save').click();
      const d = B.CS.draft;
      if (!d || d.derivedTargets.length !== 3 || d.outletCount !== 3 || d.endpoints.last.outlet !== 3) fail('draft shape');
      if (Math.abs(d.derivedTargets[1].targetCalDeg - d.spanDeg / 2) > 0.01) fail('middle target ' + d.derivedTargets[1].targetCalDeg);
      if (d.derivedTargets.map(t => t.logicalDeg).join(',') !== '0,120,240') fail('logical angles');
      log.push('targets ' + d.derivedTargets.map(t => `${t.outlet}:${t.targetCalDeg}°/${t.pwmEstimateUs}`).join(' '));

      // 3. Verify three outlets, spot-check outlet 2, save.
      by('c2Next').click();
      by('c3Run').click();
      await wait(() => !by('c3Spot').hidden || (B.CS.verify.length === 3 && !B.S.busy && B.CS.verify.some(v => v.result !== 'ok')), 60000, 'verification');
      if (B.CS.verify.length !== 3 || !B.CS.verify.every(x => x.result === 'ok')) fail('verification ' + B.CS.verify.map(x => x.result));
      if (!/All 3 outlets verified/.test(by('c3Msg').textContent)) fail('verify message ' + by('c3Msg').textContent);
      if (!/outlet 2/.test(by('c3SpotTxt').textContent)) fail('spot check outlet ' + by('c3SpotTxt').textContent);
      log.push('verify ' + B.CS.verify.map(x => `${x.outlet}:${x.attempts}/${x.finalErrDeg.toFixed(2)}`).join(' '));
      by('c3Yes').click(); by('c3Next').click();
      if (!/Outlet 3 endpoint/.test(by('c4Body').textContent)) fail('summary endpoint label');
      by('c4Save').click();
      await wait(() => B.CS.saved, 4000, () => 'save: ' + by('c4Msg').textContent);

      // 4. The stored record.
      if (!nvs || nvs[0] !== 2 || nvs[1] !== 1 || nvs[2] !== 3 || nvs.length !== 16) fail('record ' + nvs);
      if (!nvs.slice(12, 15).every(us => us >= 500)) fail('verified PWMs ' + nvs.slice(12, 15));
      log.push('nvs ' + nvs.join(' '));
      if (by('mOutlets').children.length !== 3) { location.hash = 'lab'; }
      await wait(() => by('dOutlet').options.length === 3 && by('dsOutlet').options.length === 3, 2000, 'outlet pickers follow the valve');
      if (by('dsCycle').textContent !== 'Dry-run cycle, outlets 1 to 3') fail('dose cycle label ' + by('dsCycle').textContent);

      // 5. A fresh browser on the five-outlet profile follows the controller back to three outlets.
      const want = JSON.stringify(B.S.cal.derivedTargets.map(t => [t.targetRawCount, t.pwmEstimateUs]));
      by('linkBtn').click(); await wait(() => !B.USBHW.open, 3000, 'disconnect');
      localStorage.removeItem('hy.bench.hw1.assemblyCalibration'); B.S.cal = null; B.S.activeId = 'HY-RSV5-C@1.4.0';
      by('linkBtn').click();
      await wait(() => B.S.cal, 5000, 'calibration loaded from controller');
      if (B.S.cal.derivedTargets.length !== 3 || B.S.activeId !== 'HY-RSV3-C@1.4.0') fail('restored outlet count / profile ' + B.S.activeId);
      if (JSON.stringify(B.S.cal.derivedTargets.map(t => [t.targetRawCount, t.pwmEstimateUs])) !== want) fail('restored targets differ');
      if (B.S.learned.outlets.length !== 3) fail('learned table size ' + B.S.learned.outlets.length);

      // 5b. Coming back to a commissioned controller: verify it without teaching again.
      B.CS.fresh = false; by('c4Restart').click(); B.CS.fresh = false;
      location.hash = 'commission';
      await wait(() => !by('cSaved').hidden, 2000, 'saved-calibration panel');
      if (!/commissioned: 3 outlets/.test(by('cSavedTitle').textContent)) fail('saved panel ' + by('cSavedTitle').textContent);
      by('cSavedVerify').click();
      if (B.CS.step !== 3 || !B.CS.draft || B.CS.draft.derivedTargets.length !== 3) fail('verify-it did not open step 3');
      if (!by('cSaved').hidden) fail('saved panel still shown after Verify it');
      const before = nvs.join(' ');
      by('c3Run').click();
      await wait(() => !by('c3Spot').hidden, 60000, () => 're-verification: ' + by('c3Msg').textContent);
      by('c3Yes').click(); by('c3Next').click(); by('c4Save').click();
      await wait(() => B.CS.saved, 4000, () => 're-save: ' + by('c4Msg').textContent);
      if (nvs[2] !== 3 || nvs[1] !== 1 || nvs.join(' ') === before) fail('re-verified record ' + nvs);
      if (nvs.slice(3, 12).join(' ') !== before.split(' ').slice(3, 12).join(' ')) fail('endpoints changed by re-verification');
      log.push('re-verified from saved: ' + nvs.slice(12, 15).join('/'));
      // "Commission again" hides the panel and starts at step 1.
      by('c4Restart').click();
      if (!by('cSaved').hidden || B.CS.step !== 1) fail('commission again');

      // 6. Firmware that stores only five-outlet records refuses with a reason.
      fw.v1only = true;
      location.hash = 'diagnostics';
      await wait(() => !B.S.busy, 2000, 'idle');
      by('gCalWrite').click();
      await wait(() => /only five-outlet/.test(by('gCalMsg').textContent), 4000, () => 'v1 refusal: ' + by('gCalMsg').textContent);
      if (nvs[2] !== 3) fail('record changed by a refused write');
      // ...while a five-outlet calibration still saves on it (version 1 form).
      const five = C.buildCalibration({ pwm: 650, raw: 3588, rawDeg: 3588 * 360 / 4096, unwrapped: 3588 * 360 / 4096, approach: 'higher' },
        { pwm: 2400, raw: 2243, rawDeg: 2243 * 360 / 4096, unwrapped: (3588 + 2751) * 360 / 4096, approach: 'lower' }, C.CURRENT_PROFILE, 'X');
      five.status = 'commissioned'; five.savedAt = new Date().toISOString();
      B.S.cal = five; B.S.activeId = 'HY-RSV5-C@1.4.0';
      by('gCalWrite').click();
      await wait(() => nvs[2] === 5, 4000, () => 'five-outlet save on v1 firmware: ' + by('gCalMsg').textContent);
      log.push('v1 fallback ' + nvs.slice(0, 3).join(' '));
      by('linkBtn').click(); await wait(() => !B.USBHW.open, 3000, 'final disconnect');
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
                             "--user-data-dir=" + str(root / "chrome"), "--virtual-time-budget=120000",
                             "--dump-dom", page.as_uri() + "#commission"], capture_output=True, text=True, timeout=240)
    check = re.search(r'data-check="([^"]*)"', result.stdout)
    logline = re.search(r'data-log="([^"]*)"', result.stdout)
    if not check or check.group(1) != "passed":
        print("FAIL", check.group(1) if check else "no result (page did not finish)", file=sys.stderr)
        sys.exit(1)
    print("PASS outlet counts 2-7 offered (7 generates an experimental profile); three-outlet commissioning: choose 3, teach 1 and 3, verify 3, save v2 record, reload from controller, v1-firmware refusal and five-outlet fallback")
    if logline:
        print("  ", logline.group(1).replace("&amp;", "&"))
