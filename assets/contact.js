// Project brief form.
(() => {
  const form = document.querySelector("[data-hire-form]");
  if (!form) return;
  const status = form.querySelector("[data-hire-status]");
  const button = form.querySelector("button[type='submit']");
  const label = button.textContent;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.textContent = "";
    button.disabled = true;
    button.textContent = "Sending…";
    try {
      const response = await fetch("/api/hire", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form).entries()))
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Your brief didn't send. Try again, or message me on WhatsApp.");
      form.reset();
      status.textContent = "Brief sent. Check your inbox for a confirmation email.";
    } catch (error) {
      status.textContent = error instanceof TypeError ? "Your brief didn't send. Check your connection, or message me on WhatsApp." : error.message;
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  });
})();
