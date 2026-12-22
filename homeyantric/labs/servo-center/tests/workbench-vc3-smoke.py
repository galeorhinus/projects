"""Drive the workbench against a fake VC3 board (valve + pump + scale on one port).

No device is opened. Checks that:
- the valve link (USB mode) connects to VC3 and the Weighing tab shares it
  (no second port), showing live weight data from the same stream;
- Weighing tab commands go out as raw "WT1 ..." lines, not "VC1 WT1 ...";
- valve commands still work on the shared port, and the weighing tab can zero;
- closing the controller link stops the weighing;
- VC3 with the encoder missing: one Connect controller still opens the board;
  the header says the encoder is not answering, valve tasks say why they are
  off, weighing works, and the valve comes back when the encoder answers;
- the encoder dropping out while the servo holds turns the servo off with an
  TRACK_LOST (or ENCODER_LOST) fault and keeps the link open.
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
  const by = id => document.getElementById(id);

  // ---- one fake VC3 board ----
  const rx = [];                       // every line the board received
  let encoderOk = true, seq = 0, holding = false, pulse = 0;
  const port = { isOpen: false };
  let out = null, timer = null;
  const emit = l => out && out.enqueue(enc.encode(l + '\n'));
  function vc1(c) {
    const [, op, arg] = c.split(' ');
    if (op === 'VERSION') return 'VC3';
    if (op === 'PING') return 'PONG';
    if (op === 'RATE') return 'RATE';
    if (op === 'OFF') { holding = false; pulse = 0; return 'OFF'; }
    if (op === 'CAL') { emit('VC1 CAL NONE'); return 'CAL'; }
    if (op === 'PUMP') return c.endsWith('GET') ? 'PUMP 0 0 0 NONE 0' : 'UNKNOWN';
    if (op === 'HOLD') { if (!encoderOk) return 'NO_TRACK'; holding = true; pulse = +arg; return 'HOLD'; }
    return 'UNKNOWN';
  }
  port.open = async () => {
    if (port.isOpen) throw new DOMException('The port is already open.', 'InvalidStateError');
    port.isOpen = true;
    port.readable = new ReadableStream({ start(c) { out = c; } });
    port.writable = new WritableStream({ write(chunk) {
      dec.decode(chunk).split('\n').filter(Boolean).forEach(c => {
        rx.push(c);
        setTimeout(() => {
          if (c.startsWith('VC1 ')) emit('VC1 ACK ' + vc1(c));
          else if (c.startsWith('WT1 ')) {
            const avg = /^WT1 AVG (\d+)$/.exec(c);
            if (c === 'WT1 INFO' || avg) emit('WT1 INFO 1 5 6 ' + (avg ? avg[1] : 10) + ' 500');
            emit('WT1 ACK ' + (c === 'WT1 INFO' ? 'INFO' : avg ? 'AVG' : 'UNKNOWN'));
          }
        }, 2);
      });
    } });
    let n = 0;
    timer = setInterval(() => {
      const t = Math.round(performance.now());
      emit(`VC1 E ${t} ${encoderOk ? 1 : 0} 2048 2048 103 60 ${holding ? 1 : 0} ${pulse}`);
      if (++n % 5 === 0) {
        const raw = 190300 + Math.round(15 * Math.sin(seq));
        seq++; emit(`WT1 S ${seq} ${t} ${raw} ${raw} 10 0`);
      }
      if (n % 25 === 0) emit(`WT1 H ${t} OK 10000 50 ${seq} 0 0 0 10 500`);
      if (n % 5 === 0) emit(`VC1 STATE ${encoderOk ? 1 : 0} ${holding ? 1 : 0} 0 ${pulse} 2048 2048 103 60 0 0 0 0 0 0`);
    }, 20);
  };
  port.close = async () => { clearInterval(timer); out = null; port.isOpen = false; };
  Object.defineProperty(navigator, 'serial', { configurable: true, value: { requestPort: async () => port } });

  addEventListener('load', async () => {
    try {
      const B = window.__bench, W = window.__weight, U = B.USBHW;
      // 1. Valve link on VC3.
      by('hwMode').value = 'usb'; by('hwMode').onchange({ target: by('hwMode') });
      by('linkBtn').click();
      await wait(() => U.connected, 6000, () => 'valve connect: ' + by('linkErr').textContent);
      if (U.version !== 'VC3') fail('version ' + U.version);
      // 2. The Weighing tab shares it.
      location.hash = 'weight';
      await wait(() => /VC3 controller/.test(by('wPill').textContent) && /Connected/.test(by('wPill').textContent), 4000, () => 'shared pill: ' + by('wPill').textContent);
      if (!W.shared || by('wLink')) fail('weighing has its own link');
      if (by('linkBtn').offsetParent === null) fail('Connect controller hidden on the Weighing tab');
      await wait(() => /cts$/.test(by('hWt').textContent), 3000, () => 'header weight: ' + by('hWt').textContent);
      if (!rx.includes('WT1 INFO')) fail('no WT1 INFO request');
      log.push('shared: ' + by('wPill').textContent + ', header ' + by('hWt').textContent);
      // 3. Weighing commands go out raw.
      by('wAvg').value = '16'; by('wAvg').onchange();
      await wait(() => rx.includes('WT1 AVG 16'), 2000, 'raw WT1 AVG');
      if (rx.some(c => c.startsWith('VC1 WT1'))) fail('WT1 command prefixed with VC1');
      // 4. Zero through the shared port, and the valve still works.
      by('wPlatform').value = 'W2.7-01'; by('wPlatform').onchange();
      document.querySelector('[data-ws=c]').click();
      const zero = document.querySelector('[data-wstage=c] [data-wcmd=tare]');
      await wait(() => !zero.disabled, 3000, 'zero enabled');
      zero.click();
      await wait(() => Number.isFinite(W.cal.tare) && W.cal.platform === 'W2.7-01', 10000, () => 'zero: ' + by('wMsg').textContent);
      U.setPwm(1500);
      await wait(() => rx.includes('VC1 HOLD 1500'), 2000, 'valve HOLD on shared port');
      by('disableBtn').click();
      log.push('zero ' + W.cal.tare.toFixed(0) + ', HOLD sent');
      // 5. Closing the valve link stops the shared weighing.
      location.hash = 'commission';
      by('linkBtn').click();
      await wait(() => !U.open, 3000, 'valve disconnect');
      location.hash = 'weight';
      await wait(() => /not connected/.test(by('wPill').textContent), 2000, () => 'after close: ' + by('wPill').textContent);
      // 6. VC3 with the encoder missing: still one connection.
      encoderOk = false;
      location.hash = 'commission';
      by('linkBtn').click();
      await wait(() => U.open && U.version === 'VC3' && /not answering/.test(by('linkErr').textContent), 8000, () => 'no-encoder connect: ' + U.version + ' ' + by('linkErr').textContent + ' conn=' + U.connected + ' open=' + U.open + ' log=' + U.serialLog.slice(-12).map(l => l.dir + ':' + l.text).join(' ; '));
      if (U.connected) fail('valve marked usable without encoder');
      if (!/encoder \(AS5600\) is not answering/.test(by('linkErr').textContent)) fail('reason under the button: ' + by('linkErr').textContent + ' conn=' + U.connected + ' log=' + U.serialLog.slice(-12).map(l => l.dir + ':' + l.text).join(' ; '));
      if (by('linkBtn').textContent !== 'Disconnect controller') fail('button ' + by('linkBtn').textContent);
      by('c1Mid').click();
      await wait(() => /not answering/.test(by('c1Msg').textContent), 2000, () => 'valve task refusal: ' + by('c1Msg').textContent);
      if (rx.includes('VC1 HOLD 1500') && rx.lastIndexOf('VC1 HOLD 1500') > rx.lastIndexOf('VC1 VERSION')) fail('HOLD sent without encoder');
      location.hash = 'weight';
      await wait(() => /Connected/.test(by('wPill').textContent), 4000, () => 'weighing without encoder: ' + by('wPill').textContent);
      log.push('no encoder: ' + by('linkErr').textContent.slice(0, 40) + ', weighing ' + by('wPill').textContent);
      // ...and the valve comes back when the encoder answers.
      encoderOk = true;
      await wait(() => U.connected && by('linkErr').textContent === '', 3000, () => 'encoder back: ' + by('linkErr').textContent);
      // 7. Encoder lost while holding: servo off, fault, link stays open.
      U.setPwm(1500);
      await wait(() => holding, 2000, 'holding');
      const nOff = rx.filter(c => c === 'VC1 OFF').length;
      encoderOk = false;
      await wait(() => U.fault && ['TRACK_LOST', 'ENCODER_LOST'].includes(U.fault.code), 3000, 'encoder fault');
      await wait(() => rx.filter(c => c === 'VC1 OFF').length > nOff, 2000, 'OFF after encoder loss');
      if (!U.open || U.pwmEnabled) fail('link closed or PWM still on after encoder loss');
      log.push('encoder lost while holding: ' + U.fault.code + ', link open');
      location.hash = 'commission';
      by('linkBtn').click();
      await wait(() => !U.open && !port.isOpen, 3000, 'final disconnect');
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
    print("PASS VC3 one connection: weighing on the controller link, raw WT1 commands, zero + HOLD on one port, close stops weighing, opens without encoder (valve refused with reason, weighing works, valve returns), encoder lost while holding: servo off, link open")
    if logline:
        print("  ", logline.group(1).replace("&amp;", "&"))
