// GRIT youth safety app: the server.
// - Serves the app in ./public
// - POST /api/factcheck asks the AI to explain a post in plain words:
//   typed text, a screenshot, a voice note or a video (factcheck.js).
//   With no API key, the sample posts still have answers written in advance.
// - POST /api/secondthought: a second opinion on a message the young person pastes (secondthought.js).
// - Posts, Talk to someone, the panic alert and the trained adults' dashboard (community.js),
//   kept in a database if DATABASE_URL is set (store.js).
// Run:  npm install   then   npm start   then open http://localhost:3000

import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MODEL, MAX_POST_CHARS, MAX_BODY_BYTES, client, aiAnswer, demoAnswer, findDemo, fixedReply, readMedia } from "./factcheck.js";
import { initCommunity, handle, adultsReady, storeKind } from "./community.js";
import { phoneReady } from "./phone.js";
import { secondThought } from "./secondthought.js";
import { translateReady } from "./translate.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(here, "public");
const PORT = Number(process.env.PORT) || 3000;

// Limits, so a public link can't run up the AI bill.
// Per person: 20 checks an hour. For everyone together: 300 checks a day.
// Change with FACTCHECK_PER_HOUR and FACTCHECK_PER_DAY. Counts reset when the server restarts.
const PER_HOUR = Number(process.env.FACTCHECK_PER_HOUR) || 20;
const PER_DAY = Number(process.env.FACTCHECK_PER_DAY) || 300;
const hits = new Map(); // address -> times of recent checks
let day = { date: "", count: 0 };

function clientAddress(req) {
  // On Render the visitor's address arrives in X-Forwarded-For. It can be faked,
  // which is why the daily total below is the real safety net.
  const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return fwd || req.socket.remoteAddress || "unknown";
}

function allowCheck(req) {
  const today = new Date().toISOString().slice(0, 10);
  if (day.date !== today) day = { date: today, count: 0 };
  if (day.count >= PER_DAY) return "The AI has reached today's limit. Try again tomorrow.";
  const now = Date.now(), addr = clientAddress(req);
  const recent = (hits.get(addr) || []).filter((t) => now - t < 3_600_000);
  if (recent.length >= PER_HOUR) return "You've checked a lot of posts this hour. Try again a bit later.";
  recent.push(now);
  hits.set(addr, recent);
  if (hits.size > 5000) hits.clear(); // keep memory small
  day.count++;
  return "";
}

async function readBody(req, max = 20_000) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > max) throw Object.assign(new Error("too big"), { fixed: "too_big" });
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

const TYPES = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".wav": "audio/wav", ".mp3": "audio/mpeg", ".mp4": "video/mp4",
};

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://x");
    if (url.pathname.startsWith("/api/") && url.pathname !== "/api/factcheck") {
      if (req.method === "GET" && url.pathname === "/api/status") {
        return send(res, 200, { ai: !!client, translate: translateReady(), adults: adultsReady(), storage: storeKind(), panicCall: phoneReady() });
      }
      if (req.method === "GET" && url.pathname === "/api/topics") return send(res, 200, { topics: await readTopics(), sources: await readSources() });
      if (req.method === "POST" && url.pathname === "/api/secondthought") {
        const body = await readBody(req, 20_000);
        const text = String(body.text || "").trim().slice(0, MAX_POST_CHARS);
        if (!text) return send(res, 400, { error: "Paste a message first." });
        const limited = client ? allowCheck(req) : "";
        if (limited) return send(res, 429, { error: limited });
        return send(res, 200, await secondThought(text));
      }
      const answered = await handle(req, res, url, (r, max = 20_000) => readBody(r, max), send);
      if (answered === false) return send(res, 404, { error: "Not found" });
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/factcheck") {
      // Text, and maybe a screenshot, voice note or video (see readMedia in factcheck.js).
      // Anything the AI can't check gets a fixed reply, written in advance in factcheck.js.
      let body, media;
      try {
        body = await readBody(req, MAX_BODY_BYTES);
        media = readMedia(body);
      } catch (err) {
        if (err.fixed) return send(res, 200, fixedReply(err.fixed));
        throw err;
      }
      const post = String(body.text || "").slice(0, MAX_POST_CHARS);
      if (!post.trim() && !media.kind) return send(res, 400, { error: "No post text." });
      let result;
      const limited = client ? allowCheck(req) : "";
      if (limited) {
        result = media.kind ? fixedReply("limited", limited) : { ...(await demoAnswer(post)), note: limited };
      } else if (client) {
        try {
          result = await aiAnswer(post, media);
        } catch (err) {
          console.error("Fact-Check AI call failed:", err.message);
          if (err.fixed) result = fixedReply(err.fixed);
          else if (media.kind) result = fixedReply("cant_check");
          else result = { ...(await demoAnswer(post)), note: "The AI could not answer, so this is the demo answer." };
        }
      } else if (media.kind) {
        // Sample posts with a picture or sound have a demo answer too (matched on their text).
        result = (await findDemo(post)) || fixedReply("no_ai");
      } else {
        result = await demoAnswer(post);
      }
      return send(res, 200, result);
    }

    if (req.method !== "GET") return send(res, 405, { error: "Method not allowed" });
    const urlPath = decodeURIComponent(url.pathname);
    const file = path.normalize(path.join(PUBLIC, urlPath === "/" ? "index.html" : urlPath));
    if (!file.startsWith(PUBLIC + path.sep)) return send(res, 403, { error: "Forbidden" });
    const content = await fs.readFile(file);
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" });
    res.end(content);
  } catch (err) {
    if (err.code === "ENOENT") return send(res, 404, { error: "Not found" });
    if (err.fixed === "too_big") return send(res, 413, { error: "That is too big to send. Try a smaller picture or a shorter text." });
    if (err instanceof SyntaxError) return send(res, 400, { error: "Something went wrong. Try again." });
    console.error(err);
    send(res, 500, { error: "Something went wrong." });
  }
});

// Trusted websites for the Help centre (the same list Fact-Check uses for sources).
async function readSources() {
  try { return JSON.parse(await fs.readFile(path.join(here, "ai", "trusted-sources.json"), "utf8")).sources.map(({ name, url, for: about }) => ({ name, url, for: about || "" })); }
  catch { return []; }
}

// The guides: the topic files in ai/factsheet, shown in the app as well as used by Fact-Check.
async function readTopics() {
  const dir = path.join(here, "ai", "factsheet");
  const names = (await fs.readdir(dir)).filter((n) => n.endsWith(".md") && !n.startsWith("_")).sort();
  return Promise.all(names.map(async (n) => {
    const text = await fs.readFile(path.join(dir, n), "utf8");
    const title = (text.match(/^# (.+)$/m) || [, n])[1].trim();
    const body = text.replace(/^# .+$/m, "").replace(/^(Checked|Written by):.*$/gim, "").trim();
    return { id: n.replace(/\.md$/, ""), title, body };
  }));
}

function send(res, status, obj) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(obj));
}

await initCommunity();
server.listen(PORT, () => {
  console.log(`GRIT starter running at http://localhost:${PORT}`);
  console.log(client ? `Fact-Check: AI on (${MODEL})` : "Fact-Check: no AI key, so only the sample posts have answers");
  console.log(`Shared data: ${storeKind() === "database" ? "database" : "file (data/store.json)"}. Trained adults: ${adultsReady() ? "set" : "not set (add ADULTS)"}`);
});
