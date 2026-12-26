// Header (hides on the way down, returns on the way up) and the phone menu.
(() => {
  const nav = document.querySelector("[data-site-nav]");
  const panel = document.querySelector("[data-menu-panel]");
  if (!nav || !panel) return;

  const toggle = nav.querySelector("[data-menu-toggle]");
  const close = panel.querySelector("[data-menu-close]");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let last = window.scrollY;

  // Mark where we are: case studies belong to Work, service pages to Services.
  const here = location.pathname;
  const parent = here.startsWith("/projects/") ? "/work/" : document.body.dataset.section || here;
  document.querySelectorAll(".nav-links a, .menu-main a").forEach((link) => {
    if (link.getAttribute("href") === parent) link.setAttribute("aria-current", parent === here ? "page" : "true");
  });

  window.addEventListener("scroll", () => {
    const y = window.scrollY;
    if (Math.abs(y - last) < 6) return;
    nav.classList.toggle("is-hidden", y > last && y > 80);
    nav.classList.toggle("is-solid", y > 80);
    last = y;
  }, { passive: true });
  nav.addEventListener("focusin", () => nav.classList.remove("is-hidden"));

  const slide = (frames, ms) =>
    panel.animate({ clipPath: frames }, { duration: still.matches ? 0 : ms, easing: "cubic-bezier(.32,.72,0,1)" });
  const SHUT = "inset(0 0 100% 0)", OPEN = "inset(0 0 0 0)";

  const openMenu = () => {
    panel.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    document.documentElement.classList.add("menu-open");
    slide([SHUT, OPEN], 420);
    close.focus({ preventScroll: true });
  };

  const closeMenu = (refocus = true) => {
    if (panel.hidden) return;
    toggle.setAttribute("aria-expanded", "false");
    document.documentElement.classList.remove("menu-open");
    const done = () => { panel.hidden = true; };
    if (still.matches) done();
    else slide([OPEN, SHUT], 260).finished.then(done, done);
    if (refocus) toggle.focus({ preventScroll: true });
  };

  toggle.addEventListener("click", openMenu);
  close.addEventListener("click", () => closeMenu());
  panel.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => closeMenu(false)));
  panel.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenu();
    if (event.key !== "Tab") return;
    const items = [...panel.querySelectorAll("a, button")];
    const edge = event.shiftKey ? items[0] : items[items.length - 1];
    if (document.activeElement === edge) {
      event.preventDefault();
      (event.shiftKey ? items[items.length - 1] : items[0]).focus();
    }
  });
})();
