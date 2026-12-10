// The panic button rings GRIT's phone and sends the location by text message (SMS).
// It uses Twilio (twilio.com), a phone service. No extra package: the server calls Twilio directly.
//
// Settings (in the hosting settings, never in the code):
//   TWILIO_ACCOUNT_SID  from the Twilio console
//   TWILIO_AUTH_TOKEN   from the Twilio console
//   TWILIO_FROM         the Twilio phone number that calls, like +12025550123
//   PANIC_CALL_TO       GRIT's phone(s), like +27821234567. Several numbers: separate with commas; all ring at once.
// PHONE_FAKE=1 pretends to call and text, for tests (nothing is sent).
// Without these settings the panic button still works: trained adults see it on their page.

const SID = process.env.TWILIO_ACCOUNT_SID || "";
const TOKEN = process.env.TWILIO_AUTH_TOKEN || "";
const FROM = process.env.TWILIO_FROM || "";
const TO = String(process.env.PANIC_CALL_TO || "").split(",").map((x) => x.trim()).filter((x) => /^\+\d{8,15}$/.test(x));
const FAKE = process.env.PHONE_FAKE === "1";

export const phoneReady = () => TO.length > 0 && (FAKE || (SID && TOKEN && FROM));
export const sent = []; // what PHONE_FAKE pretended to send, for tests

const xml = (s) => String(s).replace(/[<>&"']/g, (ch) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[ch]);

async function twilio(what, form) {
  if (FAKE) { sent.push({ what, ...form }); return; }
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${SID}/${what}.json`, {
    method: "POST",
    headers: { Authorization: "Basic " + Buffer.from(`${SID}:${TOKEN}`).toString("base64"), "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(form),
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) {
    const data = await r.json().catch(() => ({}));
    throw new Error(`Twilio ${r.status}: ${data.message || "error"}`);
  }
}

// Ring every GRIT phone at once. The person answering hears a short message, said twice.
// The young person doesn't have to talk: the call comes from the app, not from their phone.
export async function ringGrit(name) {
  const words = `Safe Space panic alert. ${name} pressed the panic button. Check your text messages for their location, and open the trained adults page now.`;
  const twiml = `<Response><Say>${xml(words)}</Say><Pause length="1"/><Say>${xml(words)}</Say></Response>`;
  const results = await Promise.allSettled(TO.map((to) => twilio("Calls", { To: to, From: FROM, Twiml: twiml })));
  return summary(results, "Called");
}

// Text every GRIT phone.
export async function textGrit(body) {
  const results = await Promise.allSettled(TO.map((to) => twilio("Messages", { To: to, From: FROM, Body: body.slice(0, 600) })));
  return summary(results, "Texted");
}

// "Called 2 GRIT phones" or "Call failed: …", for the request's history. Never the numbers themselves.
function summary(results, verb) {
  const ok = results.filter((r) => r.status === "fulfilled").length;
  const failed = results.filter((r) => r.status === "rejected").map((r) => r.reason.message);
  failed.forEach((m) => console.error(`${verb === "Called" ? "Panic call" : "Panic text"} failed:`, m));
  return ok
    ? `${verb} ${ok} GRIT phone${ok === 1 ? "" : "s"}${failed.length ? ` (${failed.length} failed)` : ""}`
    : `${verb === "Called" ? "Call" : "Text"} failed: ${failed[0] || "no phone set"}`;
}
