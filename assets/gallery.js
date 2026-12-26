// Poster page: filter the wall, and open any design full size.
(() => {
  const wall = document.querySelector("[data-gallery]");
  const box = document.querySelector("[data-lightbox]");
  if (!wall || !box) return;
  const pics = [...wall.querySelectorAll("a")];
  const buttons = [...document.querySelectorAll("[data-filter]")];
  const image = box.querySelector("img");
  const caption = box.querySelector("[data-caption]");
  let open = 0;

  const shown = () => pics.filter((pic) => !pic.hidden);

  buttons.forEach((button) => button.addEventListener("click", () => {
    const { filter } = button.dataset;
    const apply = () => {
      buttons.forEach((other) => other.setAttribute("aria-pressed", String(other === button)));
      pics.forEach((pic) => { pic.hidden = filter !== "all" && pic.dataset.cat !== filter; });
    };
    if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(apply);
    else apply();
  }));

  const show = (index) => {
    const list = shown();
    open = (index + list.length) % list.length;
    const pic = list[open];
    const [width, height] = pic.dataset.size.split("x");
    const { alt } = pic.querySelector("img");
    image.removeAttribute("src");
    Object.assign(image, { width, height, alt, src: pic.href });
    caption.textContent = alt;
  };

  wall.addEventListener("click", (event) => {
    const pic = event.target.closest("a");
    if (!pic || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    show(shown().indexOf(pic));
    box.showModal();
  });
  box.querySelectorAll("[data-step]").forEach((button) => button.addEventListener("click", () => show(open + Number(button.dataset.step))));
  box.querySelector("[data-shut]").addEventListener("click", () => box.close());
  box.addEventListener("click", (event) => { if (event.target === box) box.close(); });
  box.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") show(open - 1);
    if (event.key === "ArrowRight") show(open + 1);
  });
  box.addEventListener("close", () => shown()[open]?.focus({ preventScroll: true }));
})();
