/* The line. Pure geometry: boxes on the page in, paths and progress out.
   No DOM in here, so the same code can be checked outside a browser. */
var Line = (() => {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
  const lerp = (a, b, t) => a + (b - a) * t;
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const d = pts => 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');

  function length(pts) {
    let l = 0;
    for (let i = 1; i < pts.length; i++) l += dist(pts[i], pts[i - 1]);
    return l;
  }

  function resample(pts, n) {
    const at = [0];
    for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + dist(pts[i], pts[i - 1]));
    const total = at[at.length - 1], out = [];
    let j = 0;
    for (let i = 0; i < n; i++) {
      const t = total * i / (n - 1);
      while (j < pts.length - 2 && at[j + 1] < t) j++;
      const u = (t - at[j]) / ((at[j + 1] - at[j]) || 1);
      out.push([lerp(pts[j][0], pts[j + 1][0], u), lerp(pts[j][1], pts[j + 1][1], u)]);
    }
    return out;
  }

  /* A loose thread: one drifting loop whose size and tilt keep changing,
     then a tail that leaves at (exitX, exitY) and runs down to endY. */
  function tangle(cx, cy, R, exitX, exitY, endY, turns = 5.4) {
    const p = [], N = 620;
    for (let i = 0; i < N; i++) {
      const a = -2.2 + i / (N - 1) * turns * 2 * Math.PI;
      const r = R * (.62 + .30 * Math.sin(a * .37 + .6) + .10 * Math.sin(a * 1.31));
      const k = .9 * Math.sin(a * .21 + 1);
      const x = r * 1.12 * Math.cos(a), y = r * (.62 + .22 * Math.sin(a * .29)) * Math.sin(a);
      p.push([cx + x * Math.cos(k) - y * Math.sin(k) + R * .20 * Math.sin(a * .17),
              cy + x * Math.sin(k) + y * Math.cos(k) + R * .16 * Math.cos(a * .23)]);
    }
    const e = p[N - 1], b = p[N - 6], l = dist(e, b) || 1, h = R * .9;
    const c1 = [e[0] + (e[0] - b[0]) / l * h, e[1] + (e[1] - b[1]) / l * h];
    const c2 = [exitX, exitY - h * 1.1];
    for (let i = 1; i <= 50; i++) {
      const t = i / 50, m = 1 - t;
      p.push([0, 1].map(c => m ** 3 * e[c] + 3 * m * m * t * c1[c] + 3 * m * t * t * c2[c] + t ** 3 * [exitX, exitY][c]));
    }
    p.push([exitX, endY]);
    return p;
  }

  /* The same thread wound up tight, as the thick ring in the logo. Point for point
     it matches tangle(), so one can loosen into the other. k is pixels per logo unit. */
  function coil(cx, cy, k, turns = 5.4) {
    const p = [], N = 620, at = (a, r) => [cx + r * k * Math.cos(a), cy + r * k * Math.sin(a)];
    for (let i = 0; i < N; i++) p.push(at(-2.2 + i / (N - 1) * turns * 2 * Math.PI, lerp(121, 215, i / (N - 1))));
    while (p.length < N + 51) p.push(p[N - 1]);
    return p;
  }
  /* Let go: the outside turns leave first and the middle follows. */
  function loosened(from, to, t) {
    const n = from.length, s = .45;
    return from.map((p, i) => {
      const q = 1 - (1 - clamp(t * (1 + s) - s * (1 - i / (n - 1)))) ** 3;
      return [lerp(p[0], to[i][0], q), lerp(p[1], to[i][1], q)];
    });
  }

  /* Pull the thread from its tail: the end nearest the exit straightens first.
     Each point goes across to the lane before it slides down it, so the
     thread never drags over the headline underneath. */
  function pulled(from, to, t) {
    const n = from.length, s = .7;
    return from.map((p, i) => {
      const u = i / (n - 1), q = clamp(t * (1 + s) - s * (1 - u));
      return [lerp(p[0], to[i][0], ease(clamp(q / .62))), lerp(p[1], to[i][1], ease(clamp((q - .42) / .58)))];
    });
  }

  /* A rounded box as two halves. Both leave the top edge at x and meet
     again on the bottom edge at x, so the line can go round and carry on. */
  function halves(b, r, x) {
    r = Math.min(r, b.w / 2, b.h / 2);
    const X = clamp(x, b.x + 1, b.x + b.w - 1);
    const side = dir => {
      const edge = dir > 0 ? b.x + b.w : b.x, c = edge - dir * r, pts = [];
      const inCorner = dir > 0 ? X > c : X < c;
      const a0 = inCorner ? Math.asin(clamp(Math.abs(X - c) / r)) : 0;
      if (!inCorner) pts.push([X, b.y]);
      for (let i = 0; i <= 12; i++) {
        const a = lerp(a0, Math.PI / 2, i / 12);
        pts.push([c + dir * r * Math.sin(a), b.y + r - r * Math.cos(a)]);
      }
      for (let i = 0; i <= 12; i++) {
        const a = lerp(Math.PI / 2, a0, i / 12);
        pts.push([c + dir * r * Math.sin(a), b.y + b.h - r + r * Math.cos(a)]);
      }
      if (!inCorner) pts.push([X, b.y + b.h]);
      return pts;
    };
    return [side(-1), side(1)];
  }
  /* where the vertical line really touches a rounded box, at x */
  function touch(b, r, x) {
    const p = halves(b, r, x);
    const s = p.find(q => Math.abs(q[0][0] - x) < .6) || p[0];
    return [s[0][1], s[s.length - 1][1]];
  }

  /* A long button takes a little more scrolling to close than a short one,
     so the pen travels at about the same pace round all of them. */
  function closes(b, x) {
    const [pt, pb] = touch(b, 99, x);
    return Math.max(pb + 26, pt + .3 * Math.max(...halves(b, 99, x).map(length)));
  }

  /* The line as a string across the whole screen, with paper folded over it.
     It dips to each note, runs under the fold and climbs away again.
     notes: [{x, y, w, tilt}] from left to right. Returns the points and how far
     along the string (0 to 1) the middle of each note is. */
  function string(notes, W) {
    const pts = [], mids = [], add = p => pts.push(p);
    const bow = (a, b, low) => {
      const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + low];
      for (let i = 1; i <= 14; i++) {
        const t = i / 14, m = 1 - t;
        add([0, 1].map(k => m * m * a[k] + 2 * m * t * c[k] + t * t * b[k]));
      }
    };
    const rise = gap => Math.min(58, 14 + gap * .34);
    const ends = notes.map(n => {
      const r = n.tilt * Math.PI / 180, dx = n.w / 2 * Math.cos(r), dy = n.w / 2 * Math.sin(r), cx = n.x + n.w / 2;
      return [[cx - dx, n.y + 2 - dy], [cx + dx, n.y + 2 + dy]];
    });
    const first = ends[0][0], final = ends[ends.length - 1][1];
    let from = [-12, first[1] - rise(first[0] + 12)];
    add(from);
    ends.forEach(([l, r]) => {
      bow(from, l, Math.min(9, (l[0] - from[0]) * .08));
      mids.push(length(pts) + dist(l, r) / 2);
      add(from = r);
    });
    bow(from, [W + 12, final[1] - rise(W + 12 - final[0])], Math.min(9, (W + 12 - final[0]) * .08));
    const all = length(pts);
    return { pts, mids: mids.map(v => v / all) };
  }

  /* Only the homepage has a hero and a pin. On other pages the line starts at the
     first framed site, and `end` is null where there is no last call.
     m: { W, vh, hero:{x,y,w,h,bottom} | null, pin:{top,h,stage,stick,frame,pill} | null,
          feats:[{frame,pill}], end:{knot,pill}, max }
     Boxes are {x,y,w,h} in page pixels. Inside pin they are relative to the stage,
     which is `stage` tall and holds still `stick` below the top of the screen. */
  function build(m) {
    const pad = m.pad, RF = m.rFrame, lane = m.lane, legs = [];
    const grow = b => ({ x: b.x - pad, y: b.y - pad, w: b.w + 2 * pad, h: b.h + 2 * pad });
    const down = (y0, y1, key) => legs.push({ key, on: 'page', pts: [[lane, y0], [lane, y1]], y0, y1 });

    let hero = null, y = null, since = null; /* since: when the pen is free to leave y */
    if (m.hero) {
      const R = Math.min(m.hero.w * .42, m.hero.h * .46, 300);
      const cx = m.hero.x + m.hero.w * .47, cy = m.hero.y + m.hero.h * .5;
      const raw = tangle(cx, cy, R, lane, m.hero.y + m.hero.h * 1.02, m.hero.bottom), loose = resample(raw, 760);
      const taut = resample([[lane, m.hero.y - 40], [lane, m.hero.bottom]], 760);
      hero = { raw, loose, taut };
      y = m.hero.bottom;
    }
    const items = m.feats.map(f => ({ ...f }));
    if (m.pin) {
      const P = m.pin, f = grow(P.frame), last = P.top + P.h - P.stage;
      const [ft, fb] = touch(f, RF, lane), [pt, pb] = touch(P.pill, 99, lane);
      down(y, P.top, 'to-stage');
      const L = (pts, s0, s1, key) => legs.push({ key, on: 'stage', pts, s0, s1 });
      L([[lane, -P.stick], [lane, ft]], -P.stick, ft, 'stage-in'); /* reaches the top of a tall screen too */
      const from = m.tip * m.vh - P.stick, at = t => lerp(from, from + P.h - P.stage, t);
      halves(f, RF, lane).forEach(p => L(p, ft, at(.12), 'stage-frame'));
      hero.wire = [ft + .05 * m.vh, at(.44)];
      hero.fill = [at(.46), at(.62)];
      L([[lane, fb], [lane, pt]], at(.64), at(.70), 'stage-drop');
      halves(P.pill, 99, lane).forEach(p => L(p, at(.70), at(.86), 'stage-pill'));
      hero.press = at(.86);
      y = last + pb;
    }
    items.forEach((it, i) => {
      const f = grow(it.frame), [ft, fb] = touch(f, RF, lane), [pt, pb] = touch(it.pill, 99, lane);
      if (y !== null) legs.push({ key: 'to-' + i, on: 'page', pts: [[lane, y], [lane, ft]], y0: Math.min(since ?? y, ft - 40), y1: ft });
      halves(f, RF, lane).forEach(p => legs.push({ key: 'frame-' + i, on: 'page', pts: p, y0: ft, y1: fb }));
      down(fb, pt, 'drop-' + i);
      it.press = closes(it.pill, lane);
      halves(it.pill, 99, lane).forEach(p => legs.push({ key: 'pill-' + i, on: 'page', pts: p, y0: pt, y1: it.press }));
      y = pb;
      since = it.press;
    });
    /* Rows of cards. The line comes down, spreads across the row, uncovers it
       and gathers again on the far side, then carries on or closes a button. */
    let x = lane, t = since ?? y;
    const rows = (m.rows || []).map(r => {
      const S = 60, { top, bot } = r, mid = (top + bot) / 2, start = r.kind === 'open' ? mid : top;
      const linked = !r.solo && y !== null, R = { ...r, mid, enter: linked ? x : r.enter };
      if (linked) legs.push({ key: 'to-row', on: 'page', pts: [[x, y], [x, top]], y0: t, y1: Math.max(t + 10, top - S) });
      R.arrive = [top - S, Math.max(top - S + 1, start - S)];
      R.spread = [start - S, start];
      R.travel = [start, bot];
      R.gather = [bot, bot + 40];
      if (r.solo) return R;
      t = bot + 40;
      R.press = bot + 20;
      y = bot;
      x = r.exit;
      if (r.pill) {
        const [pt, pb] = touch(r.pill, 99, x), at = Math.max(pt, t + 16);
        legs.push({ key: 'row-drop', on: 'page', pts: [[x, bot], [x, pt]], y0: t, y1: at });
        R.press = at + closes(r.pill, x) - pt;
        halves(r.pill, 99, x).forEach(p => legs.push({ key: 'row-pill', on: 'page', pts: p, y0: at, y1: R.press }));
        y = pb;
        t = R.press;
      }
      return R;
    });
    /* The string of notes. It's longer than the screen and slides sideways, so only the
       part in view is drawn as the pen comes level with it. After that it's all there.
       `hung` is where the pen has to be before each note can take its place. */
    let hung = [];
    if (m.string) {
      const { pts, mids } = string(m.string.notes, m.string.W), l = length(pts);
      let seen = 0, x = pts[0][0];
      for (let i = 1; i < pts.length && x < m.W; i++) { seen += dist(pts[i], pts[i - 1]); x = pts[i][0]; }
      const part = Math.min(1, seen / l), span = clamp(m.W * .34, 150, 420), y0 = m.string.top - span * .75;
      legs.push({ key: 'string', on: 'string', pts, y0, y1: y0 + span, part });
      hung = mids.map(v => y0 + span * Math.min(1, v / part));
    }
    let endPress = Infinity;
    if (m.end) {
      const E = m.end, k = E.knot, [pt, pb] = touch(E.pill, 99, E.lane);
      const er = Math.min(k.w * .42, k.h * .5);
      legs.push({ key: 'end-knot', on: 'page', y0: k.y - 40, y1: k.y + k.h + 60,
        pts: tangle(k.x + k.w * .45, k.y + k.h * .45, er, E.lane, k.y + k.h, k.y + k.h + 30, 3.4) });
      legs.push({ key: 'end-drop', on: 'page', pts: [[E.lane, k.y + k.h + 30], [E.lane, pt]], y0: k.y + k.h + 60, y1: pt });
      halves(E.pill, 99, E.lane).forEach(p => legs.push({ key: 'end-pill', on: 'page', pts: p, y0: pt, y1: pb + 26 }));
      endPress = pb + 26;
    }
    legs.forEach(l => { l.len = length(l.pts); });
    return { m, hero, legs, rows, hung, lead: 1, presses: items.map(i => i.press), endPress };
  }

  /* Where the pen is, in page pixels. Near the foot of the page it runs on
     to the bottom of the screen, so the last button always gets its line.
     A page with no opening thread starts the same way, so nothing on its first
     screen waits for a scroll. `lead` brings the pen in when the page opens. */
  function tipAt(b, scroll) {
    const { vh, max, tip, hero } = b.m, room = vh * .5;
    const foot = clamp((scroll - (max - room)) / room), head = hero ? 0 : 1 - clamp(scroll / (vh * .6));
    return b.lead * (scroll + vh * lerp(tip, .97, Math.max(foot, head)));
  }

  /* One row at one moment: where its pieces of line are and how much is uncovered. */
  function rowAt(r, tip) {
    const q = k => clamp((tip - k[0]) / (k[1] - k[0]));
    const spread = ease(q(r.spread)), run = q(r.travel), gather = ease(q(r.gather));
    const edge = (y, to) => gather > 0
      ? { y, a: lerp(r.x0, to, gather), b: lerp(r.x1, to, gather) }
      : { y, a: lerp(r.enter, r.x0, spread), b: lerp(r.enter, r.x1, spread) };
    const open = r.kind === 'open', up = lerp(r.mid, r.top, run);
    const edges = open ? [edge(up, r.enter), edge(lerp(r.mid, r.bot, run), r.exit)] : [edge(lerp(r.top, r.bot, run), r.exit)];
    const vein = open ? Math.min(lerp(0, r.mid - r.top, q(r.arrive)), up - r.top) : 0;
    return { edges, vein, run, key: spread + run + gather + vein };
  }
  function stageAt(b, scroll) { return b.m.pin ? scroll + b.m.tip * b.m.vh - b.m.pin.top : 0; }

  /* progress of one leg: how much is inked, and the heavier stretch at the pen */
  function inked(b, leg, scroll) {
    const v = leg.on === 'stage'
      ? (stageAt(b, scroll) - leg.s0) / ((leg.s1 - leg.s0) || 1)
      : (tipAt(b, scroll) - leg.y0) / ((leg.y1 - leg.y0) || 1);
    const w = Math.min(1, 150 / leg.len);
    if (leg.part) return v < 1 ? { p: clamp(v) * leg.part, a: clamp(clamp(v) * leg.part - w), z: clamp(v) * leg.part } : { p: 1, a: 1, z: 1 };
    return { p: clamp(v), a: clamp(v - w), z: clamp(v) };
  }
  return { clamp, ease, lerp, d, length, resample, tangle, coil, loosened, pulled, halves, touch, string, build, tipAt, stageAt, rowAt, inked };
})();
if (typeof module !== 'undefined') module.exports = Line;
