// Drafts the help messages in one language with the AI, for a speaker to check.
//   npm run draft-translations -- zu
// Fills only missing lines in public/data/translations.json, and clears checkedBy,
// so the language is hidden from young people until someone checks it again.
// Also drafts the messages people see after posting (public/data/moderation-rules.json).
// To add a language, add it to "languages" in translations.json first (codes are in translate.js).

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LANGUAGES, draft, translateReady } from "../translate.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const FILE = path.join(root, "public", "data", "translations.json");
const lang = process.argv[2];

const t = JSON.parse(await fs.readFile(FILE, "utf8"));
if (!lang || !t.languages[lang] || !LANGUAGES[lang]) {
  console.log(`Which language? For example: npm run draft-translations -- zu\nIn the file: ${Object.keys(t.languages).join(", ")}`);
  process.exit(1);
}
if (!translateReady()) { console.log("This needs OPENAI_API_KEY in .env."); process.exit(1); }

const rules = JSON.parse(await fs.readFile(path.join(root, "public", "data", "moderation-rules.json"), "utf8"));
const all = [...new Set([...t.strings, ...Object.values(rules.messages)])];
const L = t.languages[lang];
const missing = all.filter((s) => !L.text[s]);
if (!missing.length) { console.log(`${L.name}: nothing missing.`); process.exit(0); }

const out = await draft(lang, missing);
missing.forEach((s, i) => { L.text[s] = out[i]; });
L.checkedBy = ""; L.checkedOn = "";
await fs.writeFile(FILE, JSON.stringify(t, null, 2) + "\n");
console.log(`${L.name}: ${missing.length} lines drafted. Hidden from young people until a speaker checks them and fills in checkedBy.`);
