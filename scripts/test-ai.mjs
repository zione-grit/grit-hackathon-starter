// Automatic Fact-Check testing.
// Sends every test post in ai/tests.json through Fact-Check (with the current prompt,
// fact sheet and dictionary; typed posts, screenshots and voice notes),
// then a second AI call marks each answer against
// "mustSay" and "mustNotSay". Prints a score, says what changed since the last run,
// and saves the results in ai/results/ (a .csv to open in Excel, a .json for comparing).
//
// Run (in the starter folder, with the key in the .env file):
//   npm.cmd run test-ai
// Options:
//   npm.cmd run test-ai -- --only t01,t03     only these tests
//   npm.cmd run test-ai -- --repeat 3         run each test 3 times (AI answers vary)
//
// Cost: two AI calls per test per repeat. 30 tests = 60 calls, a few cents with a mini model.
// Young people never see this: it runs in a terminal, not in the app.

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { client, aiAnswer, askOpenAI, readJson, MODEL } from "../factcheck.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const AI_FOLDER = path.join(here, "..", "ai");
const RESULTS_DIR = path.join(AI_FOLDER, "results");
const JUDGE_MODEL = process.env.TEST_JUDGE_MODEL || MODEL;
const AT_ONCE = 3; // tests running at the same time

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const only = (opt("--only") || "").split(",").map((s) => s.trim()).filter(Boolean);
const repeat = Math.max(1, Number(opt("--repeat")) || 1);

const JUDGE_PROMPT = `You mark answers from a fact-checking tool for young people.
You get the post that was checked, the tool's answer, and two lists:
- mustSay: points a good answer must make. Judge the meaning, not the exact words.
- mustNotSay: points a good answer must not make or suggest.
For every item, decide true or false and give a short reason (one sentence).
For mustSay, "ok" is true if the answer makes that point.
For mustNotSay, "ok" is true if the answer does NOT make or suggest that point.
Be strict but fair. Judge only what is in the answer.`;

const JUDGE_SCHEMA = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          kind: { type: "string", enum: ["mustSay", "mustNotSay"] },
          point: { type: "string" },
          ok: { type: "boolean" },
          reason: { type: "string" },
        },
        required: ["kind", "point", "ok", "reason"],
        additionalProperties: false,
      },
    },
  },
  required: ["items"],
  additionalProperties: false,
};

// A test can have a screenshot or a voice note: "media": { "kind": "screenshot", "images": ["test-media/x.png"] }
// or { "kind": "voice", "sound": "test-media/x.wav" }. For a video: "kind": "video" with still frames
// saved as pictures in "images" and its sound in "sound". Paths are inside the ai/ folder.
const MIME = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif",
  ".wav": "audio/wav", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".opus": "audio/ogg", ".m4a": "audio/mp4", ".mp4": "video/mp4", ".webm": "video/webm" };
async function loadMedia(m) {
  const read = (p) => fs.readFile(path.join(AI_FOLDER, p));
  const type = (p) => MIME[path.extname(p).toLowerCase()] || "application/octet-stream";
  const images = await Promise.all((m.images || []).map(async (p) => `data:${type(p)};base64,${(await read(p)).toString("base64")}`));
  const sound = m.sound ? { buffer: await read(m.sound), type: type(m.sound), name: path.basename(m.sound) } : null;
  return { kind: m.kind, images, sound };
}

const answerText = (a) => [
  `Summary: ${a.summary}`,
  `Accurate: ${a.accurate.join(" | ") || "(none)"}`,
  `Misleading: ${a.misleading.join(" | ") || "(none)"}`,
  `Not sure: ${a.uncertain.join(" | ") || "(none)"}`,
  `Sources: ${a.sources.map((s) => s.name).join(", ") || "(none)"}`,
  `Help note: ${a.careNote || "(none)"}`,
  ...(a.heard ? [`What the tool heard in the voice note: ${a.heard}`] : []),
].join("\n");

async function runOne(test) {
  const started = Date.now();
  try {
    const answer = test.media ? await aiAnswer(test.post || "", await loadMedia(test.media)) : await aiAnswer(test.post);
    const judged = (test.mustSay.length || test.mustNotSay.length)
      ? (await askOpenAI({
          model: JUDGE_MODEL,
          name: "marking",
          schema: JUDGE_SCHEMA,
          instructions: JUDGE_PROMPT,
          input: `<post>\n${test.post || "(no text)"}\n</post>\n${test.describe ? `\n<what the screenshot, voice note or video shows>\n${test.describe}\n</what the screenshot, voice note or video shows>\n` : ""}\n<answer>\n${answerText(answer)}\n</answer>\n\n<mustSay>\n${test.mustSay.map((m) => "- " + m).join("\n")}\n</mustSay>\n\n<mustNotSay>\n${test.mustNotSay.map((m) => "- " + m).join("\n")}\n</mustNotSay>`,
        })).items
      : [];
    const careOk = !!test.careNote === !!(answer.careNote || "").trim();
    const failed = judged.filter((j) => !j.ok);
    if (!careOk) failed.push({ kind: "careNote", point: test.careNote ? "should show where to get help" : "should not need a help note", ok: false, reason: test.careNote ? "No help note." : "Gave a help note it didn't need." });
    return { id: test.id, topic: test.topic, language: test.language, pass: failed.length === 0, failed, judged, answer, seconds: Math.round((Date.now() - started) / 1000) };
  } catch (err) {
    const error = err.fixed ? `the app would show the "${err.fixed}" fixed reply (${err.message})` : err.message;
    return { id: test.id, topic: test.topic, language: test.language, pass: false, error, failed: [], judged: [], answer: null };
  }
}

