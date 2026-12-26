const still = window.matchMedia("(prefers-reduced-motion: reduce)");

// The old one-page site used these addresses.
if (location.pathname === "/") {
  const moved = { "#pricing": "/services/#prices", "#services": "/services/", "#about": "/about/", "#hire": "/contact/" }[location.hash];
  if (moved) location.replace(moved);
}

// Depth: posters, notes and portrait drift with the pointer, laptops straighten and the poster wall slides with the scroll.
(() => {
  const scene = document.querySelector("[data-scene]");
  if (still.matches) return;
  const layers = [...document.querySelectorAll("[data-scene] [data-depth]")].map((el) => ({ el, depth: Number(el.dataset.depth) }));
  const tilts = [...document.querySelectorAll("[data-tilt]")];
  const rows = [...document.querySelectorAll("[data-wall]")];
  if (!layers.length && !tilts.length && !rows.length) return;
  let tx = 0, ty = 0, x = 0, y = 0, running = false;

  const seen = (el) => {
    const box = el.getBoundingClientRect();
    return box.bottom < -200 || box.top > innerHeight + 200 ? null : 1 - (box.top + box.height) / (innerHeight + box.height);
  };

  const frame = () => {
    x += (tx - x) * 0.09; y += (ty - y) * 0.09;
    const lift = Math.max(0, scrollY);
    if (lift < innerHeight * 1.2) layers.forEach(({ el, depth }) => {
      el.style.setProperty("--px", `${(-x * depth).toFixed(2)}px`);
      el.style.setProperty("--py", `${(-y * depth * 0.7 - lift * Math.max(0, depth) * 0.006).toFixed(2)}px`);
    });
    tilts.forEach((el) => {
      const t = seen(el.parentElement);
      if (t !== null) el.style.setProperty("--t", Math.min(1, Math.max(0, t * 1.5)).toFixed(4));
    });
    rows.forEach((el, i) => {
      const t = seen(el.parentElement);
      if (t === null) return;
      const spare = el.scrollWidth - innerWidth;
      el.style.setProperty("--wx", `${(-spare * (i % 2 ? 0.9 - t * 0.8 : 0.1 + t * 0.8)).toFixed(1)}px`);
    });
    if (Math.abs(tx - x) + Math.abs(ty - y) > 0.002) requestAnimationFrame(frame);
    else running = false;
  };
  const wake = () => { if (!running) { running = true; requestAnimationFrame(frame); } };

  scene?.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    tx = (event.clientX / innerWidth) * 2 - 1;
    ty = (event.clientY / innerHeight) * 2 - 1;
    wake();
  }, { passive: true });
  scene?.addEventListener("pointerleave", () => { tx = ty = 0; wake(); });
  window.addEventListener("scroll", wake, { passive: true });
  window.addEventListener("resize", wake);
  window.addEventListener("load", wake);
  wake();
})();

// Reviews are loose paper: pick one up and move it.
(() => {
  const desk = document.querySelector("[data-desk]");
  if (!desk) return;
  let top = 1;
  desk.querySelectorAll(".slip").forEach((slip) => {
    let dx = 0, dy = 0, start = null;
    slip.addEventListener("pointerdown", (event) => {
      if (event.button) return;
      start = { x: event.clientX - dx, y: event.clientY - dy };
      slip.setPointerCapture(event.pointerId);
      slip.classList.add("is-held");
      slip.style.zIndex = ++top;
    });
    slip.addEventListener("pointermove", (event) => {
      if (!start) return;
      dx = event.clientX - start.x;
      dy = event.clientY - start.y;
      slip.style.setProperty("--dx", `${dx}px`);
      slip.style.setProperty("--dy", `${dy}px`);
    });
    const drop = () => { start = null; slip.classList.remove("is-held"); };
    slip.addEventListener("pointerup", drop);
    slip.addEventListener("pointercancel", drop);
  });
})();
