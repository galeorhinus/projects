"""Exercise the simulator -> disconnected VC1 handoff without opening any device."""
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

ui = Path(__file__).resolve().parents[1] / "ui"
chrome = os.environ.get("CHROME") or shutil.which("chromium") or "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    shutil.copytree(ui, root / "ui")
    sim = root / "ui/workbench/index.html"
    sim.write_text(sim.read_text().replace("</body>", """<script>
    addEventListener('load', () => {
      document.querySelector('button[data-lab="approach"]').click();
      const by = id => document.getElementById(id);
      by('linkBtn').click();
      if (!by('linkPill').textContent.includes('SIM')) throw Error('Simulator connection');
      by('bTarget').value='5'; by('bTarget').onchange();
      by('bPwm').value='2300'; by('bPwm').dispatchEvent(new Event('input',{bubbles:true}));
      if (!by('usbTrial').hidden) by('usbTrial').click();
    });
    </script></body>"""))
    live = root / "ui/index.html"
    live.write_text(live.read_text().replace("</body>", """<script>
    addEventListener('load', () => {
      const check = () => el('candidate').value==='2300' && el('approachOutlet').value==='5';
      if (!check() || view!=='verify' || writer || !document.querySelector('[data-approach]').disabled) return;
      let commands=0; writer={write:async()=>commands++};
      ingest('VC1 STATE 1 0 1 1500 1200 1200 32 72 650 300 2400 3000 0 0');
      if(check() && commands===0 && el('approachMax').value==='2400') document.body.dataset.check='passed';
    });
    </script></body>"""))
    result = subprocess.run([chrome, "--headless", "--disable-gpu", "--disable-background-networking",
                             "--host-resolver-rules=MAP fonts.googleapis.com ~NOTFOUND",
                             "--user-data-dir=" + str(root / "chrome"), "--virtual-time-budget=3000",
                             "--dump-dom", sim.as_uri() + "#lab"], capture_output=True, text=True, timeout=30, check=True)
    if 'data-check="passed"' not in result.stdout:
        raise SystemExit("Simulator to USB handoff failed")
    print("PASS simulated outlet and pulse handoff; real limits retained; no commands sent")