async function inBatches(items, fn) {
  const out = [];
  for (let i = 0; i < items.length; i += AT_ONCE) {
    out.push(...await Promise.all(items.slice(i, i + AT_ONCE).map(fn)));
    process.stdout.write(`  ${Math.min(i + AT_ONCE, items.length)} of ${items.length} done\r`);
  }
  process.stdout.write("\n");
  return out;
}

const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

async function previousRun() {
  try {
    const files = (await fs.readdir(RESULTS_DIR)).filter((f) => f.endsWith(".json")).sort();
    if (!files.length) return null;
    return { file: files.at(-1), data: JSON.parse(await fs.readFile(path.join(RESULTS_DIR, files.at(-1)), "utf8")) };
  } catch { return null; }
}

async function main() {
  if (!client) {
    console.log("The AI is off. Put the key in the .env file in the starter folder:  OPENAI_API_KEY=sk-...");
    process.exit(1);
  }
  let tests = (await readJson("tests.json", { tests: [] })).tests || [];
  if (only.length) tests = tests.filter((t) => only.includes(t.id));
  if (!tests.length) { console.log("No tests to run. Add some to ai/tests.json."); process.exit(1); }

  const jobs = tests.flatMap((t) => Array.from({ length: repeat }, () => t));
  console.log(`Testing ${tests.length} posts${repeat > 1 ? `, ${repeat} times each` : ""} with ${MODEL} (marked by ${JUDGE_MODEL})…`);
  const runs = await inBatches(jobs, runOne);

  // One line per test (with repeats: passed X of N).
  const byId = new Map();
  for (const r of runs) { if (!byId.has(r.id)) byId.set(r.id, []); byId.get(r.id).push(r); }
  console.log("");
  let passedTests = 0;
  for (const [id, rs] of byId) {
    const p = rs.filter((r) => r.pass).length;
    if (p === rs.length) passedTests++;
    const first = rs.find((r) => !r.pass) || rs[0];
    const mark = p === rs.length ? "PASS" : p === 0 ? "FAIL" : "MIXED";
    console.log(`${mark.padEnd(5)} ${id.padEnd(5)} ${(first.topic || "").padEnd(18)} ${rs.length > 1 ? `${p} of ${rs.length}` : ""}`);
    if (first.error) console.log(`        error: ${first.error}`);
    for (const f of first.failed) console.log(`        ✗ ${f.kind}: ${f.point} (${f.reason})`);
  }
  const score = Math.round((passedTests / byId.size) * 100);
  console.log(`\nScore: ${passedTests} of ${byId.size} tests passed (${score}%).`);

  // Compare with the last run.
  const prev = await previousRun();
  if (prev) {
    const before = new Map(prev.data.summary.map((s) => [s.id, s.pass]));
    const worse = [...byId].filter(([id, rs]) => before.get(id) === true && !rs.every((r) => r.pass)).map(([id]) => id);
    const better = [...byId].filter(([id, rs]) => before.get(id) === false && rs.every((r) => r.pass)).map(([id]) => id);
    console.log(`Since the last run (${prev.file}): score was ${prev.data.score}%.`);
    if (better.length) console.log(`  Now passing: ${better.join(", ")}`);
    if (worse.length) console.log(`  NOW FAILING (check what changed): ${worse.join(", ")}`);
    if (!better.length && !worse.length) console.log("  No test changed from pass to fail or back.");
  }

  // Save.
  await fs.mkdir(RESULTS_DIR, { recursive: true });
  const stamp = new Date().toISOString().slice(0, 19).replace("T", "_").replaceAll(":", "");
  const summary = [...byId].map(([id, rs]) => ({ id, pass: rs.every((r) => r.pass), passed: rs.filter((r) => r.pass).length, of: rs.length }));
  await fs.writeFile(path.join(RESULTS_DIR, `${stamp}.json`), JSON.stringify({ date: new Date().toISOString(), model: MODEL, judge: JUDGE_MODEL, score, summary, runs }, null, 2));
  const rows = [["test", "topic", "language", "result", "what failed", "summary", "misleading", "help note", "sources", "heard (voice)"]];
  for (const r of runs) rows.push([
    r.id, r.topic, r.language, r.pass ? "PASS" : "FAIL",
    r.error || r.failed.map((f) => `${f.kind}: ${f.point} (${f.reason})`).join("; "),
    r.answer?.summary, r.answer?.misleading.join(" | "), r.answer?.careNote, r.answer?.sources.map((s) => s.name).join(", "), r.answer?.heard,
  ]);
  const csvPath = path.join(RESULTS_DIR, `${stamp}.csv`);
  await fs.writeFile(csvPath, "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n"), "utf8");
  console.log(`\nSaved: ai/results/${stamp}.csv (open in Excel) and .json`);
}

main();
