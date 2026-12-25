// The Bedroom and Turntable looks for the bed page.
//
// app.js owns the bed: it polls Bed.Status, sends commands and keeps the timers.
// This file only draws, and passes presses to the same functions the Circular
// Minimal look uses. app.js calls BedLooks.show / hide / status / lost / reset.
//
// Positions are seconds of travel (head 0..28, foot 0..43 unless the limits were
// changed). Drawings are SVG text; morph() applies it to the page and keeps the
// existing elements, so animations and held buttons survive a redraw.
(function () {
  'use strict';

  const root = () => document.getElementById('bed-look');
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = (t) => String(t).replace(/[&<>"']/g, (ch) => '&#' + ch.charCodeAt(0) + ';');
  const r1 = (v) => v.toFixed(1);

  let look = '';              // 'bedroom', 'turntable', or '' while another look shows
  let dim = false;
  let lost = false;
  let live = null;            // last answer: {h, f, headDir, footDir, active, at}
  let shown = null;           // position on screen, eased between answers
  let pressed = '';           // last preset pressed here; Flat and an unset P1 can match the same spot
  let dragging = null;        // Bedroom: {part, h, f} while a handle is held
  let dragTarget = null;      // where a finished drag sent the bed
  let turning = null;         // Turntable: swipe in progress
  let yaw = 24, pitch = 30;   // Turntable: viewing angle in degrees
  let frame = 0;

  try { dim = localStorage.getItem('bedLookDim') === '1'; } catch (_) {}

  // ---------- state ----------

  const BUTTONS = {
    flat: ['FLAT', 'btn-flat'], zg: ['ZERO_G', 'btn-zg'], snore: ['ANTI_SNORE', 'btn-snore'], legs: ['LEGS_UP', 'btn-legs'],
    max: ['MAX', 'btn-max'], p1: ['P1', 'btn-p1'], p2: ['P2', 'btn-p2'], p3: ['P3', 'btn-p3']
  };

  function presets() {
    const list = [
      { id: 'flat', label: 'Flat', h: 0, f: 0 },
      ...['zg', 'snore', 'legs'].map(saved),
      { id: 'max', label: 'Max', h: headMaxSec, f: footMaxSec },
      ...['p1', 'p2', 'p3'].map(saved)
    ];
    return list.filter(Boolean);
  }
  function saved(id) {
    const p = presetData[id];
    return p && p.label ? { id, label: p.label, h: p.head / 1000, f: p.foot / 1000 } : null;
  }

  // What the bed is doing now: null at rest, else {id, text, h, f}. h and f are the
  // target, and are left out when only the direction is known (wired remote, another phone).
  function run() {
    if (lost || !live) return null;
    if (runningPreset) return towards(runningPreset.slot, runningPreset.headTargetMs / 1000, runningPreset.footTargetMs / 1000);
    if (activeMotionCmd && isMotionCommand(activeMotionCmd)) {
      const [part, way] = activeMotionCmd.split('_');
      const up = way === 'UP';
      return {
        id: activeMotionCmd,
        text: { HEAD: 'Head', FOOT: 'Foot', ALL: 'Head and foot' }[part] + (up ? ' going up' : ' going down'),
        h: part === 'FOOT' ? shown.h : up ? headMaxSec : 0,
        f: part === 'HEAD' ? shown.f : up ? footMaxSec : 0
      };
    }
    const hd = live.headDir !== 'STOPPED' ? live.headDir : '', fd = live.footDir !== 'STOPPED' ? live.footDir : '';
    if (dragTarget && (hd || fd || Date.now() - dragTarget.at < 2500)) return { id: 'drag', text: 'Going where you set it', h: dragTarget.h, f: dragTarget.f };
    dragTarget = null;
    if (!hd && !fd) return null;
    const slot = PRESET_CMD_MAP[live.active], p = slot && presets().find((x) => x.id === slot);
    if (p) return towards(slot, p.h, p.f);
    const one = hd && fd ? (hd === fd ? 'Head and foot' : '') : hd ? 'Head' : 'Foot';
    return { id: 'other', text: one ? one + ((hd || fd) === 'UP' ? ' going up' : ' going down') : 'Moving' };
  }
  function towards(id, h, f) {
    const p = presets().find((x) => x.id === id);
    return { id, preset: true, text: 'Going to ' + (p ? p.label : id), h, f };
  }

  function matching() {
    const near = presets().filter((p) => Math.abs(p.h - shown.h) < 0.25 && Math.abs(p.f - shown.f) < 0.25);
    return near.find((p) => p.id === pressed) || near[0];
  }
  const seconds = (p) => 'Head ' + Math.round(p.h) + ' s, foot ' + Math.round(p.f) + ' s';

  // Everything a drawing needs, worked out once per frame.
  function scene() {
    const going = run(), at = !going && live ? matching() : null;
    const s = { h: shown.h, f: shown.f, going, at, id: going ? (going.preset ? going.id : '') : at ? at.id : '' };
    if (lost) {
      s.title = "Can't reach the bed";
      s.sub = live ? 'Last seen: ' + (at ? at.label : seconds(shown).toLowerCase()) : '';
    } else if (!live) {
      s.title = 'Connecting'; s.sub = '';
    } else if (going) {
      s.title = going.text;
      s.sub = going.h === undefined ? seconds(shown) : Math.ceil(Math.max(Math.abs(going.h - s.h), Math.abs(going.f - s.f))) + ' s left';
    } else {
      s.title = at ? at.label : 'Your position'; s.sub = seconds(shown);
    }
    // A P1 or P2 that was never set up has no name yet, so it gets no picture either.
    const p = presetData[s.id];
    if (lost || !live || ((s.id === 'p1' || s.id === 'p2') && p && p.label === s.id.toUpperCase())) s.id = '';
    return s;
  }

  // Answers come once a second. In between, the bed is assumed to keep moving at
  // one second of travel per second, up to its target.
  function step() {
    if (!live) return false;
    const going = run(), since = Math.min(2.5, (Date.now() - live.at) / 1000);
    const next = (now, max, dir, target) => {
      const to = target !== undefined ? target : dir === 'UP' ? max : dir === 'DOWN' ? 0 : now;
      return clamp(Math.abs(to - now) <= since ? to : now + Math.sign(to - now) * since, 0, max);
    };
    const h = going ? next(live.h, headMaxSec, live.headDir, going.h) : live.h;
    const f = going ? next(live.f, footMaxSec, live.footDir, going.f) : live.f;
    const ease = (a, b) => (calm || Math.abs(b - a) < 0.02 ? b : a + (b - a) * 0.25);
    shown = { h: ease(shown.h, h), f: ease(shown.f, f) };
    return !!going || shown.h !== h || shown.f !== f;
  }

  // ---------- shared geometry ----------

  // Side view: head end, hip, hip, knee, foot end. Same angles as bed-visualizer.js.
  function side(h, f, x, y, k) {
    const a = Math.atan2(108 * h / headMaxSec, 121), b = Math.atan2(54 * f / footMaxSec, 80);
    const hip = x + 121 * k, seat = hip + 57 * k, kneeX = seat + 86 * k * Math.cos(b), kneeY = y - 86 * k * Math.sin(b);
    return [[hip - 121 * k * Math.cos(a), y - 121 * k * Math.sin(a)], [hip, y], [seat, y], [kneeX, kneeY], [kneeX + 86 * k, kneeY]];
  }
  // The same line moved d outwards from the mattress, with clean corners.
  function offset(p, d) {
    const n = p.slice(1).map((q, i) => { const dx = q[0] - p[i][0], dy = q[1] - p[i][1], l = Math.hypot(dx, dy); return [dy / l, -dx / l]; });
    return p.map((q, i) => {
      const a = n[Math.max(0, i - 1)], b = n[Math.min(n.length - 1, i)], c = 1 + a[0] * b[0] + a[1] * b[1];
      return [q[0] + d * (a[0] + b[0]) / c, q[1] + d * (a[1] + b[1]) / c];
    });
  }
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const pt = (p) => r1(p[0]) + ' ' + r1(p[1]);
  const path = (pts) => 'M' + pts.map(pt).join('L');
  const move = (p, more) => `transform="translate(${pt(p)})${more || ''}"`;

  // ---------- Bedroom ----------

  const BEDROOM = {
    day: { wall: '#f7c23e', wall2: '#fbd573', logoBg: '#f9cd5b', floor: '#e39d25', ink: '#2a1c0a', mute: '#5c5348', panel: '#ffffff', tile: '#f1eee8', on: '#0d5f5c', onInk: '#ffffff', line: '#e6e1d8', wood: '#a8442a', wood2: '#87331f', duvet: '#0f6f6b', duvet2: '#0b5956', stripe: '#f7e3b0', track: '#3f827f', beam: '#fffbe6', sheet: '#ffffff', skin: '#c98a63', hair: '#33190f', glass: '#bfe6f2', sun: '#fff3b8', go: '#d8341d', goInk: '#ffffff' },
    dim: { wall: '#2c2142', wall2: '#3a2d55', logoBg: '#34284d', floor: '#1c142c', ink: '#efe6fb', mute: '#b9a9d3', panel: '#17111f', tile: '#2a2138', on: '#8fd3cc', onInk: '#10201f', line: '#352a47', wood: '#6b4153', wood2: '#54324a', duvet: '#2f7f7b', duvet2: '#276a68', stripe: '#8fd3cc', track: '#5fa29b', beam: '#cfe9ff', sheet: '#d9d0e8', skin: '#b98468', hair: '#1a1020', glass: '#120c22', sun: '#f3ecd2', go: '#ff6b57', goInk: '#230704' }
  };
  const BED = { x: 44, y: 300, k: 0.86 };   // head end of the frame, mattress height, scale

  const FOOT = 'M9 7C3 7 4 0 6 -4C7 -7 2 -10 4 -14C7 -19 20 -17 19 -8C18.5 -2 16 7 9 7ZM4 -20.5V-20.4M9.5 -23V-22.9M15 -22.5V-22.4M19.5 -19.5V-19.4M23 -15.5V-15.4';
  const SPARK = 'M5 0C5 4 6 5 10 5C6 5 5 6 5 10C5 6 4 5 0 5C4 5 5 4 5 0Z';
  const NOTE = 'M6 10A3 3 0 1 1 5.9 9.5M6 10V-2C7 2 12 1 12 5';
  const STAR = 'M0 -9L2.6 -3.2L9 -2.5L4.2 1.8L5.6 8L0 4.8L-5.6 8L-4.2 1.8L-9 -2.5L-2.6 -3.2Z';
  const HEART = 'M15 3C4 -5 2 -11 4 -16C7 -21 13 -20 15 -14C17 -20 23 -21 26 -16C28 -11 26 -5 15 3Z';
  const MOON = 'M19 -20A13 13 0 1 0 28 0A12 12 0 0 1 19 -20Z';
  const CUP = 'M22 -9C31 -11 31 1 21 0M3 -12H23V-3C23 3 19 5 13 5C7 5 3 3 3 -3ZM9 -17V-21M16 -17V-21';
  const CHEVRON_UP = 'M0 7L7 0L14 7', CHEVRON_DOWN = 'M0 0L7 7L14 0';

  // Small drawings that drift away from the action: [path, x, y, scale], first one leaves first.
  const MARKS = {
    zz: [['M0 0H8L0 9H8', 0, 0, 1], ['M0 0H11L0 12H11', 14, -16, 1]],
    rest: [['M0 0H8L0 9H8', 4, -4, 1]],
    shh: [['M7 1C5 -1 0 -1 0 2C0 5 7 4 7 7C7 10 2 10 0 8', 0, 0, 1], ['M0 -5V9M0 2C2 -2 8 -2 8 3V9', 13, -7, 1], ['M0 -6V10M0 2C2 -3 9 -3 9 3V10', 27, -17, 1]],
    space: [[SPARK, -26, 2, 1], ['M12 5A7 7 0 1 1 11.9 4.5M-6 11C-9 15 -4 15 2 11C10 7 18 0 16 -3', 0, -12, 1], [SPARK, 32, -8, 1.2]],
    feet: [[FOOT, -4, 4, 0.6], [FOOT, 16, -10, 0.8]],
    read: [['M0 1C0 -5 8 -5 8 1C8 4 4 4 4 8M4 13V13.1', 0, 0, 1], ['M0 -3V8M0 13.5V13.6', 17, -13, 1.1]],
    done: [['M0 5L4 9L11 0', 0, 0, 1], ['M0 5L5 11L14 -1', 14, -17, 1]],
    tune: [[NOTE, 14, 0, 1], [NOTE, -4, -17, 1.15]],
    star: [[STAR, 4, 2, 0.75], [STAR, 22, -14, 1.15]],
    heart: [[HEART, -4, 8, 0.42], [HEART, 10, -6, 0.68]],
    cup: [[CUP, 0, 2, 0.95]],
    moon: [[MOON, 0, 6, 0.8]],
    up: [[CHEVRON_UP, 0, 0, 1], [CHEVRON_UP, 0, -11, 1]],
    down: [[CHEVRON_DOWN, 0, -11, 1], [CHEVRON_DOWN, 0, 0, 1]]
  };
  const MARK_OF = { flat: 'zz', zg: 'space', snore: 'shh', legs: 'feet', max: 'read', p1: 'done', p2: 'tune' };
  // Symbols offered for the user's own button. Book, laptop and TV bring the matching prop.
  const SYMBOLS = {
    star: 'Star', heart: 'Heart', cup: 'Cup', moon: 'Moon', book: 'Book', laptop: 'Laptop', tv: 'TV', zz: 'Zz'
  };
  const SYMBOL_MARK = { book: 'read', laptop: 'done', tv: 'tune' };
  const SYMBOL_ICON = {
    star: `<path transform="translate(15 -8) scale(1.45)" d="${STAR}" stroke-width="1.8"/>`, heart: `<path d="${HEART}"/>`, cup: `<path d="${CUP}"/>`, moon: `<path d="${MOON}"/>`,
    book: '<path d="M16 -14C12 -18 5 -19 -1 -18V0C5 -1 12 0 16 4C20 0 27 -1 33 0V-18C27 -19 20 -18 16 -14ZM16 -14V4M4 -12L11 -10.5M4 -6.5L11 -5M28 -12L21 -10.5M28 -6.5L21 -5"/>',
    laptop: '<path d="M6.5 -20H25.5A2.500 2.500 0 0 1 28 -17.5V-4H4V-17.500A2.500 2.500 0 0 1 6.500 -20ZM4 -4L-1 2.500H33L28 -4M9.500 -14.500H17M9.500 -9.500H22"/>',
    tv: '<path d="M10 -24L16 -17L22 -24M9 7L10.500 3M23 7L21.500 3M3.500 -17H28.500A3.500 3.500 0 0 1 32 -13.500V-.5A3.500 3.500 0 0 1 28.500 3H3.500A3.500 3.500 0 0 1 0 -.5V-13.500A3.500 3.500 0 0 1 3.500 -17ZM13 -11.500L20.500 -7L13 -2.500Z"/>',
    zz: '<path d="M0 0H8L0 9H8M14 -16H25L14 -4H25"/>'
  };

  function mark(name, at, ink) {
    const drift = name === 'down' ? 'look-fall' : 'look-drift';
    return `<g data-key="mark-${name}" class="look-fade" ${move(at)} fill="none" stroke="${ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">` +
      MARKS[name].map(([d, x, y, k], i) => `<g class="${drift}" style="animation-delay:${r1(i * 1.1 - 1.4)}s"><path transform="translate(${x} ${y}) scale(${k})" d="${d}" vector-effect="non-scaling-stroke"/></g>`).join('') + '</g>';
  }

  function drawBedroom(s, c) {
    const p = side(s.h, s.f, BED.x, BED.y, BED.k);
    const tilt = Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]), deg = tilt * 180 / Math.PI;
    // A point t along the head panel, o above it.
    const on = (t, o) => { const m = mix(p[0], p[1], t); return [m[0] + Math.sin(tilt) * o, m[1] - Math.cos(tilt) * o]; };
    const top = offset(p, 33), low = offset(p, -5), head = on(0.2, 29), shoulder = on(0.36, 24);
    const cuffTop = on(0.56, 30), cuffLow = on(0.6, -5), end = p[4][0] + 4;
    const duvet = path([cuffTop, top[1], top[2], top[3], [end - 14, top[4][1]]]) + `Q${end + 5} ${top[4][1]} ${end + 4} ${top[4][1] + 18}` +
      path([[end, low[4][1]], low[3], low[2], low[1], cuffLow]).replace('M', 'L') + 'Z';
    const stripes = [[2, 0.22], [2, 0.5], [2, 0.78], [3, 0.2], [3, 0.5], [3, 0.8]].map(([i, t]) => path([mix(top[i], top[i + 1], t), mix(low[i], low[i + 1], t)])).join('');
    const line = (d, col, w, more) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more || ''}/>`;
    const cloth = (d, col) => `<path d="${d}" fill="${col}" stroke="${col}" stroke-width="6" stroke-linejoin="round"/>`;

    // The symbol: what the sleeper is doing, or which way the bed moves by hand.
    const own = presetData.p3 && presetData.p3.sym;
    const act = lost || !live || dragging ? '' : s.id === 'p3' ? SYMBOL_MARK[own] || (MARKS[own] ? own : 'star') : MARK_OF[s.id] || (s.going ? '' : 'rest');
    const awake = ['read', 'done', 'tune', 'cup'].includes(act);
    const above = [head[0] + 14, head[1] - 26], book = on(0.5, 64), lap = [p[1][0] + 20, top[1][1] - 3];
    const markAt = { space: [(top[1][0] + top[2][0]) / 2, top[2][1] - 26], feet: [top[4][0] - 42, top[4][1] - 14], read: [book[0] + 20, book[1] - 20], done: [lap[0] + 26, lap[1] - 42], tune: [338, 206] };
    let marks = act ? mark(act, markAt[act] || above, c.ink) : '';
    if (s.going && !s.going.preset && !dragging) {
      const way = (now, to, dir) => (to !== undefined ? Math.sign(Math.abs(to - now) < 0.05 ? 0 : to - now) : dir === 'UP' ? 1 : dir === 'DOWN' ? -1 : 0);
      const hw = way(s.h, s.going.h, live.headDir), fw = way(s.f, s.going.f, live.footDir);
      if (hw) marks += mark(hw > 0 ? 'up' : 'down', [p[0][0] + 22, p[0][1] - 62], c.ink);
      if (fw) marks += mark(fw > 0 ? 'up' : 'down', [p[4][0] - 20, p[4][1] - 58], c.ink).replace('data-key="mark', 'data-key="foot');
    }
    const grip = act === 'read' ? on(0.56, 50) : [lap[0] - 12, lap[1] - 6];
    const arm = line(`M${pt(shoulder)}Q${pt(on(0.74, 34))} ${pt(grip)}`, c.go, 10) + line(`M${pt(grip)}l1 -1`, c.skin, 9);
    const props = {
      read: `${arm}<g ${move(book, ` rotate(${r1(deg * 0.75 - 8)})`)}><path d="M-17 -10Q-8 -14 0 -8Q8 -14 17 -10V9Q8 5 0 11Q-8 5 -17 9Z" fill="${c.duvet}" stroke="${c.duvet}" stroke-width="4" stroke-linejoin="round"/><path d="M-16 -11Q-8 -14 0 -8Q8 -14 16 -11V6Q8 3 0 9Q-8 3 -16 6Z" fill="${c.sheet}"/>${line('M0 -8V9M-12 -6L-5 -5M-12 -1L-5 0M12 -6L5 -5M12 -1L5 0', c.mute, 1.5, 'stroke-opacity=".6"')}</g>`,
      done: `${arm}<g ${move(lap)}>${line('M-17 -2H15L25 -27', c.wood2, 5)}${line('M13 -5L21 -25', c.beam, 3)}</g>`
    };
    const tv = act !== 'tune' ? '' : `<g data-key="tv" class="look-fade"><path d="M366 186L366 243L${pt([head[0] + 16, head[1] + 6])}L${pt([head[0] + 16, head[1] - 6])}Z" fill="${c.beam}" fill-opacity=".3"/>${line('M381 246V334M368 336H390', c.wood2, 5)}<path d="M366 184L386 173V256L366 245Z" fill="${c.wood2}" stroke="${c.wood2}" stroke-width="5" stroke-linejoin="round"/><path d="M366 184L382 175.5V253.5L366 245Z" fill="${c.beam}"/></g>`;
    const goal = dragging || (s.going && s.going.h !== undefined ? s.going : null);
    const window_ = dim
      ? `<path d="M330 98a17 17 0 1 0 12 28a14 14 0 0 1 -12 -28z" fill="${c.sun}"/><circle cx="300" cy="106" r="1.8" fill="#fff"/><circle cx="306" cy="142" r="1.5" fill="#fff"/><circle cx="346" cy="98" r="1.5" fill="#fff"/>`
      : `<circle cx="326" cy="112" r="15" fill="${c.sun}"/><path d="M281 138C296 122 312 134 322 142C334 130 348 132 355 138C350 154 336 163 318 163C300 163 286 154 281 138Z" fill="#7cc08f"/>`;

    const handle = (part, name, at) => (lost || !live ? '' : `<g data-key="${name}" data-drag="${part}" ${move(at)}><circle r="24" fill="transparent"/><circle r="15" fill="${c.panel}" stroke="${c.ink}" stroke-width="2.5"/>${line('M-5 -3l5 -5 5 5M-5 3l5 5 5 -5', c.ink, 2.5)}</g>`);
    const hold = dragging ? side(dragging.h, dragging.f, BED.x, BED.y, BED.k) : p;

    return `<path d="M-400 0H800V136L390 150C300 190 120 120 0 176L-400 196Z" fill="${c.wall2}" opacity=".55"/><rect x="-400" y="332" width="1200" height="28" fill="${c.floor}"/>
<rect x="272" y="74" width="92" height="96" rx="46" fill="${c.sheet}"/><rect x="279" y="81" width="78" height="82" rx="39" fill="${c.glass}"/><g data-key="${dim ? 'night' : 'day'}">${window_}</g>
<ellipse cx="200" cy="344" rx="176" ry="9" fill="${c.wood2}" opacity=".28"/>${tv}
<path d="M22 340V214Q22 200 34 200Q46 200 46 214V340Z" fill="${c.wood}"/><path d="M38 201Q46 203 46 214V340H38Z" fill="${c.wood2}"/>
${line(path([[BED.x + 60, BED.y + 22], on(0.42, -10)]), c.mute, 6)}${line(path([[p[2][0] + 54, BED.y + 22], [mix(p[2], p[3], 0.62)[0], mix(p[2], p[3], 0.62)[1] + 9]]), c.mute, 6)}
<rect x="30" y="315" width="326" height="13" rx="5" fill="${c.wood}"/><rect x="30" y="322" width="326" height="6" rx="3" fill="${c.wood2}"/><rect x="334" y="322" width="14" height="19" rx="3" fill="${c.wood2}"/>
${line(path(p), c.sheet, 24)}${line(path(p), c.mute, 2, 'stroke-opacity=".35" stroke-dasharray="2 9"')}
<rect ${move(on(0.17, 17), ` rotate(${r1(deg)})`)} x="-25" y="-8" width="52" height="17" rx="8.5" fill="${c.stripe}"/>
${line(path([shoulder, on(0.62, 22)]), c.go, 23)}
<g ${move(head, ` rotate(${r1(deg)})`)}><path d="M10 -4L22 0V12L8 12Z" fill="${c.skin}"/><circle r="15" fill="${c.skin}"/><path d="M0 -13L4 -19Q7 -19 7 -13Z" fill="${c.skin}"/><path d="M-5 -14.2A15 15 0 1 0 9 12C4 8 2 2 3 -1C-3 -2 -6 -8 -5 -14.2Z" fill="${c.hair}"/>${awake ? `<circle data-key="eye" cx="2" cy="-7" r="2" fill="${c.hair}"/>` : line('M.5 -9Q3.5 -6.5 1.5 -4', c.hair, 1.8)}${line('M11.5 -9Q9.5 -6 11 -4', c.hair, 1.6)}</g>
${cloth(duvet, c.duvet)}<path d="${stripes}" stroke="${c.duvet2}" stroke-width="7"/>${cloth(path([cuffTop, on(0.68, 31), on(0.72, -5), cuffLow]) + 'Z', c.stripe)}
${props[act] ? `<g data-key="prop-${act}" class="look-fade">${props[act]}</g>` : ''}${marks}
${goal ? `<g data-key="goal">${line(path(side(goal.h, goal.f, BED.x, BED.y, BED.k)), c.ink, 3, 'stroke-dasharray="2 8"')}</g>` : ''}
${handle('h', 'handle-h', [hold[0][0] - 4, hold[0][1] - 14])}${handle('f', 'handle-f', [hold[4][0] + 8, hold[4][1] - 20])}`;
  }

  // ---------- Turntable ----------

  const TURNTABLE = {
    day: { stage: '#dde5c8', ring: '#cfd9b5', panel: '#ffffff', ink: '#1f2a10', mute: '#59643f', tile: '#edf0e3', on: '#4c6426', onInk: '#ffffff', line: '#e0e5d2', stop: '#2c3a16', stopInk: '#ffffff', go: '#c8371b', goInk: '#ffffff', track: '#6f8a45',
      cloth: [112, 140, 60], live: [158, 190, 88], edge: '#f3f6e8', frame: [62, 76, 34], frameLine: '#8ca35c', pillow: [330, 330, 312], pillowLine: '#b9c49b', star: '#7276b4', planet: ['#eca468', '#c47c42', '#fff6dc'], beam: 'rgba(255,255,255,.62)',
      warm: [236, 164, 104], pale: [300, 290, 262], dark: [66, 78, 48], propLine: '#fbf8ec', stripe: '#a8683a', screen: '#e4f2fc', text: '#7c8a62', keys: '#1f2914', play: '#3a5a78', sole: '#8c5228', fluff: '#fbf3dc', inside: '#d8c298', toe: '#f0ae74', toeSide: '#d98f52' },
    dim: { stage: '#1a2211', ring: '#242e18', panel: '#0e130a', ink: '#eaf0da', mute: '#a7b18f', tile: '#232c18', on: '#b9cf8b', onInk: '#161d0c', line: '#283219', stop: '#dfe8c9', stopInk: '#1a2211', go: '#ff7a5c', goInk: '#250700', track: '#8aa05c',
      cloth: [100, 126, 56], live: [158, 190, 92], edge: '#d5dfbd', frame: [58, 66, 40], frameLine: '#7d9a45', pillow: [262, 268, 240], pillowLine: '#f3f6e8', star: '#e6e8ff', planet: ['#e0a878', '#b87a4a', '#f3f6e8'], beam: 'rgba(190,220,255,.26)',
      warm: [214, 150, 96], pale: [262, 252, 226], dark: [96, 108, 84], propLine: '#f3f6e8', stripe: '#8c5a34', screen: '#d8ecff', text: '#6d7c58', keys: '#28301f', play: '#3a5a78', sole: '#8c5a34', fluff: '#f2e8cc', inside: '#c9b48a', toe: '#e0a06a', toeSide: '#c98652' }
  };
  // Light around the bed for each position: [stage, floor].
  const LIGHT = {
    day: { flat: ['#d3dfe6', '#bfd0db'], zg: ['#d3d5ea', '#bcbfe0'], snore: ['#d0e4da', '#b9d6c8'], legs: ['#f0e2c4', '#e6d0a2'], max: ['#f6e9bd', '#fdf6d8'], p1: ['#e2ebee', '#fbfdfd'], p2: ['#c6d2df', '#dfe9f2'] },
    dim: { flat: ['#17202c', '#222f40'], zg: ['#15162b', '#22244a'], snore: ['#14241f', '#1d352d'], legs: ['#2a2011', '#40321a'], max: ['#2c230c', '#4d3e14'], p1: ['#1b2529', '#29393f'], p2: ['#0f1520', '#1c2c42'] }
  };

  // 3D space: x from head to foot, y up from the mattress frame, z across the bed (0..190).
  // k is pixels per unit, and the middle of the bed lands on (ox, oy).
  function camera(yawDeg, pitchDeg, k, ox, oy) {
    const a = yawDeg * Math.PI / 180, b = pitchDeg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), far = 1100;
    return {
      eye: [178 + sa * cb * far, sb * far, 95 + ca * cb * far],
      see(q) {
        const x = q[0] - 178, z = q[2] - 95, across = x * ca - z * sa, deep = x * sa + z * ca;
        const m = k * far / (far - (q[1] * sb + deep * cb));
        return [ox + across * m, oy - (q[1] * cb - deep * sb) * m];
      }
    };
  }
  const X = [1, 0, 0], UP = [0, 1, 0], Z = [0, 0, 1];
  const outline = (cam, pts, open) => path(pts.map(cam.see)) + (open ? '' : 'Z');
  const facing = (cam, p, n) => n[0] * (cam.eye[0] - p[0]) + n[1] * (cam.eye[1] - p[1]) + n[2] * (cam.eye[2] - p[2]) > 0;
  const shade = (col, n) => { const g = 0.5 + 0.56 * Math.max(0, n[0] * -0.35 + n[1] * 0.86 + n[2] * 0.36); return 'rgb(' + col.map((v) => Math.min(255, Math.round(v * g))).join() + ')'; };
  const face = (d, fill, line, w, o) => `<path d="${d}" fill="${fill}" stroke="${line}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${o < 1 ? ` opacity="${o.toFixed(2)}"` : ''}/>`;

  // A part has an origin, three axes, a size and an opacity. Its shapes use its own coordinates.
  const part = (o, axes, size, opacity) => ({ o, axes, size, opacity });
  const place = (f, q) => [0, 1, 2].map((i) => f.o[i] + f.size * (q[0] * f.axes[0][i] + q[1] * f.axes[1][i] + q[2] * f.axes[2][i]));
  function box(cam, f, a, b, c, col, line, w) {
    const range = [a, b, c];
    let out = '';
    for (let k = 0; k < 3; k++) for (const e of [0, 1]) {
      const i = (k + 1) % 3, j = (k + 2) % 3, n = f.axes[k].map((v) => (e ? v : -v));
      const q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => { const l = []; l[k] = range[k][e]; l[i] = range[i][x]; l[j] = range[j][y]; return place(f, l); });
      if (facing(cam, q[0], n)) out += face(outline(cam, q), shade(col, n), line, w || 1.1, f.opacity);
    }
    return out;
  }
  // A flat shape on the side of a part that looks along the given axis.
  function flat(cam, f, axis, pts, fill) {
    const q = pts.map((p) => place(f, p));
    return facing(cam, q[0], f.axes[axis]) ? face(outline(cam, q), fill, fill, 0.5, f.opacity) : '';
  }
  function ruled(cam, f, axis, pts, col) {
    const q = pts.map((p) => place(f, p));
    return facing(cam, q[0], f.axes[axis]) ? face(outline(cam, q, true), 'none', col, 1.6, f.opacity) : '';
  }
  const turn = (a, b, t) => a.map((v, i) => v * Math.cos(t) + b[i] * Math.sin(t));
  const neg = (a) => a.map((v) => -v);

  // The four mattress panels as line pairs in the side view, y up, with small gaps.
  function panels(h, f, lift) {
    const p = side(h, f, 0, 0, 1).map((q) => [q[0], (lift || 0) - q[1]]);
    const cut = (a, b, s, e) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [mix(a, b, s / l), mix(a, b, 1 - e / l)]; };
    return [cut(p[0], p[1], 0, 3), cut(p[1], p[2], 3, 3), cut(p[2], p[3], 3, 3), cut(p[3], p[4], 3, 0)];
  }
  function onPanel(seg, t, z) {
    const l = Math.hypot(seg[1][0] - seg[0][0], seg[1][1] - seg[0][1]), u = [(seg[1][0] - seg[0][0]) / l, (seg[1][1] - seg[0][1]) / l, 0];
    return { o: [...mix(seg[0], seg[1], t), z], axes: [u, [-u[1], u[0], 0], Z], length: l };
  }

  function drawBed3D(cam, h, f, c, full) {
    const S = panels(h, f, full ? full.lift : 0), w = full ? 1.4 : 0.7;
    const slab = (seg, from, to, t0, t1, z0, z1, col, line) => { const q = onPanel(seg, 0, 0); return box(cam, part(q.o, q.axes, 1, 1), [q.length * from, q.length * to], [t0, t1], [z0, z1], col, line, w); };
    let out = '';
    if (full) {
      for (const x of [20, 322]) for (const z of [8, 166]) out += slab([[x, -24], [x + 14, -24]], 0, 1, -34, 0, z, z + 16, c.frame, c.frameLine);
      out += slab([[-10, -24], [366, -24]], 0, 1, 0, 8, -6, 196, c.frame, c.frameLine) + full.props.frame;
      if (full.props.tvBehind) out += full.props.tv;
    }
    const pillows = () => [[14, 86], [104, 176]].map(([a, b]) => slab(S[0], 0.07, 0.36, 0, 13, a, b, c.pillow, c.pillowLine)).join('');
    const head = onPanel(S[0], 0, 0), headShows = facing(cam, head.o, head.axes[1]);
    // Far panels first.
    const away = (i) => Math.abs((S[i][0][0] + S[i][1][0]) / 2 - cam.eye[0]);
    for (const i of [0, 1, 2, 3].sort((a, b) => away(b) - away(a))) {
      if (full && i === 0 && !headShows) out += pillows();
      out += slab(S[i], 0, 1, -15, 0, 0, 190, full && full.moving[i === 0 ? 0 : i > 1 ? 1 : 2] ? c.live : c.cloth, c.edge);
      if (full && i === 0 && headShows) out += pillows();
      if (full) out += full.props[i];
    }
    return out + (full && !full.props.tvBehind ? full.props.tv : '');
  }

  // Each prop fades in and out over about half a second.
  const presence = {};
  let presenceAt = 0;
  function settle(id) {
    const now = Date.now(), by = calm || !presenceAt ? 1 : Math.min(0.1, (now - presenceAt) / 1000) / 0.55;
    presenceAt = now;
    let busy = false;
    for (const k of Object.keys(LIGHT.day)) {
      const to = k === id ? 1 : 0, v = presence[k] || 0;
      presence[k] = to > v ? Math.min(to, v + by) : Math.max(to, v - by);
      if (presence[k] !== to) busy = true;
    }
    return busy;
  }
  const amount = (k) => { const v = presence[k] || 0; return v * v * (3 - 2 * v); };

  function drawProps(cam, S, c) {
    const out = { frame: '', 0: '', 1: '', 2: '', 3: '', tv: '', beam: '' };
    const prop = (id, o, axes, k) => part(o, axes, (k || 1) * (0.55 + 0.45 * amount(id)), amount(id));
    const hip = [(S[1][0][0] + S[1][1][0]) / 2, S[1][0][1]];
    const front = [-0.5, 0, 0.866], right = [0.866, 0, 0.5];      // book and laptop face the viewer, half turned to the head

    if (amount('flat')) {                                          // folded blanket
      const p = onPanel(S[3], 0.5, 95), f = prop('flat', p.o, p.axes);
      out[3] = box(cam, f, [-27, 27], [0, 9], [-66, 66], c.warm, c.propLine) + box(cam, f, [-26, 26], [9, 18], [-64, 64], c.pale, c.propLine) + box(cam, f, [-26, 26], [18, 26], [-63, 63], c.warm, c.propLine) +
        [-34, 34].map((z) => flat(cam, f, 1, [[-26, 26.2, z - 5], [26, 26.2, z - 5], [26, 26.2, z + 5], [-26, 26.2, z + 5]], c.stripe)).join('');
    }
    if (amount('legs')) for (const z of [116, 162]) {              // slippers, built from stacked ovals
      const f = prop('legs', [316, -16, z], [X, UP, Z]);
      const round = (v) => Math.sign(v) * Math.abs(v) ** 0.8;
      const oval = (y, x0, x1, w, fill, line) => {
        const pts = Array.from({ length: 20 }, (_, i) => { const a = i * Math.PI / 10; return place(f, [(x0 + x1) / 2 + (x1 - x0) / 2 * round(Math.cos(a)), y, w * round(Math.sin(a)) * (1 + 0.12 * Math.cos(a))]); });
        out.frame += face(outline(cam, pts), fill, line, 1, f.opacity);
      };
      for (let y = 0; y <= 6; y += 1.5) oval(y, -40, 38, 17, c.sole, c.sole);
      oval(7, -40, 38, 17, c.fluff, c.sole);
      oval(7.5, -34, 6, 12, c.inside, c.inside);
      for (let y = 8; y <= 22; y += 1.5) oval(y, -6 + (y - 8) * 0.5, 37 - (y - 8) ** 2 * 0.07, 16.5 - (y - 8) ** 2 * 0.035, c.toeSide, c.toeSide);
      oval(22.5, 1, 23, 9.5, c.toe, c.toe);
    }
    if (amount('p1')) {                                            // laptop
      const o = [hip[0] + 22, hip[1] + 6, 76], base = prop('p1', o, [right, UP, front], 0.82), lid = prop('p1', o, [right, turn(UP, neg(front), 0.3), turn(front, UP, 0.3)], 0.82);
      out[1] += box(cam, lid, [-37, 37], [2, 52], [-3, 1], c.dark, c.propLine) + flat(cam, lid, 2, [[-33, 7, 1.2], [33, 7, 1.2], [33, 48, 1.2], [-33, 48, 1.2]], c.screen) +
        [[40, 4], [31, 20], [22, -6]].map(([y, x]) => ruled(cam, lid, 2, [[-26, y, 1.4], [x, y, 1.4]], c.text)).join('') +
        box(cam, base, [-37, 37], [0, 4], [0, 46], c.dark, c.propLine) + flat(cam, base, 1, [[-31, 4.2, 7], [31, 4.2, 7], [31, 4.2, 27], [-31, 4.2, 27]], c.keys) + flat(cam, base, 1, [[-10, 4.2, 31], [10, 4.2, 31], [10, 4.2, 42], [-10, 4.2, 42]], c.keys);
    }
    if (amount('max')) {                                           // open book, one box pair per page
      const u = turn(UP, front, 0.62), d = turn(front, neg(UP), 0.62);
      for (const e of [-1, 1]) {
        const f = prop('max', [hip[0] + 20, hip[1] + 30, 84], [turn(e > 0 ? right : neg(right), u, 0.28), turn(u, e > 0 ? neg(right) : right, 0.28), d], 0.82);
        out[1] += box(cam, f, [0, 48], [-4, 0], [-32, 32], c.dark, c.propLine) + box(cam, f, [0, 45], [0, 5], [-29, 29], c.pale, c.propLine) +
          [-18, -7, 4, 15].map((z, i) => ruled(cam, f, 1, [[8, 5.2, z], [i === 3 ? 24 : 37, 5.2, z]], c.text)).join('');
      }
    }
    if (amount('p2')) {                                            // TV facing the sleeper, plain from behind
      const f = prop('p2', [412, -58, 95], [Z, UP, neg(X)]), h = mix(S[0][0], S[0][1], 0.45);
      out.tv = box(cam, f, [-22, 22], [0, 5], [-14, 14], c.dark, c.propLine) + box(cam, f, [-3, 3], [5, 102], [-3, 3], c.dark, c.propLine) + box(cam, f, [-76, 76], [98, 190], [-4, 4], c.dark, c.propLine) +
        (cam.eye[0] > 412 ? box(cam, f, [-34, 34], [112, 158], [-12, -4], c.dark, c.propLine) : '') +
        flat(cam, f, 2, [[-71, 103, 4.2], [71, 103, 4.2], [71, 185, 4.2], [-71, 185, 4.2]], c.screen) + flat(cam, f, 2, [[-19, 127, 4.4], [-19, 161, 4.4], [25, 144, 4.4]], c.play);
      out.beam = outline(cam, [...[[71, 103, 5], [-71, 103, 5], [-71, 185, 5]].map((p) => place(f, p)), [h[0], h[1] + 16, 20], [h[0], h[1] + 4, 170]]);
    }
    const far = (x) => Math.hypot(x - cam.eye[0], 95 - cam.eye[2]);
    out.tvBehind = far(412) > far(S[3][0][0]);
    return out;
  }

  function planet(half, orbit, size, c) {
    const [body, band, ring] = c.planet;
    const l = (d, col) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linecap="round"/>`;
    return `<g data-key="planet-${half}" opacity="${amount('zg').toFixed(2)}"><g class="look-orbit look-${half}" style="offset-path:path('${orbit}')"><g transform="scale(${size})"><circle r="11" fill="${body}"/>${l('M-10 -4Q0 1 9 -7M-10 5Q0 9 10 3', band)}${l('M-10 4C-21 11 -17 14 -5 8C8 3 22 -7 18 -10C16 -12 12 -9 10 -7', ring)}</g></g></g>`;
  }
  const STARS = [[236, 92, 2], [276, 136, 1.5], [312, 84, 2.5], [352, 128, 2], [30, 150, 1.5], [70, 168, 2], [214, 150, 1.5], [368, 176, 1.5], [20, 214, 2], [330, 344, 1.5], [44, 330, 2], [120, 352, 1.5]]
    .map(([x, y, r], i) => `<circle class="look-twinkle" cx="${x}" cy="${y}" r="${r}" style="animation-delay:-${r1(i * 0.7)}s"/>`).join('');

  function drawTurntable(s, c, small) {
    const tv = amount('p2'), lift = 26 * amount('zg'), size = small ? 0.72 : 1;
    const cam = small ? camera(yaw, pitch, 0.66 - 0.1 * tv, 189 - 26 * tv, 176 + 2 * tv) : camera(yaw, pitch, 0.93 - 0.15 * tv, 197 - 42 * tv, 250 + 6 * tv);
    const S = panels(s.h, s.f, lift), props = drawProps(cam, S, c), goal = s.going && s.going.h !== undefined ? s.going : null;
    const moving = [goal ? goal.h !== s.h : s.going && live.headDir !== 'STOPPED', goal ? goal.f !== s.f : s.going && live.footDir !== 'STOPPED', false];
    const circle = (n, rx, rz, y) => Array.from({ length: n }, (_, i) => { const a = i * 2 * Math.PI / n; return [178 + Math.cos(a) * rx, y, 95 + Math.sin(a) * rz]; });
    const ring = circle(40, 196, 150, 24), orbit = path([...ring, ring[0]].map(cam.see));
    // Seconds lie flat on a panel, so they turn with the bed.
    const label = (seg, t, value) => {
      const p = onPanel(seg, t, 100);
      if (value < 0.5 || !facing(cam, p.o, p.axes[1])) return '';
      const o = cam.see(p.o), x = cam.see(place(part(p.o, p.axes, 10, 1), X)), y = cam.see(place(part(p.o, p.axes, 10, 1), Z));
      const m = [x[0] - o[0], x[1] - o[1], y[0] - o[0], y[1] - o[1]].map((v) => v / 10);
      if (Math.abs(m[0] * m[3] - m[1] * m[2]) < 0.06) return '';   // almost edge-on: unreadable
      return `<text data-key="t${t}" transform="matrix(${[...m, ...o].map((v) => v.toFixed(3)).join(' ')})" text-anchor="middle" y="9" font-size="29" font-weight="700" fill="#fff">${Math.round(value)} s</text>`;
    };
    const ear = cam.see([S[0][0][0] * 0.7 + S[0][1][0] * 0.3 + 8, S[0][0][1] * 0.7 + S[0][1][1] * 0.3 + 24, 140]);
    const waves = [[18, 4.5, 0.95], [33, 3.6, 0.6], [48, 2.6, 0.36], [63, 1.8, 0.18]].map(([a, w, o], i) => `<path class="look-hush" d="M${r1(-a * 0.35)} ${r1(-a * 0.94)}A${a} ${a} 0 0 1 ${r1(a * 0.94)} ${r1(-a * 0.1)}" stroke-width="${w}" style="--o:${o};animation-delay:${r1(i * 0.35)}s"/>`).join('');

    return `<path class="look-light" d="${outline(cam, circle(48, 216, 216, -60))}" fill="${c.ring}"/><path d="${outline(cam, [[-10, -60, 196], [366, -60, 196], [366, -60, -6], [-10, -60, -6]])}" fill="${c.ink}" fill-opacity=".14"/>
${amount('zg') ? `<g data-key="sky" opacity="${amount('zg').toFixed(2)}" fill="${c.star}">${STARS}<path d="${orbit}" fill="none" stroke="${c.star}" stroke-opacity=".7" stroke-width="1.5" stroke-dasharray="1 7" stroke-linecap="round"/></g>${planet('back', orbit, size, c)}` : ''}
${props.beam ? `<g data-key="beam" opacity="${tv.toFixed(2)}"><path class="look-flicker" d="${props.beam}" fill="${c.beam}"/></g>` : ''}
<g data-key="bed">${drawBed3D(cam, s.h, s.f, c, { props, lift, moving })}</g>
${label(S[0], 0.64, s.h)}${label(S[3], 0.5, s.f)}
${goal ? `<path data-key="goal" d="${panels(goal.h, goal.f, lift).map(([a, b]) => outline(cam, [[...a, 190], [...b, 190], [...b, 0], [...a, 0]])).join('')}" fill="none" stroke="${c.ink}" stroke-width="2" stroke-dasharray="1 6" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
${amount('zg') ? planet('front', orbit, size, c) : ''}
${amount('snore') ? `<g data-key="waves" opacity="${amount('snore').toFixed(2)}"><g ${move(ear, ` scale(${size})`)} fill="none" stroke="${c.ink}" stroke-linecap="round">${waves}</g></g>` : ''}`;
  }

  // ---------- page ----------

  const icon = (d, size, w) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${w || 3}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const ARROW = { UP: 'M5 15l7-7 7 7', DOWN: 'M5 9l7 7 7-7' };
  const PLUS = 'M12 5v14M5 12h14';
  const SLIDERS = 'M4 7h9.400M18.600 7h1.400M4 17h1.400M10.600 17h9.400M18.600 7a2.600 2.600 0 1 1-5.200 0a2.600 2.600 0 1 1 5.200 0M10.600 17a2.600 2.600 0 1 1-5.200 0a2.600 2.600 0 1 1 5.200 0';
  const SQUARE = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="1" y="1" width="18" height="18" rx="4" fill="currentColor"/></svg>';

  function holdButton(cmd, s, before, size) {
    const [who, way] = cmd.split('_'), name = who[0] + who.slice(1).toLowerCase();
    return `<button type="button" data-hold="${cmd}" class="look-hold${s.going && s.going.id === cmd ? ' on' : ''}" aria-label="${name} ${way.toLowerCase()}">${before || ''}${icon(ARROW[way], size)}</button>`;
  }

  let mini = { key: '', faces: [] };
  function presetButtons(s, c) {
    const list = presets(), active = s.going ? s.going.id : s.at ? s.at.id : '';
    if (look === 'turntable') {
      const key = JSON.stringify([dim, headMaxSec, footMaxSec, list]);
      if (mini.key !== key) mini = { key, faces: list.map((p) => drawBed3D(camera(24, 30, 0.195, 38, 27), p.h, p.f, c, null)) };
    }
    const picture = (p, i) => (look === 'turntable' ? `<svg viewBox="0 0 76 46" width="76" height="46" aria-hidden="true">${mini.faces[i]}</svg>`
      : `<svg viewBox="0 6 48 26" width="48" height="26" aria-hidden="true"><path d="${path(side(p.h, p.f, 2, 26, 0.125))}" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
    const tiles = list.map((p, i) => `<button type="button" data-key="${p.id}" data-preset="${p.id}" class="look-preset${active === p.id ? ' on' : ''}" aria-pressed="${active === p.id}">${picture(p, i)}<span>${esc(p.label)}</span></button>`).join('');
    // Firmware without the extra button never sends presetData.p3.
    const free = presetData.p3 && !presetData.p3.label;
    return `<div class="look-presets" role="group" aria-label="Presets">${tiles}${free ? `<button type="button" data-key="save" data-do="save" class="look-save"${s.going || !live ? ' disabled' : ''}>${icon(PLUS, 26)}<span>Save</span></button>` : ''}</div>`;
  }

  function page(s, c) {
    const small = window.innerHeight < 760, room = look === 'bedroom', b = (cmd, before, size) => holdButton(cmd, s, before, size);
    const height = small ? 250 : 372;   // of the Turntable stage; the same numbers are in style.css
    const stop = `<button type="button" data-do="stop" class="look-stop${s.going ? ' on' : ''}">${SQUARE}<span>Stop</span></button>`;
    const pair = (who, name, size) => `<div class="look-pair">${b(who + '_UP', '', size)}<div>${name}</div>${b(who + '_DOWN', '', size)}</div>`;
    const controls = room
      ? `<div class="look-remote">${pair('HEAD', 'Head', 26)}${pair('ALL', 'All', 26)}${pair('FOOT', 'Foot', 26)}</div>${presetButtons(s, c)}${stop}`
      : `<div class="look-remote">${pair('HEAD', 'Head', 30)}<div class="look-middle">${b('ALL_UP', 'All', 24)}${stop}${b('ALL_DOWN', 'All', 24)}</div>${pair('FOOT', 'Foot', 30)}</div>${presetButtons(s, c)}`;
    const house = room ? c.ink : c.on, behind = room ? c.logoBg : c.stage;
    return `<div class="look-stage" style="background-color:${room ? c.wall : c.stage}">
<svg class="look-scene" viewBox="0 0 390 ${room ? 360 : height}" preserveAspectRatio="xMidYMax meet" role="img" aria-label="${room ? 'Side view of the bed with a person on it' : '3D view of the bed. Swipe to turn it'}"${room ? '' : ' data-turn="1"'}>${room ? drawBedroom(s, c) : drawTurntable(s, c, small)}</svg>
<header><span class="look-brand"><svg viewBox="0 0 64 64" width="30" height="30" aria-hidden="true"><path d="M32 8L56 28V56H8V28Z" fill="${house}" stroke="${house}" stroke-width="8" stroke-linejoin="round"/><path d="M18 31L32 43L46 31M32 43V60" fill="none" stroke="${behind}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="24" r="5.5" fill="${behind}"/></svg>${esc(document.title)}</span>
${lost ? '' : `<span class="look-tools"><button type="button" data-do="dim">${dim ? 'Brighten' : 'Dim'}</button><button type="button" data-do="settings" aria-label="Settings">${icon(SLIDERS, 24, 2)}</button></span>`}</header>
<div class="look-title" role="status"><strong>${esc(s.title)}</strong><span>${esc(s.sub)}</span></div></div>
<div class="look-controls">${controls}</div>`;
  }

  const palette = () => (look === 'bedroom' ? BEDROOM : TURNTABLE)[dim ? 'dim' : 'day'];

  let drawn = '';
  function draw() {
    const el = root();
    if (!el || !look) return false;
    if (!shown) shown = { h: 0, f: 0 };
    const s = scene(), c = { ...palette() };
    let busy = false;
    if (look === 'turntable') {
      busy = settle(LIGHT.day[s.id] ? s.id : '');
      const light = LIGHT[dim ? 'dim' : 'day'][s.id];
      if (light) [c.stage, c.ring] = light;
    }
    const html = page(s, c);
    if (html !== drawn) {
      const next = document.createElement('template');
      next.innerHTML = html;
      morph(el, next.content);
      drawn = html;
    }
    return busy;
  }

  // Makes the children of a look like those of b, reusing elements of the same kind and data-key.
  function morph(a, b) {
    const key = (n) => (n.nodeType === 1 ? n.nodeName + '|' + (n.getAttribute('data-key') || '') : n.nodeName);
    let at = a.firstChild;
    for (const want of [...b.childNodes]) {
      let have = at;
      while (have && key(have) !== key(want)) have = have.nextSibling;
      if (!have) { a.insertBefore(want, at); continue; }
      while (at !== have) { const gone = at; at = at.nextSibling; gone.remove(); }
      at = have.nextSibling;
      if (have.nodeType !== 1) { if (have.data !== want.data) have.data = want.data; continue; }
      for (const { name } of [...have.attributes]) if (!want.hasAttribute(name)) have.removeAttribute(name);
      for (const { name, value } of [...want.attributes]) if (have.getAttribute(name) !== value) have.setAttribute(name, value);
      morph(have, want);
    }
    while (at) { const gone = at; at = at.nextSibling; gone.remove(); }
  }

  // Draws until everything has come to rest, then waits for the next answer or press.
  function wake() {
    if (frame || !look) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const moving = step(), fading = draw();
      if (moving || fading) wake();
    });
  }

  function paint() {
    const style = document.documentElement.style, c = look ? palette() : null;
    for (const name of ['panel', 'ink', 'mute', 'tile', 'on', 'onInk', 'line', 'track', 'go', 'goInk']) {
      if (c) style.setProperty('--look-' + name, c[name]); else style.removeProperty('--look-' + name);
    }
    if (c) {
      style.setProperty('--look-stop', c.stop || c.tile);
      style.setProperty('--look-stopInk', c.stopInk || c.ink);
    }
    document.body.classList.toggle('look-bedroom', look === 'bedroom');
    document.body.classList.toggle('look-turntable', look === 'turntable');
  }

  // ---------- presses ----------

  const hiddenButton = (cmd) => document.getElementById('btn-' + cmd.toLowerCase().replace('_', '-'));

  function pressPreset(id) {
    const [cmd, button] = BUTTONS[id];
    pressed = id;
    dragTarget = null;
    sendCmd(cmd, document.getElementById(button));
    wake();
  }
  function press(cmd) {
    dragTarget = null;
    handlePressStart(cmd, hiddenButton(cmd), 'look');
    wake();
  }
  function release() { handlePressEnd('look'); wake(); }

  function dragTo(part, evt) {
    const p = new DOMPoint(evt.clientX, evt.clientY).matrixTransform(root().querySelector('.look-scene').getScreenCTM().inverse());
    if (part === 'h') {
      const a = Math.atan2(Math.max(0, BED.y - p.y - 10), Math.max(8, BED.x + 121 * BED.k - p.x));
      dragging.h = Math.round(clamp(Math.tan(a) * 121 / 108, 0, 1) * headMaxSec);
    } else {
      const s = clamp((BED.y - p.y - 24) / (86 * BED.k), 0, 0.56);
      dragging.f = Math.round(clamp(Math.tan(Math.asin(s)) * 80 / 54, 0, 1) * footMaxSec);
    }
  }

  function listen(el) {
    let held = false;
    el.addEventListener('pointerdown', (e) => {
      if (e.button || held || dragging || turning) return;
      const button = e.target.closest('[data-hold]'), handle = e.target.closest('[data-drag]'), stage = e.target.closest('[data-turn]');
      const target = button || handle || stage;
      if (!target) return;
      try { target.setPointerCapture(e.pointerId); } catch (_) {}
      if (button) { held = true; press(button.dataset.hold); }
      else if (handle) {
        if (run()) stopCmd(true);
        dragTarget = null;
        dragging = { part: handle.dataset.drag, h: shown.h, f: shown.f, from: { ...shown } };
      } else turning = { x: e.clientX, y: e.clientY, yaw, pitch };
      wake();
    });
    el.addEventListener('pointermove', (e) => {
      if (dragging) dragTo(dragging.part, e);
      else if (turning) {
        yaw = clamp(turning.yaw - (e.clientX - turning.x) * 0.45, -65, 65);
        pitch = clamp(turning.pitch + (e.clientY - turning.y) * 0.3, 14, 62);
      } else return;
      wake();
    });
    const up = (e) => {
      if (held) { held = false; release(); }
      turning = null;
      if (dragging) {
        const d = dragging;
        dragging = null;
        if (e.type === 'pointerup' && !lost && Math.max(Math.abs(d.h - d.from.h), Math.abs(d.f - d.from.f)) >= 0.6) {
          dragTarget = { h: d.h, f: d.f, at: Date.now() };
          sendCmd('MOVE_TO', null, undefined, { head: d.h, foot: d.f });
        }
        wake();
      }
    };
    // On the window, so letting go still counts when the page is locked mid-press.
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.preset) pressPreset(b.dataset.preset);
      else if (b.dataset.hold) { if (e.detail === 0) { press(b.dataset.hold); release(); } }   // keyboard
      else if (b.dataset.do === 'stop') { dragTarget = null; stopCmd(true); }
      else if (b.dataset.do === 'save') openSaveSlot();
      else if (b.dataset.do === 'settings') openSetModal(['presets', 'look', 'limits', 'debug', 'labels', 'ota', 'household', 'network'], 'Settings');
      else if (b.dataset.do === 'dim') {
        dim = !dim;
        try { localStorage.setItem('bedLookDim', dim ? '1' : '0'); } catch (_) {}
        paint();
      }
      wake();
    });
    window.addEventListener('resize', wake);
  }

  function loadFont(name) {
    const id = 'look-font-' + name;
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=' + (name === 'bedroom' ? 'Baloo+2:wght@500;600;700' : 'Anek+Latin:wght@400;500;600;700') + '&display=swap';
    document.head.appendChild(link);
  }

  window.BedLooks = {
    symbols: SYMBOLS,
    symbolIcon: (name) => `<svg viewBox="-8 -30 48 44" width="48" height="44" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SYMBOL_ICON[name]}</svg>`,
    current: () => look,
    // 'bedroom' or 'turntable'; anything else leaves the page to the other looks.
    show(name) {
      const next = name === 'bedroom' || name === 'turntable' ? name : '';
      if (next === look) return;
      if (next && root() && !root().dataset.ready) { listen(root()); root().dataset.ready = '1'; }
      look = next;
      drawn = '';
      if (root()) root().textContent = '';
      paint();
      if (look) { loadFont(look); wake(); }   // app.js may still be loading, so draw on the next frame
    },
    status(h, f, headDir, footDir, active) {
      const first = !live;
      live = { h, f, headDir, footDir, active, at: Date.now() };
      if (first || !look) shown = { h, f };
      wake();
    },
    lost(on) { if (lost !== on) { lost = on; if (on) dragging = null; wake(); } },
    lastSeen: () => (live && shown ? 'Last seen: ' + (matching() ? matching().label : seconds(shown).toLowerCase()) : ''),
    reset() { live = null; shown = null; dragTarget = null; dragging = null; pressed = ''; wake(); }
  };
})();
