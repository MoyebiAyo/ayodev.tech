const OWNER_EMAIL = "me@ayodev.tech";
const FROM_EMAIL = "Ayodele <admin@ayodev.tech>";
const { detailRow, detailTable, messageBlock, renderEmail } = require("./email-template");

const escapeHtml = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

const sendEmail = async (payload) => {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "User-Agent": "ayodev-tech/1.0"
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(details || "Resend rejected the email request.");
  }

  return response.json();
};

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  if (!process.env.RESEND_API_KEY) {
    return res.status(500).json({ error: "Email service is not configured." });
  }

  const { name, email, package: selectedPackage, message, website } = req.body || {};

  if (website) {
    return res.status(200).json({ ok: true });
  }

  const cleanName = String(name || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanPackage = String(selectedPackage || "").trim();
  const cleanMessage = String(message || "").trim();

  if (!cleanName || !isEmail(cleanEmail) || !cleanPackage || !cleanMessage) {
    return res.status(400).json({ error: "Please fill in every field with a valid email address." });
  }

  const safeName = escapeHtml(cleanName);
  const safeEmail = escapeHtml(cleanEmail);
  const safePackage = escapeHtml(cleanPackage);
  const safeMessage = escapeHtml(cleanMessage).replace(/\n/g, "<br />");

  const ownerHtml = renderEmail({
    eyebrow: "New project brief",
    title: "A new hire request just came in.",
    lead: `${safeName} is interested in the ${safePackage} package.`,
    children: `
      ${detailTable(`
        ${detailRow("Name", safeName)}
        ${detailRow("Email", safeEmail)}
        ${detailRow("Package", safePackage)}
      `)}
      ${messageBlock(`<strong style="display:block;margin-bottom:8px;color:#272523;">Project details</strong>${safeMessage}`)}
    `
  });

  const confirmationHtml = renderEmail({
    eyebrow: "Brief received",
    title: `Thanks for reaching out, ${safeName}.`,
    lead: `I received your project brief for the <strong>${safePackage}</strong> package and will review it carefully.`,
    children: messageBlock(`<strong style="display:block;margin-bottom:8px;color:#272523;">Your message</strong>${safeMessage}`),
    footer: "I will reply with the next best step. Ayodev.tech"
  });

  try {
    await Promise.all([
      sendEmail({
        from: FROM_EMAIL,
        to: [OWNER_EMAIL],
        reply_to: cleanEmail,
        subject: `New hire request: ${cleanPackage}`,
        html: ownerHtml,
        text: `Name: ${cleanName}\nEmail: ${cleanEmail}\nPackage: ${cleanPackage}\n\n${cleanMessage}`
      }),
      sendEmail({
        from: FROM_EMAIL,
        to: [cleanEmail],
        reply_to: OWNER_EMAIL,
        subject: "Your ayodev.tech project brief was received",
        html: confirmationHtml,
        text: `Thanks for reaching out, ${cleanName}.\n\nI received your project brief for the ${cleanPackage} package and will reply with the next best step.\n\nYour message:\n${cleanMessage}`
      })
    ]);

    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error(error);
    return res.status(502).json({ error: "Unable to send email right now. Please try WhatsApp instead." });
  }
};
