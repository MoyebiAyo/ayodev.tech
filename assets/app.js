{
  const root = document.documentElement;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const NS = 'http://www.w3.org/2000/svg';
  const moving = root.classList.contains('move');

  /* ---------- menu ---------- */
  const menu = $('.menu'), sheet = $('#sheet');
  const setMenu = open => {
    sheet.hidden = !open;
    menu.setAttribute('aria-expanded', open);
    menu.textContent = open ? 'Close' : 'Menu';
    document.body.style.overflow = open ? 'hidden' : '';
  };
  menu.addEventListener('click', e => { e.preventDefault(); setMenu(sheet.hidden); });
  menu.addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); setMenu(sheet.hidden); } });
  sheet.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) { setMenu(false); menu.focus(); } });

  /* say which page this is */
  $$('.nav nav a, .sheet nav a').forEach(a => { if (a.pathname === location.pathname) a.setAttribute('aria-current', 'page'); });

  /* ---------- the line ---------- */
  const svg = $('#line'), main = $('main'), pin = $('.pin'), track = $('.track'), stage = $('.stage');
  const hero = $('.hero'), last = $('.last');
  const feats = $$('.feat:not(.pin)'), cards = $$('.more article'), stories = $$('.pict .pane'), notes = $$('.note');
  const picture = pin && pin.querySelector('picture');
  const stageSvg = document.createElementNS(NS, 'svg');
  stageSvg.setAttribute('aria-hidden', 'true');
  if (stage) stage.append(stageSvg);
  const rig = document.createElement('div'); /* the loose pieces of line that travel over pictures */
  rig.className = 'rig';
  rig.setAttribute('aria-hidden', 'true');
  main.append(rig);
  let plan, drawn = [], rows = [], thread, wires = [], wireBox, seen = false;

  const path = (host, cls) => {
    const p = document.createElementNS(NS, 'path');
    if (cls) p.setAttribute('class', cls);
    return host.appendChild(p);
  };
  const piece = (host, cls) => {
    const i = document.createElement('i');
    i.className = cls;
    return host.appendChild(i);
  };

  /* One statement on a page is said word by word, at reading pace. */
  const speech = !moving ? [] : $$('.proof p, .big-ask > p:first-child, .said').map(el => {
    const words = el.textContent.trim().split(/\s+/).map(t => {
      const s = document.createElement('span');
      s.className = 'w';
      s.textContent = t;
      return s;
    });
    el.replaceChildren(...words.flatMap((w, i) => i ? [' ', w] : [w]));
    return { el, words, n: -1 };
  });

  /* The four steps draw their own small pictures. */
  const icons = !moving ? [] : $$('.how svg').map(el => {
    const lines = [...el.children];
    lines.forEach(l => l.setAttribute('pathLength', 1));
    return { el, lines, p: -1 };
  });

  /* A tangle at the top of a page is pulled straight by scrolling, like the one on the homepage. */
  const knot = moving && $('.art[data-pull] path');
  let pull = null, pulledTo = 0;
  if (knot) {
    const loose = knot.getAttribute('d').slice(1).split('L').map(p => p.split(' ').map(Number));
    const x = loose[loose.length - 1][0], taut = Line.resample([[x, -10], [x, 214]], loose.length);
    pull = t => {
      if (t === pulledTo) return;
      pulledTo = t;
      knot.setAttribute('d', Line.d(t > 0 ? Line.pulled(loose, taut, t) : loose));
    };
  }

  /* Boxes in main's own pixels, or in the stage's when relative to it. */
  function boxOf(el, base) {
    const r = el.getBoundingClientRect(), b = base.getBoundingClientRect();
    return { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height };
  }

  /* Cards that sit side by side are uncovered together, one row at a time. */
  function measureRows(W, wide) {
    const out = [];
    for (const el of cards) {
      const pane = el.querySelector('.pane'), b = boxOf(pane, main), now = out[out.length - 1];
      if (now && Math.abs(now.top - b.y) < 4) {
        now.x1 = b.x + b.w + 7;
        now.bot = Math.max(now.bot, b.y + b.h);
        now.els.push(el);
        now.panes.push(pane);
      } else out.push({ top: b.y, bot: b.y + b.h, x0: b.x - 7, x1: b.x + b.w + 7, els: [el], panes: [pane] });
    }
    out.forEach((r, i) => {
      const end = r.els[r.els.length - 1];
      r.kind = i % 2 ? 'open' : 'sweep';
      if (!wide || i === out.length - 1) {
        r.pill = boxOf(end.querySelector('.btn'), main);
        r.exit = wide ? r.pill.x + r.pill.w - 34 : W - 48;
      } else r.exit = boxOf(end.querySelector('.pane'), main).x - 16; /* down between two cards */
      r.enter = r.exit;
    });
    stories.forEach((pane, i) => {
      const b = boxOf(pane, main), x = b.x + b.w / 2;
      out.push({ solo: true, kind: i % 2 ? 'open' : 'sweep', top: b.y, bot: b.y + b.h, x0: b.x - 7, x1: b.x + b.w + 7, enter: x, exit: x, els: [], panes: [pane] });
    });
    return out;
  }

  /* The string of notes, in its own pixels, because it slides. */
  const cord = $('.cord'), row = $('.notes'), cordSvg = $('.thread');
  let at = [];
  function measureString() {
    if (!cord) return null;
    const list = notes.map(el => ({ ...boxOf(el, row), tilt: parseFloat(el.style.getPropertyValue('--tilt')) || 0 }));
    at = list.map(n => n.x + n.w / 2);
    return { notes: list, W: row.getBoundingClientRect().width, top: boxOf(row, main).y + Math.min(...list.map(n => n.y)) };
  }

  function measure() {
    const W = main.clientWidth, wide = matchMedia('(min-width:768px)').matches;
    const pinned = moving && pin && getComputedStyle(stage).position === 'sticky';
    const vh = innerHeight;
    const h = hero && boxOf(hero, main), first = feats[0] && boxOf(feats[0].querySelector('.shot'), main);
    const lane = wide && first ? first.x + first.w - 100 : W - 48;
    const end = last && boxOf(last, main);
    const list = feats.map(f => ({ frame: boxOf(f.querySelector('.shot'), main), pill: boxOf(f.querySelector('.btn'), main) }));
    let pinBox = null;
    if (pinned) {
      const p = boxOf(track, main);
      pinBox = { top: p.y, h: p.h, stage: stage.offsetHeight, stick: parseFloat(getComputedStyle(stage).top) || 0, frame: boxOf(pin.querySelector('.shot'), stage), pill: boxOf(pin.querySelector('.btn'), stage) };
    } else if (pin) {
      list.unshift({ frame: boxOf(pin.querySelector('.shot'), main), pill: boxOf(pin.querySelector('.btn'), main) });
    }
    return {
      W, vh, lane, pad: 7, rFrame: 19, tip: .62,
      hero: hero && { ...boxOf($('.hero .knot'), main), bottom: h.y + h.h },
      pin: pinBox, feats: list, rows: measureRows(W, wide), string: measureString(),
      end: end && { knot: boxOf($('.ask .knot'), main), pill: end, lane: wide ? end.x + end.w - (W < 1024 ? 34 : 60) : W - 48 },
      max: root.scrollHeight - innerHeight
    };
  }

  let lead = moving && !hero ? 0 : 1;
  function layout() {
    plan = Line.build(measure());
    plan.lead = lead;
    svg.replaceChildren();
    if (cordSvg) cordSvg.replaceChildren();
    stageSvg.replaceChildren();
    rig.replaceChildren();
    $$('.cover').forEach(c => c.remove());
    thread = plan.hero && path(svg);
    if (thread && moving && !seen) thread.style.visibility = 'hidden';
    drawn = plan.legs.map(leg => {
      const host = leg.on === 'stage' ? stageSvg : leg.on === 'string' ? cordSvg : svg, d = Line.d(leg.pts);
      const base = path(host), nib = path(host, 'nib');
      base.setAttribute('d', d);
      nib.setAttribute('d', d);
      return { leg, base, nib, last: -1 };
    });
    rows = !moving ? [] : plan.rows.map(r => {
      const open = r.kind === 'open';
      return {
        r, last: -1,
        rods: (open ? [0, 1] : [0]).map(() => piece(rig, 'rod')),
        vein: open && !r.solo ? piece(rig, 'vein') : null,
        covers: r.panes.map(p => open ? [piece(p, 'cover up'), piece(p, 'cover low')] : [piece(p, 'cover')])
      };
    });
    if (pin) {
      wireBox = pin.querySelector(matchMedia('(min-width:768px)').matches ? '.wide' : '.slim');
      wires = [...wireBox.children];
    }
    speech.forEach(s => { s.box = boxOf(s.el, main); });
    icons.forEach((s, i) => {
      s.row = boxOf(s.el, main).y;
      s.i = i && Math.abs(icons[i - 1].row - s.row) < 4 ? icons[i - 1].i + 1 : 0;
      s.y = s.row + 80 * s.i; /* side by side, they take turns */
    });
    root.classList.add('drawn');
    draw(true);
  }

  /* Show only the stretch of a path between a and z (0 to 1). */
  function cut(el, len, a, z) {
    if (z - a <= 0) { el.style.visibility = 'hidden'; return; }
    el.style.visibility = 'visible';
    el.setAttribute('stroke-dasharray', ((z - a) * len).toFixed(1) + ' ' + (len * 2 + 10).toFixed(0));
    el.setAttribute('stroke-dashoffset', (-a * len).toFixed(1));
  }

  /* One row: the line spreads across it and uncovers the pictures as it goes. */
  function drawRow(o, tip, force) {
    const s = Line.rowAt(o.r, tip);
    if (!force && s.key === o.last) return;
    o.last = s.key;
    o.rods.forEach((el, i) => {
      const e = s.edges[i], w = e.b - e.a;
      el.style.visibility = w > 1 ? 'visible' : 'hidden';
      if (w > 1) el.style.transform = `translate(${e.a.toFixed(1)}px,${(e.y - 1.5).toFixed(1)}px) scaleX(${(w / 100).toFixed(4)})`;
    });
    if (o.vein) {
      o.vein.style.visibility = s.vein > 1 ? 'visible' : 'hidden';
      if (s.vein > 1) o.vein.style.transform = `translate(${(o.r.enter - 1.5).toFixed(1)}px,${o.r.top.toFixed(1)}px) scaleY(${(s.vein / 100).toFixed(4)})`;
    }
    for (const set of o.covers) set.forEach((el, i) => {
      el.style.visibility = s.run < 1 ? 'visible' : 'hidden';
      if (s.run < 1) el.style.transform = `translateY(${((set.length > 1 && !i ? -1 : 1) * s.run * 100).toFixed(2)}%)`;
    });
  }

  /* A note takes its place once the pen has passed it and it has slid into view. */
  let waiting = notes.length, whole = false; /* whole: someone slid it, so all of it is there at once */
  function hang(tip) {
    if (!waiting) return;
    const edge = cord.scrollLeft + plan.m.W * .94;
    waiting = 0;
    notes.forEach((el, i) => {
      if (el.classList.contains('hung')) return;
      if ((whole || tip >= plan.hung[i]) && at[i] < edge) el.classList.add('hung'); else waiting++;
    });
  }

  /* Sliding the string: a finger does it alone, a mouse can drag it, and there are two
     arrows. The papers lean back a little as they travel, then hang straight again. */
  if (cord) {
    const slide = $('.slide'), [prev, next] = slide.querySelectorAll('button');
    let was = 0, rest = 0, busy = false;
    const ends = () => {
      const max = cord.scrollWidth - cord.clientWidth;
      slide.hidden = max < 8;
      prev.disabled = cord.scrollLeft < 8;
      next.disabled = cord.scrollLeft > max - 8;
    };
    const slid = () => {
      busy = false;
      const x = cord.scrollLeft, by = x - was;
      was = x;
      ends();
      if (!moving) return;
      if (x > 8 && !whole) { whole = true; draw(true); }
      hang(Line.tipAt(plan, scrollY));
      row.style.setProperty('--lean', Line.clamp(by * .28, -6, 6).toFixed(2) + 'deg');
      clearTimeout(rest);
      rest = setTimeout(() => row.style.setProperty('--lean', '0deg'), 90);
    };
    cord.addEventListener('scroll', () => { if (!busy) { busy = true; requestAnimationFrame(slid); } }, { passive: true });
    const go = way => {
      const max = cord.scrollWidth - cord.clientWidth;
      const stops = at.map(x => Line.clamp(x - cord.clientWidth / 2, 0, max));
      const to = way > 0 ? stops.find(x => x > cord.scrollLeft + 12) : stops.filter(x => x < cord.scrollLeft - 12).pop();
      cord.scrollTo({ left: to ?? (way > 0 ? max : 0), behavior: moving ? 'smooth' : 'auto' });
    };
    prev.addEventListener('click', () => go(-1));
    next.addEventListener('click', () => go(1));
    let from = null;
    cord.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button === 0) from = { x: e.clientX, left: cord.scrollLeft, held: false };
    });
    addEventListener('pointermove', e => {
      if (!from) return;
      const by = e.clientX - from.x;
      if (!from.held && Math.abs(by) < 5) return;
      from.held = true;
      cord.classList.add('held');
      cord.scrollLeft = from.left - by;
    });
    const drop = () => { from = null; cord.classList.remove('held'); };
    addEventListener('pointerup', drop);
    addEventListener('pointercancel', drop);
    ends();
    addEventListener('resize', ends);
  }

  let lastT = -1, letting = false;
  function draw(force) {
    const y = scrollY, still = !moving;
    if (y > 40 && lead < 1) lead = plan.lead = 1; /* a reader who is already moving never waits */
    /* the thread is pulled straight as the first screen leaves */
    const t = still ? 0 : Line.clamp(y / (plan.m.vh * .62));
    if (thread && !letting && (force || t !== lastT)) {
      const { loose, taut } = plan.hero;
      const pts = t <= 0 ? loose : t >= 1 ? [taut[0], taut[taut.length - 1]] : Line.pulled(loose, taut, t);
      thread.setAttribute('d', Line.d(pts));
    }
    if (pull) pull(Line.clamp(y / (plan.m.vh * .34)));
    lastT = t;
    for (const o of drawn) {
      const k = still || whole && o.leg.on === 'string' ? { p: 1, a: 1, z: 1 } : Line.inked(plan, o.leg, y), key = k.a + k.z;
      if (!force && key === o.last) continue;
      o.last = key;
      cut(o.base, o.leg.len, 0, k.p);
      cut(o.nib, o.leg.len, k.a, k.z);
    }
    if (still) return;

    const tip = Line.tipAt(plan, y);
    if (plan.m.pin) {
      const s = Line.stageAt(plan, y), { wire, fill, press } = plan.hero, n = wires.length;
      const q = Line.clamp((s - wire[0]) / (wire[1] - wire[0]));
      const f = Line.ease(Line.clamp((s - fill[0]) / (fill[1] - fill[0])));
      wireBox.style.opacity = q > 0 ? 1 - f : 0;
      if (q !== wires.q) wires.forEach((el, i) => {
        const p = Line.clamp((q * 1.35 - i / n) / .35);
        el.style.strokeDasharray = p + ' 2';
        el.style.visibility = p > 0 ? 'visible' : 'hidden';
      });
      wires.q = q;
      picture.style.opacity = f;
      pin.querySelector('.btn').classList.toggle('on', s >= press);
    }
    const list = plan.m.pin || !pin ? feats : [pin, ...feats];
    list.forEach((el, i) => el.querySelector('.btn').classList.toggle('on', tip >= plan.presses[i]));
    for (const o of rows) {
      drawRow(o, tip, force);
      const { els, press, bot } = o.r;
      els.forEach((el, i) => el.querySelector('.btn').classList.toggle('on', tip >= (i === els.length - 1 ? press : bot + 20)));
    }
    for (const s of speech) {
      const n = Math.round(Line.clamp((tip - s.box.y) / (s.box.h + 30)) * s.words.length);
      if (n === s.n) continue;
      s.n = n;
      s.words.forEach((w, i) => w.classList.toggle('lit', i < n));
    }
    for (const s of icons) {
      const p = Line.clamp((tip - s.y) / 130);
      if (p === s.p) continue;
      s.p = p;
      s.lines.forEach(l => { l.style.strokeDasharray = p + ' 2'; l.style.visibility = p > 0 ? 'visible' : 'hidden'; });
      s.el.classList.toggle('done', p >= 1);
    }
    /* a note stays on the line once it's there */
    hang(tip);
    if (last) last.classList.toggle('on', tip >= plan.endPress);
  }

  /* Rules between rows draw themselves the first time they are seen. */
  if (moving && 'IntersectionObserver' in window) {
    root.classList.add('ruled');
    const eye = new IntersectionObserver(list => list.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); eye.unobserve(e.target); }
    }), { rootMargin: '0px 0px -10% 0px' });
    $$('.rows article, .ways li, .path li, .read li, .prices article, .faq details').forEach(el => eye.observe(el));
  }

  /* First sight only. The homepage thread draws itself, then waits to be pulled.
     Other pages have no thread, so the line runs down to where the reader is. */
  function intro() {
    if (seen) return;
    seen = true;
    size = '';
    again(); /* the letters have arrived, so measure once more */
    if (!moving) return;
    if (!hero) return requestAnimationFrame(arrive);
    if (scrollY > 40 || !thread.animate) return;
    const l = Line.length(plan.hero.loose);
    const a = thread.animate(
      [{ strokeDasharray: '0 ' + l, strokeOpacity: 0 }, { strokeDasharray: l * .06 + ' ' + l, strokeOpacity: 1, offset: .08 }, { strokeDasharray: l + ' ' + l, strokeOpacity: 1 }],
      { duration: 1900, easing: 'cubic-bezier(.5,0,.2,1)' });
    addEventListener('scroll', () => a.finish(), { once: true, passive: true });
  }

  /* The opening: the line winds into the logo, then lets go. Here it loosens into the
     thread on the first screen. On other pages the logo goes to its place in the header,
     which the stylesheet does alone. The clock is the animation's own, so a script that
     arrives late joins in or stays out, and never holds the page up. */
  const HAND = 560, cover = $('.open');
  const age = () => {
    const a = root.classList.contains('opening') && cover && cover.getAnimations && cover.getAnimations()[0];
    return a ? +a.currentTime || 0 : Infinity;
  };
  function unwind() {
    if (age() > HAND + 120 || scrollY > 0) return intro();
    seen = true;
    size = '';
    again();
    const b = boxOf(cover.querySelector('svg'), main), coil = Line.coil(b.x + b.w / 2, b.y + b.h / 2, b.w / 520);
    let from = 0;
    const step = now => {
      from ||= now;
      const t = scrollY > 0 ? 1 : Math.min(1, (now - from) / 440);
      letting = t < 1;
      if (!letting) return draw(true);
      thread.setAttribute('d', Line.d(Line.loosened(coil, plan.hero.raw, t)));
      requestAnimationFrame(step);
    };
    root.classList.add('unwind');
    step(performance.now());
  }
  function begin() {
    const t = age(), fonts = document.fonts && document.fonts.ready;
    if (t < HAND) {
      setTimeout(hero ? unwind : intro, HAND - t);
      if (fonts) fonts.then(() => { size = ''; again(); });
    } else {
      setTimeout(intro, 1500);
      if (fonts) fonts.then(intro);
    }
  }

  let began = 0;
  function arrive(now) {
    if (lead === 1) return;
    began ||= now;
    const t = Math.min(1, (now - began) / 1500);
    lead = plan.lead = 1 - (1 - t) ** 3;
    draw();
    if (t < 1) requestAnimationFrame(arrive);
  }

  let queued = false, size = '';
  addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; draw(); });
  }, { passive: true });

  /* Measure again when the page changes size, not when a phone's address bar slides away. */
  const again = () => {
    const now = main.clientWidth + 'x' + main.offsetHeight;
    if (now !== size) { size = now; layout(); }
  };
  again();
  begin();
  const watch = new ResizeObserver(again);
  watch.observe(main);
}
