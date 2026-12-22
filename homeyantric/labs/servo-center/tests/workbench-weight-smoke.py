"""Drive the workbench Weighing tab against fake boards (no device opened).

Checks that:
- the tab's protocol model is identical to the weighing lab's tested model.js;
- the tab has no connect button of its own; a VC2 controller connected from
  the header is reported as having no weigh sensor;
- a fake WT1 board connects through the same Connect controller button (as
  weighing only), and a stored calibration made on another platform shows
  counts only, never grams;
- the corner press test is labelled by position and flags the one corner
  whose load cell is wired in reverse;
- zero + one known weight calibrates this platform, the weight then shows in
  grams in the tab and the header, and hides again if the platform ID changes;
- corner loading and the live graph work.
"""
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ui = Path(__file__).resolve().parents[1] / "ui"
lab_model = Path(__file__).resolve().parents[3] / "labs/watering/weight-test/ui/model.js"
chrome = os.environ.get("CHROME") or shutil.which("chromium") or "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

if (ui / "workbench/js/wt-model.js").read_bytes() != lab_model.read_bytes():
    print("FAIL workbench/js/wt-model.js differs from labs/watering/weight-test/ui/model.js; copy it across", file=sys.stderr)
    sys.exit(1)

SEED = r"""<script>
// A calibration from the old platform, before the page loads.
localStorage.setItem('hy.weight.calibration', JSON.stringify({ schema: 'WT1-calibration-1', platform: 'W1.4-01', tare: 200464.1, zero: 200464.1,
  factor: -345.0544, points: [{ grams: 524.4, delta: -180946.5 }], updated: '2026-12-12T22:07:00Z' }));
localStorage.setItem('hy.weight.platform', JSON.stringify('W2.7-01'));
</script>
<link rel="stylesheet" href="css/app.css">"""

