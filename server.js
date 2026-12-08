// GRIT hackathon starter: a tiny server for the prototype.
// - Serves the app in ./public
// - POST /api/factcheck asks the AI to explain a post in plain words.
//   The AI part (prompt, fact sheet, dictionary, OpenAI call) is in factcheck.js.
//   With no API key (or no internet) it returns the demo answers from sample-data.json.
// Run:  npm install   then   npm start   then open http://localhost:3000

import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MODEL, MAX_POST_CHARS, client, aiAnswer, demoAnswer } from "./factcheck.js";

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
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > max) throw new Error("too big");
  }
  return JSON.parse(body || "{}");
}

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "POST" && req.url === "/api/factcheck") {
      const { text } = await readBody(req);
      const post = String(text || "").slice(0, MAX_POST_CHARS);
      if (!post.trim()) return send(res, 400, { error: "No post text." });
      let result;
      const limited = client ? allowCheck(req) : "";
      if (limited) {
        result = { ...(await demoAnswer(post)), note: limited };
      } else if (client) {
        try {
          result = await aiAnswer(post);
        } catch (err) {
          console.error("Fact-Check AI call failed, using demo answer:", err.message);
          result = { ...(await demoAnswer(post)), note: "The AI could not answer, so this is the demo answer." };
        }
      } else {
        result = await demoAnswer(post);
      }
      return send(res, 200, result);
    }

    if (req.method !== "GET") return send(res, 405, { error: "Method not allowed" });
    const urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const file = path.normalize(path.join(PUBLIC, urlPath === "/" ? "index.html" : urlPath));
    if (!file.startsWith(PUBLIC)) return send(res, 403, { error: "Forbidden" });
    const content = await fs.readFile(file);
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
    res.end(content);
  } catch (err) {
    if (err.code === "ENOENT") return send(res, 404, { error: "Not found" });
    console.error(err);
    send(res, 500, { error: "Something went wrong." });
  }
});

function send(res, status, obj) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(obj));
}

server.listen(PORT, () => {
  console.log(`GRIT starter running at http://localhost:${PORT}`);
  console.log(client ? `Fact-Check: AI on (${MODEL})` : "Fact-Check: demo mode (no API key or SDK)");
});
