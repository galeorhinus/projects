"""Exercise the VC2 pump channel in the workbench simulator (no device opened).

Commissions the simulated valve, then checks that the pump is refused while
the servo pulse is on, that a move while pumping stops the pump, and that a
five-outlet dose cycle in tone mode seats each outlet, turns the servo off
before pumping, plays one pitch per outlet and records drift.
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
  addEventListener('load', async () => {
    try {
      const B = window.__bench, by = id => document.getElementById(id), H = B.SIMHW;
      by('simSpeed').value = '40'; by('simSpeed').onchange({ target: by('simSpeed') });
      by('linkBtn').click();
      await wait(() => H.connected, 2000, 'sim connect');
      // Commission: skip horn step, save both endpoints where the servo lands, verify, save.
      location.hash = 'commission';
      by('c1Skip').click();
      await wait(() => !B.S.busy && H.pwmEnabled, 8000, 'move to outlet 1');
      by('c2Save').click();
      await wait(() => !B.S.busy && B.CS.cur === 5 && H.pwm >= 2300, 8000, 'move to outlet 5');
      by('c2Save').click(); by('c2Next').click(); by('c3Run').click();
      await wait(() => !by('c3Spot').hidden || (B.CS.verify.length === 5 && !B.S.busy), 60000, 'verification');
      by('c3Yes').click(); by('c3Next').click(); by('c4Save').click();
      await wait(() => B.CS.saved && B.S.cal, 4000, 'save');

      location.hash = 'diagnostics';
      // Refused while the servo pulse is on.
      H.setPwm(1500);
      by('pMode').value = 'steady'; by('pMs').value = '500'; by('pRun').click();
      await wait(() => /servo pulse is on/.test(by('pMsg').textContent), 2000, () => 'refusal: ' + by('pMsg').textContent);
      if (H.pump.runs) fail('pump ran with the servo on');
      by('disableBtn').click();
      // A move while pumping stops the pump.
      by('pMs').value = '3000'; by('pRun').click();
      await wait(() => H.pump.mode === 'steady', 2000, 'pump on');
      let faulted = null; const off = H.on((t, d) => { if (t === 'fault') faulted = d.code; });
      H.setPwm(1500);
      off();
      if (H.pump.mode !== 'off' || H.pump.lastStop !== 'MOTION' || faulted !== 'PUMP_ACTIVE' || H.pwmEnabled) fail('move while pumping');
      // Dose cycle in tone mode, one pitch per outlet.
      by('pMode').value = 'tone'; by('pMode').onchange();
      by('dsMs').value = '1500'; by('dsPitch').checked = true;
      const n0 = H.serialLog.length;
      by('dsCycle').click();
      await wait(() => B.S.doses.length >= 5 && !B.S.busy, 90000, () => 'dose cycle: ' + by('dsMsg').textContent);
      const d = B.S.doses.slice(-5);
      log.push('doses ' + d.map(x => `${x.outlet}:${x.result}/${x.hz}Hz/${x.driftDeg}`).join(' '));
      if (!d.every(x => x.result === 'ok' && x.stop === 'DONE')) fail('dose results ' + d.map(x => x.result));
      if (d.map(x => x.hz).join() !== '1047,1319,1568,2093,2637') fail('pitch per outlet ' + d.map(x => x.hz));
      const L = H.serialLog.slice(n0).map(l => l.text).filter(t => /^(SERVO|PUMP TONE)/.test(t));
      L.forEach((t, i) => { if (t.startsWith('PUMP TONE') && L[i - 1] !== 'SERVO OFF') fail('pump started without servo off: ' + L[i - 1]); });
      if (L.filter(t => t.startsWith('PUMP TONE')).length !== 5) fail('tone runs');
      if (!by('dsTable').textContent.includes('Tone 2637 Hz')) fail('results table');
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
    print("PASS simulator pump: refused while servo on, move stops pump, tone dose cycle with servo off and one pitch per outlet")
    if logline:
        print("  ", logline.group(1))