PROBE = r"""<script>
(() => {
  const log = [];
  const fail = m => { document.body.dataset.check = 'failed: ' + m; throw Error(m); };
  const wait = async (fn, ms, what) => { const t = performance.now(); while (!fn()) { if (performance.now() - t > ms) fail('timeout: ' + (typeof what === 'function' ? what() : what)); await new Promise(r => setTimeout(r, 20)); } };
  const enc = new TextEncoder(), dec = new TextDecoder();
  const by = id => document.getElementById(id);

  // ---- fake boards ----
  const FACTOR = -340, BASE = 190300;            // counts per gram, empty-platform counts
  const PRESS = { fl: -4000, fr: -4200, bl: -3900, br: +4100 };   // back-right cell wired in reverse
  let load = 0, seq = 0, firmware = 'WT1';
  function makePort() {
    let out = null, timer = null, n = 0;
    const emit = l => out && out.enqueue(enc.encode(l + '\n'));
    const port = {
      open: async () => {
        port.readable = new ReadableStream({ start(c) { out = c; } });
        port.writable = new WritableStream({ write(chunk) {
          dec.decode(chunk).split('\n').filter(Boolean).forEach(c => {
            if (firmware !== 'WT1') {   // a VC2 valve controller: no weigh sensor
              const op = c.split(' ')[1];
              if (c.startsWith('VC1 ')) setTimeout(() => emit('VC1 ACK ' + (op === 'VERSION' ? 'VC2' : op === 'PUMP' ? 'PUMP 0 0 0 NONE 0' : op === 'CAL' ? 'CAL' : op)), 2);
              if (op === 'CAL') emit('VC1 CAL NONE');
              return;
            }
            if (c === 'WT1 INFO') emit('WT1 INFO 1 5 6 10 500');
            emit('WT1 ACK ' + (c.startsWith('WT1 ') ? 'OK' : 'UNKNOWN'));
          });
        } });
        timer = setInterval(() => {
          const t = Math.round(performance.now());
          if (firmware !== 'WT1') { emit(`VC1 E ${t} 1 2048 2048 103 60 0 0`); return; }
          const cap = (by('wCapText') || {}).textContent || '';
          const m = /PRESS gently on the (front|back) (left|right)/.exec(cap);
          const press = m ? PRESS[m[1][0] + m[2][0]] : 0;
          const raw = Math.round(BASE + FACTOR * load + press + 20 * Math.sin(seq * 1.7));
          seq++; emit(`WT1 S ${seq} ${t} ${raw} ${raw} 10 0`);
          if (++n % 5 === 0) emit(`WT1 H ${t} OK 10000 50 ${seq} 0 0 0 10 500`);
        }, 100);
      },
      close: async () => { clearInterval(timer); out = null; },
    };
    return port;
  }
  Object.defineProperty(navigator, 'serial', { configurable: true, value: { requestPort: async () => makePort() } });

  addEventListener('load', async () => {
    try {
      const W = window.__weight;
      location.hash = 'weight';
      await wait(() => !by('view-weight').hidden, 2000, 'weight view');
      // 1. One connection: no connect button on this tab, the header's is shown here.
      if (by('wLink')) fail('the Weighing tab still has its own connect button');
      by('hwMode').value = 'usb'; by('hwMode').onchange({ target: by('hwMode') });
      if (by('linkBtn').offsetParent === null || by('linkBtn').textContent !== 'Connect controller') fail('Connect controller not shown here: ' + by('linkBtn').textContent);
      if (by('disableBtn').offsetParent === null) fail('Disable PWM hidden');
      // 1b. A VC2 controller (valve only) is reported as having no weigh sensor.
      firmware = 'VC2';
      by('linkBtn').click();
      await wait(() => /no weigh sensor \(VC2\)/.test(by('wPill').textContent), 8000, () => 'VC2 pill: ' + by('wPill').textContent + ' / ' + by('linkErr').textContent);
      if (W.shared) fail('weighing claimed on VC2');
      log.push('VC2 → ' + by('wPill').textContent);
      await wait(() => !by('linkBtn').disabled, 3000, 'button enabled after connect');
      by('linkBtn').click();
      await wait(() => !window.__bench.USBHW.open, 3000, () => 'VC2 disconnect: btn=' + by('linkBtn').textContent + ' dis=' + by('linkBtn').disabled + ' log=' + window.__bench.USBHW.serialLog.slice(-8).map(l => l.dir + ':' + l.text).join(' ; '));
      // 2. A WT1 board connects through the same button; the old platform's calibration shows counts only.
      firmware = 'WT1';
      by('linkBtn').click();
      await wait(() => W.shared && /Connected · WT1 weighing board/.test(by('wPill').textContent), 8000, () => 'connect: ' + by('wPill').textContent + ' / ' + by('linkErr').textContent);
      if (window.__bench.USBHW.valveCapable) fail('WT1 board marked as having a valve');
      log.push('WT1 → ' + by('wPill').textContent);
      await wait(() => /Calibration is for W1.4-01/.test(by('wBadge').textContent), 3000, () => 'stale-cal badge: ' + by('wBadge').textContent);
      if (/ g$/.test(by('wValue').textContent) || / g$/.test(by('hWt').textContent)) fail('grams shown from another platform: ' + by('wValue').textContent);
      log.push('stale calibration → ' + by('wValue').textContent + ' counts');
      // 3. Corner press test, labelled by position; back right is reversed.
      document.querySelector('[data-ws=b]').click();
      for (const pos of ['fl', 'fr', 'bl', 'br']) {
        const n = W.session.press.length;
        await wait(() => !document.querySelector(`[data-press=${pos}]`).disabled, 3000, 'press button ' + pos);
        document.querySelector(`[data-press=${pos}]`).click();
        await wait(() => W.session.press.length > n, 20000, 'press ' + pos);
      }
      const latest = {}; W.session.press.forEach(r => { latest[r.location] = r; });
      if (!['fl', 'fr', 'bl'].every(p => latest[p].direction < 0 && latest[p].distinct) || latest.br.direction !== 1) fail('press directions ' + JSON.stringify(Object.keys(latest).map(k => [k, latest[k].direction])));
      if (document.querySelector('[data-press=br]').dataset.r !== 'bad' || document.querySelector('[data-press=fl]').dataset.r !== 'ok') fail('reversed corner not flagged');
      if (!/DIRECTION MISMATCH/.test(by('wAgreement').textContent)) fail('agreement text: ' + by('wAgreement').textContent);
      if (/Sensor [1-4]/.test(by('view-weight').textContent)) fail('sensor numbers still shown');
      log.push('press: ' + ['fl', 'fr', 'bl', 'br'].map(p => p + ' ' + Math.round(latest[p].peak)).join(', '));
      // 4. Calibrate this platform: zero, 500 g point, return to zero.
      document.querySelector('[data-ws=c]').click();
      const zeroBtn = document.querySelector('[data-wstage=c] [data-wcmd=tare]');
      await wait(() => !zeroBtn.disabled, 3000, 'zero enabled');
      zeroBtn.click();
      await wait(() => W.cal.platform === 'W2.7-01' && Number.isFinite(W.cal.tare) && by('wCap').hidden, 10000, 'zero');
      if (W.cal.factor !== null) fail('old factor kept for the new platform');
      if (!localStorage.getItem('hy.weight.calibration.previous').includes('W1.4-01')) fail('old calibration not kept as previous');
      load = 500; by('wKnown').value = '500';
      await wait(() => !document.querySelector('[data-wcmd=point]').disabled, 3000, 'point enabled');
      document.querySelector('[data-wcmd=point]').click();
      await wait(() => Number.isFinite(W.cal.factor), 10000, () => 'calibration point: ' + by('wMsg').textContent);
      if (Math.abs(W.cal.factor - FACTOR) > 0.5) fail('factor ' + W.cal.factor);
      await wait(() => / g$/.test(by('wValue').textContent) && / g$/.test(by('hWt').textContent), 3000, () => 'grams display: ' + by('wValue').textContent);
      const g = parseFloat(by('wValue').textContent);
      if (Math.abs(g - 500) > 1) fail('weight ' + g);
      log.push('factor ' + W.cal.factor.toFixed(2) + ' counts/g, reads ' + by('wValue').textContent + ', header ' + by('hWt').textContent);
      load = 0;
      await new Promise(r => setTimeout(r, 1500));
      document.querySelector('[data-wcmd=zero]').click();
      await wait(() => W.session.calibration.some(r => r.kind === 'zero'), 10000, 'return to zero');
      // 5. A different platform ID hides grams; switching back restores them.
      by('wPlatform').value = 'W2.8-01'; by('wPlatform').onchange();
      await new Promise(r => setTimeout(r, 400));
      if (/ g$/.test(by('wValue').textContent)) fail('grams shown after platform change');
      by('wPlatform').value = 'W2.7-01'; by('wPlatform').onchange();
      await wait(() => / g$/.test(by('wValue').textContent), 2000, 'grams back');
      // 6. Corner loading.
      document.querySelector('[data-ws=d]').click();
      load = 200; by('wCornerKnown').value = '200';
      await new Promise(r => setTimeout(r, 1500));
      document.querySelector('[data-corner=center]').click();
      await wait(() => W.session.corners.length === 1, 10000, 'corner capture');
      if (Math.abs(W.session.corners[0].grams - 200) > 1) fail('corner grams ' + W.session.corners[0].grams);
      if (!/200\.\d g/.test(document.querySelector('[data-corner=center] span').textContent)) fail('corner label');
      // 7. Graph drawn.
      await new Promise(r => setTimeout(r, 700));
      if (!by('wGraph').querySelector('svg path[d^="M"]')) fail('graph not drawn');
      by('linkBtn').click();
      await wait(() => !W.shared && !window.__bench.USBHW.open, 3000, 'disconnect');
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
    html = page.read_text()
    html = html.replace('<link rel="stylesheet" href="css/app.css">', SEED, 1).replace("</body>", PROBE)
    page.write_text(html)
    result = subprocess.run([chrome, "--headless", "--disable-gpu", "--disable-background-networking",
                             "--host-resolver-rules=MAP fonts.googleapis.com ~NOTFOUND",
                             "--user-data-dir=" + str(root / "chrome"), "--virtual-time-budget=180000",
                             "--dump-dom", page.as_uri() + "#weight"], capture_output=True, text=True, timeout=240)
    check = re.search(r'data-check="([^"]*)"', result.stdout)
    logline = re.search(r'data-log="([^"]*)"', result.stdout)
    if not check or check.group(1) != "passed":
        print("FAIL", check.group(1) if check else "no result (page did not finish)", file=sys.stderr)
        sys.exit(1)
    print("PASS weighing tab: model in sync, no own connect button, VC2 reported without weigh sensor, WT1 board through Connect controller, stale calibration hidden, corner press test by position flags the reversed cell, calibrate, platform change hides grams, corner loading, graph")
    if logline:
        print("  ", logline.group(1).replace("&amp;", "&").replace("&gt;", ">"))
