#!/usr/bin/env python3
"""Long-duration WT1 logger: writes every device line to CSV on disk.

Read-only: never sends a command. Reconnects if the port disappears. Flushes
each row so an interruption loses at most the current line. Prints a one-line
summary every --summary seconds.

    python3 tools/wt1_log.py --port /dev/cu.usbmodem14301 --out captures/run.csv \
        [--factor -345.1 --tare -81234.5]

Columns: host_iso, host_s (monotonic), kind, then the WT1 fields for that kind
(S: seq t_ms raw filtered filled flags; H: t_ms state rate_mHz age_ms valid
timeouts invalid saturated avg timeout_ms; other lines verbatim in 'text').
grams is computed from raw when --factor and --tare are given.
"""
import argparse, csv, datetime, signal, statistics, sys, time
import serial

ap = argparse.ArgumentParser()
ap.add_argument('--port', required=True)
ap.add_argument('--out', required=True)
ap.add_argument('--factor', type=float)
ap.add_argument('--tare', type=float)
ap.add_argument('--summary', type=float, default=60)
a = ap.parse_args()

stop = False
def _stop(*_):
    global stop
    stop = True
signal.signal(signal.SIGINT, _stop)
signal.signal(signal.SIGTERM, _stop)

cols = ['host_iso', 'host_s', 'kind', 'seq', 't_ms', 'raw', 'filtered', 'filled', 'flags', 'grams',
        'state', 'rate_mhz', 'age_ms', 'valid', 'timeouts', 'invalid', 'saturated', 'avg', 'timeout_ms', 'text']
f = open(a.out, 'a', newline='')
w = csv.DictWriter(f, cols)
if f.tell() == 0:
    w.writeheader()

def row(kind, **kv):
    kv.update(host_iso=datetime.datetime.now().astimezone().isoformat(timespec='milliseconds'),
              host_s=f'{time.monotonic():.3f}', kind=kind)
    w.writerow(kv)
    f.flush()

window, last_h, next_summary, reconnects = [], None, time.monotonic() + a.summary, 0
row('NOTE', text=f'logger start port={a.port} factor={a.factor} tare={a.tare}')
while not stop:
    try:
        port = serial.Serial(a.port, 115200, timeout=0.5)
    except (serial.SerialException, OSError) as e:
        row('NOTE', text=f'open failed: {e}')
        time.sleep(2)
        continue
    buf = b''
    try:
        while not stop:
            buf += port.read(4096)
            *lines, buf = buf.split(b'\n')
            for line in lines:
                p = line.decode(errors='replace').strip().split()
                if len(p) == 8 and p[:2] == ['WT1', 'S']:
                    seq, t, raw, filt, filled, flags = map(int, p[2:])
                    g = (raw - a.tare) / a.factor if a.factor and a.tare is not None else ''
                    row('S', seq=seq, t_ms=t, raw=raw, filtered=filt, filled=filled, flags=flags,
                        grams=f'{g:.3f}' if g != '' else '')
                    if flags == 0:
                        window.append(raw)
                elif len(p) == 12 and p[:2] == ['WT1', 'H']:
                    last_h = dict(zip(['t_ms', 'state', 'rate_mhz', 'age_ms', 'valid', 'timeouts', 'invalid',
                                       'saturated', 'avg', 'timeout_ms'], p[2:]))
                    row('H', **last_h)
                elif p:
                    row('OTHER', text=' '.join(p))
            if time.monotonic() >= next_summary:
                next_summary += a.summary
                if window:
                    m = statistics.fmean(window)
                    g = f' {(m - a.tare) / a.factor:.2f} g' if a.factor and a.tare is not None else ''
                    sd = statistics.stdev(window) if len(window) > 1 else 0
                    print(f'{datetime.datetime.now():%H:%M:%S} n={len(window)} mean={m:.1f}{g} sd={sd:.1f} '
                          f'state={last_h and last_h["state"]} timeouts={last_h and last_h["timeouts"]} '
                          f'reconnects={reconnects}', flush=True)
                else:
                    print(f'{datetime.datetime.now():%H:%M:%S} no valid samples; health={last_h}', flush=True)
                window = []
    except (serial.SerialException, OSError) as e:
        reconnects += 1
        row('NOTE', text=f'port lost: {e}')
        time.sleep(2)
    finally:
        try:
            port.close()
        except Exception:
            pass
row('NOTE', text='logger stop')
f.close()
