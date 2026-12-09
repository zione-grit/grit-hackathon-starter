// Languages: the app's words translated by AI into South African languages.
// Every translation is saved (in the database, or data/store.json), so each sentence is
// translated only once for everyone. Each one is marked reviewed: false, so young people
// who speak the language can check and correct them later.
// Posts and messages written by young people are never translated.

import { client, askOpenAI } from "./factcheck.js";
import * as store from "./store.js";

export const LANGUAGES = {
  zu: "isiZulu", xh: "isiXhosa", st: "Sesotho", tn: "Setswana", nso: "Sepedi",
  af: "Afrikaans", ts: "Xitsonga", ve: "Tshivenda", ss: "siSwati", nr: "isiNdebele",
};

const FAKE = process.env.TRANSLATE_FAKE === "1"; // for testing without an AI key
export const translateReady = () => !!client || FAKE;

const MAX_NEW_PER_DAY = Number(process.env.TRANSLATE_PER_DAY) || 3000; // new sentences sent to the AI
let day = { date: "", count: 0 };
const cache = new Map(); // lang -> { id, strings: { english: { text, reviewed, at } } }

async function book(lang) {
  if (!cache.has(lang)) cache.set(lang, (await store.get("translations", lang)) || { id: lang, strings: {} });
  return cache.get(lang);
}

const instructions = (language) => `You translate the words of a safety app for young people in South Africa (13 to 19) from English into ${language}.
Use the everyday ${language} that young people speak, warm and simple, not formal or old-fashioned.
Keep the meaning exact: this is a safety app, so help, danger and privacy messages must stay clear.
Keep these as they are: phone numbers, links, app and organisation names (Instagram, TikTok, Facebook, WhatsApp, Childline, GRIT, SAPS, Africa Check, StopNCII), and symbols like ·, →, +, …
If a word has no common ${language} word, keep the English word.
Return exactly one translation for each item, in the same order.`;

const SCHEMA = {
  type: "object",
  properties: { translations: { type: "array", items: { type: "string" } } },
  required: ["translations"],
  additionalProperties: false,
};

async function aiTranslate(lang, texts) {
  if (FAKE) return texts.map((t) => `[${lang}] ${t}`);
  const r = await askOpenAI({
    instructions: instructions(LANGUAGES[lang]),
    input: JSON.stringify({ items: texts }),
    name: "translations",
    schema: SCHEMA,
  });
  if (!Array.isArray(r.translations) || r.translations.length !== texts.length) throw new Error("translation count mismatch");
  return r.translations.map((t) => String(t));
}

// texts: English strings. Returns the same number of strings, translated where possible.
export async function translate(lang, texts) {
  const b = await book(lang);
  const missing = [...new Set(texts.filter((t) => !b.strings[t]))];
  if (missing.length) {
    const today = new Date().toISOString().slice(0, 10);
    if (day.date !== today) day = { date: today, count: 0 };
    if (day.count + missing.length > MAX_NEW_PER_DAY) throw Object.assign(new Error("daily limit"), { status: 429 });
    day.count += missing.length;
    for (let i = 0; i < missing.length; i += 40) {
      const part = missing.slice(i, i + 40);
      const out = await aiTranslate(lang, part);
      const at = new Date().toISOString();
      part.forEach((t, j) => { b.strings[t] = { text: out[j], reviewed: false, at }; });
    }
    await store.put("translations", b);
  }
  return texts.map((t) => b.strings[t]?.text ?? t);
}
