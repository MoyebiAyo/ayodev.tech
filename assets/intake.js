// Full project form: eight short steps, kept as a draft on this device until it's sent.
(() => {
  const form = document.querySelector("[data-intake-form]");
  if (!form) return;

  const steps = Array.from(form.querySelectorAll("[data-step]"));
  const stepItems = Array.from(document.querySelectorAll("[data-step-list] li"));
  const previous = form.querySelector("[data-prev-step]");
  const next = form.querySelector("[data-next-step]");
  const submit = form.querySelector(".submit-intake");
  const status = form.querySelector("[data-intake-status]");
  const storageKey = "ayodev-intake-draft";
  let activeStep = 0;

  const setStep = (index, move = true) => {
    activeStep = Math.max(0, Math.min(index, steps.length - 1));
    steps.forEach((step, stepIndex) => step.classList.toggle("active", stepIndex === activeStep));
    stepItems.forEach((item, itemIndex) => {
      item.classList.toggle("active", itemIndex === activeStep);
      item.classList.toggle("done", itemIndex < activeStep);
    });
    previous.disabled = activeStep === 0;
    next.hidden = activeStep === steps.length - 1;
    submit.hidden = activeStep !== steps.length - 1;
    status.textContent = "";
    if (!move) return;
    // Take the reader to the new heading, without opening a phone's keyboard.
    steps[activeStep].querySelector("h2").focus({ preventScroll: true });
    form.scrollIntoView({ block: "start" });
  };

  const getPayload = () => {
    const payload = {};
    const data = new FormData(form);
    for (const [key, value] of data.entries()) {
      if (key === "website") continue;
      if (payload[key]) {
        payload[key] = Array.isArray(payload[key]) ? [...payload[key], value] : [payload[key], value];
      } else {
        payload[key] = value;
      }
    }
    return payload;
  };

  const saveDraft = () => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(getPayload()));
    } catch {
      // Private windows can refuse storage. The form still works without a draft.
    }
  };

  const restoreDraft = () => {
    let draft;
    try {
      draft = JSON.parse(window.localStorage.getItem(storageKey));
    } catch {
      return;
    }
    if (!draft) return;
    Object.entries(draft).forEach(([key, value]) => {
      const values = Array.isArray(value) ? value : [value];
      values.forEach((item) => {
        const field = form.querySelector(`[name="${CSS.escape(key)}"][value="${CSS.escape(item)}"]`) || form.querySelector(`[name="${CSS.escape(key)}"]`);
        if (!field) return;
        if (field.type === "checkbox" || field.type === "radio") {
          field.checked = true;
        } else {
          field.value = item;
        }
      });
    });
  };

  const validateStep = () => {
    const fields = Array.from(steps[activeStep].querySelectorAll("input, select, textarea"));
    return fields.every((field) => field.reportValidity());
  };

  previous.addEventListener("click", () => setStep(activeStep - 1));
  next.addEventListener("click", () => {
    if (!validateStep()) return;
    saveDraft();
    setStep(activeStep + 1);
  });

  form.addEventListener("input", saveDraft);
  form.addEventListener("change", saveDraft);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    // Enter inside a field moves on. Only the last step sends.
    if (activeStep < steps.length - 1) return next.click();
    if (!validateStep()) return;

    submit.disabled = true;
    status.textContent = "Sending…";

    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...getPayload(), website: form.elements.website.value })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || "Your form didn't send. Try again, or message me on WhatsApp.");
      }
      window.localStorage.removeItem(storageKey);
      form.reset();
      setStep(0);
      status.textContent = "Sent. A confirmation email is on its way to you.";
    } catch (error) {
      status.textContent = error instanceof TypeError ? "Your form didn't send. Check your connection, or message me on WhatsApp." : error.message || "Your form didn't send. Try again, or message me on WhatsApp.";
    } finally {
      submit.disabled = false;
    }
  });

  restoreDraft();
  setStep(0, false);
})();
