// GRIT hackathon starter app. Plain JavaScript, no build step.
// All data is fake and stays in this browser (localStorage). Nothing is sent anywhere
// except the post text you choose to Fact-Check, which goes to our own server.

const STORE_KEY = "grit-starter-v2";
const screen = document.getElementById("screen");
let data, rules, guide, state;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const save = () => localStorage.setItem(STORE_KEY, JSON.stringify(state));

const PSEUDONYMS = ["RiverStone", "NightOwl7", "CitrusSky", "LunaBean", "TinyComet", "SoftThunder", "MapleKite", "GreenTaxi"];

async function start() {
  [data, rules, guide] = await Promise.all([
    fetch("data/sample-data.json").then((r) => r.json()),
    fetch("data/moderation-rules.json").then((r) => r.json()),
    fetch("data/control-guide.json").then((r) => r.json()),
  ]);
  state = JSON.parse(localStorage.getItem(STORE_KEY) || "null") || freshState();
  window.addEventListener("hashchange", route);
  document.getElementById("tabs").addEventListener("click", (e) => {
    const t = e.target.closest("button[data-tab]");
    if (t) location.hash = t.dataset.tab;
  });
  document.body.addEventListener("click", (e) => {
    const go = e.target.closest("[data-go]");
    if (go) { closeSheet(); location.hash = go.dataset.go; }
  });
  setUpPanic();
  route();
}

function freshState() {
  const apps = {};
  for (const app of ["Instagram", "TikTok", "Facebook"]) apps[app] = { limit: 60, paused: false };
  return {
    pseudonym: PSEUDONYMS[Math.floor(Math.random() * PSEUDONYMS.length)],
    done: {},
    goal: "all",
    openApp: "Instagram",
    phone: { apps, bedtime: "Off" },
    social: data.socialPosts.map((p) => ({ ...p })),
    worked: data.workedPosts.map((p) => ({ ...p })),
    queue: [],
  };
}

function route() {
  const tab = (location.hash || "#home").slice(1);
  const views = { home, control, factcheck, social: () => space("social"), worked: () => space("worked"), talk, adult };
  (views[tab] || home)();
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
  screen.focus();
}

// ---------- Home ----------
function home() {
  screen.innerHTML = `
    <h1>Hi ${esc(state.pseudonym)}</h1>
    <p class="muted">You are in control here. Nothing in this prototype is real or sent anywhere.</p>
    <div class="cards">
      <a class="card" href="#control"><b>Control Centre</b><span>Your settings across your apps</span></a>
      <a class="card" href="#factcheck"><b>Fact-Check</b><span>Is this post true?</span></a>
      <a class="card" href="#social"><b>Social Space</b><span>Talk with others, by pseudonym</span></a>
      <a class="card" href="#worked"><b>What Has Worked</b><span>Tips from people who've been there</span></a>
      <a class="card" href="#talk"><b>Talk to someone</b><span>Only if and when you want to</span></a>
      <div class="card locked"><b>Second Thought</b><span>Under ethical review. Not built. This app does not read your messages.</span></div>
    </div>
    <p class="small muted">The leaf button at the top is help and quick exit. You can also press Esc twice.</p>
    <button class="link" id="reset">Reset demo data</button>`;
  document.getElementById("reset").onclick = () => { localStorage.removeItem(STORE_KEY); state = freshState(); save(); home(); };
}

// ---------- Control Centre ----------
// We can't change Instagram, TikTok or Facebook for the young person (see docs/02).
// So the Control Centre is a guided checklist: what each setting does, exactly where it is,
// and "I've done this". The text lives in data/control-guide.json so the UX and Content team
// can change it without touching code. The "On your phone" part is a mock of what the phone itself can do.
const PHONE_APPS = ["Instagram", "TikTok", "Facebook"];

function control() {
  const goal = state.goal || "all";
  const all = Object.values(guide.apps).flat();
  const doneCount = all.filter((s) => state.done[s.id]).length;
  const pct = Math.round((doneCount / all.length) * 100);
  const show = (s) => goal === "all" || s.goals.includes(goal);
  screen.innerHTML = `
    <h1>Control Centre</h1>
    <p class="muted">You decide how your apps work for you. We can't change your apps for you, so we show you exactly where each setting is, and you switch it.</p>
    <div class="progress" aria-label="Your safety check">
      <div class="bar"><span style="width:${pct}%"></span></div>
      <p class="small"><b>${doneCount} of ${all.length}</b> steps done</p>
    </div>
    <p class="small"><b>What do you want today?</b></p>
    <div class="chips">${guide.goals.map((g) => `<button class="chip ${g.id === goal ? "on" : ""}" data-goal="${g.id}">${esc(g.title)}</button>`).join("")}</div>
    <p class="note small">${esc(guide.teenNote)}</p>
    ${Object.entries(guide.apps).map(([app, steps]) => {
      const list = steps.filter(show);
      if (!list.length) return "";
      const d = steps.filter((s) => state.done[s.id]).length;
      return `<details class="app-card" ${state.openApp === app ? "open" : ""} data-appcard="${app}">
        <summary>${app} <span class="small muted">${d} of ${steps.length} done</span></summary>
        ${list.map(stepCard).join("")}
      </details>`;
    }).join("")}
    <h2 class="section">On your phone</h2>
    <p class="small muted">Your phone itself can set time limits and pause apps. <span class="badge r-phone">Phone can do this</span> A real version needs Apple or Google permission, so this part is a demo.</p>
    ${PHONE_APPS.map(phoneRow).join("")}
    <div class="setting">
      <label for="bedtime">Quiet hours (no notifications)</label>
      <select id="bedtime">${["Off", "21:00 to 06:00", "22:00 to 06:00", "23:00 to 07:00"].map((o) => `<option ${o === state.phone.bedtime ? "selected" : ""}>${o}</option>`).join("")}</select>
    </div>
    <div class="step widget">
      <b>Help on your home screen</b>
      <p class="small">Add a small help button to your phone's home screen, so help is one tap away even when you're in another app. It can look like an ordinary app, so nobody looking over your shoulder knows what it is.</p>
      <button class="link small" id="widgetHow">Show me how</button>
      <p class="small how-text" id="widgetText" hidden>Demo: in the real app you would press and hold your home screen, tap Widgets (or "+"), and pick our app. On Android it can also be a quick-settings tile; on iPhone, a Shortcut or the Action Button.</p>
    </div>
    <p class="small muted">${esc(guide.checkedNote)}</p>
    <p class="saved small muted" id="saved" aria-live="polite"></p>`;

  screen.querySelectorAll("[data-goal]").forEach((b) => b.onclick = () => { state.goal = b.dataset.goal; save(); control(); });
  screen.querySelectorAll("[data-appcard]").forEach((d) => d.addEventListener("toggle", () => { if (d.open) { state.openApp = d.dataset.appcard; save(); } }));
  screen.querySelectorAll("button.where").forEach((b) => b.onclick = () => b.nextElementSibling.hidden = !b.nextElementSibling.hidden);
  screen.querySelectorAll("button.open-app").forEach((b) => b.onclick = () => {
    b.parentElement.querySelector(".open-msg").textContent = `Demo: in the real app this would open ${b.dataset.app} on this setting.`;
  });
  screen.querySelectorAll("input[data-done]").forEach((c) => c.onchange = () => {
    state.done[c.dataset.done] = c.checked; save(); control();
  });
  screen.querySelectorAll("[data-phone]").forEach((el) => el.addEventListener("input", onPhone));
  document.getElementById("bedtime").onchange = (e) => { state.phone.bedtime = e.target.value; save(); savedMsg("Quiet hours"); };
  document.getElementById("widgetHow").onclick = () => { const t = document.getElementById("widgetText"); t.hidden = !t.hidden; };
}

function stepCard(s) {
  const app = s.id.startsWith("ig") ? "Instagram" : s.id.startsWith("tt") ? "TikTok" : "Facebook";
  const done = !!state.done[s.id];
  return `<div class="step ${done ? "done" : ""}">
      <label class="done-box"><input type="checkbox" data-done="${s.id}" ${done ? "checked" : ""}> <b>${esc(s.title)}</b></label>
      <p class="small">${esc(s.what)}</p>
      <div class="row">
        <button class="link small where">Show me where</button>
        <ol class="path small" hidden>${s.path.map((p) => `<li>${esc(p)}</li>`).join("")}</ol>
      </div>
      <div class="row"><button class="small open-app" data-app="${app}">Open ${app}</button> <span class="badge r-guide" title="We show you how. You switch it in the app.">You switch it</span></div>
      <p class="small muted open-msg" aria-live="polite"></p>
    </div>`;
}

function phoneRow(app) {
  const p = state.phone.apps[app];
  return `<div class="setting">
      <label>${app}</label>
      <div class="row">
        <input type="range" min="0" max="240" step="15" value="${p.limit}" data-phone="${app}" data-key="limit" aria-label="${app} daily limit">
        <output>${p.limit === 0 ? "No limit" : p.limit + " min a day"}</output>
      </div>
      <label class="small"><input type="checkbox" data-phone="${app}" data-key="paused" ${p.paused ? "checked" : ""}> Pause ${app} for now</label>
    </div>`;
}

function onPhone(e) {
  const el = e.target, p = state.phone.apps[el.dataset.phone];
  if (el.type === "checkbox") p.paused = el.checked;
  else { p.limit = Number(el.value); el.nextElementSibling.textContent = p.limit === 0 ? "No limit" : p.limit + " min a day"; }
  save(); savedMsg(el.dataset.phone);
}

function savedMsg(what) { document.getElementById("saved").textContent = `Saved: ${what} (in this prototype only).`; }

// ---------- Fact-Check ----------
// Text, screenshots, voice notes and videos. Pictures are made smaller on the phone before
// they are sent. For a video, the phone takes 4 still frames and sends them with the sound.
const MAX_PICTURES = 4;
const MAX_FILE_MB = 20;      // voice note or video
const MAX_SECONDS = 180;     // voice note or video: about 3 minutes
let ownFiles = [];

function factcheck() {
  ownFiles = [];
  screen.innerHTML = `
    <h1>Fact-Check</h1>
    <p class="muted">Tap a post to check it. In a real app you would share a post to us. We never read your feed.</p>
    ${data.factCheckPosts.map((p) => `
      <article class="post">
        <p class="meta">${esc(p.author)} · ${esc(p.app)}</p>
        ${p.image ? `<img class="shot" src="${esc(p.image)}" alt="Screenshot of the post">` : ""}
        ${p.sound ? `<audio controls preload="none" src="${esc(p.sound)}"></audio>` : ""}
        <p>${esc(p.text)}</p>
        <button class="check" data-id="${p.id}">Fact-check this</button>
        <div class="result" id="r-${p.id}" aria-live="polite"></div>
      </article>`).join("")}
    <article class="post">
      <p class="meta">Try your own (made-up) post</p>
      <textarea id="ownPost" rows="3" maxlength="2000" placeholder="Type or paste the words of a made-up post, or its caption."></textarea>
      <label class="upload">
        <input type="file" id="ownFile" accept="image/*,audio/*,video/*,.opus,.ogg,.m4a" multiple hidden>
        + Add a screenshot, voice note or video
      </label>
      <div id="ownPreview" class="preview"></div>
      <p class="small muted">Made-up posts only. Crop out names and faces. Never add nude or sexual pictures of anyone.
        If someone is threatening you with pictures, <button class="link small" data-go="talk">talk to someone</button>.</p>
      <button class="check" data-id="own">Fact-check this</button>
      <div class="result" id="r-own" aria-live="polite"></div>
    </article>`;
  screen.querySelectorAll("button.check").forEach((b) => b.onclick = () => runCheck(b));
  document.getElementById("ownFile").onchange = (e) => { pickFiles([...e.target.files]); e.target.value = ""; };
}

function mediaKind(file) {
  if (file.type.startsWith("image/")) return "screenshot";
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("audio/") || /\.(opus|ogg|m4a|mp3|wav|aac|amr|webm)$/i.test(file.name)) return "voice";
  return "";
}

function pickFiles(files) {
  const known = files.filter(mediaKind);
  const pictures = known.filter((f) => mediaKind(f) === "screenshot");
  // Up to 4 pictures together, or one voice note, or one video.
  ownFiles = pictures.length === known.length ? pictures.slice(0, MAX_PICTURES) : known.filter((f) => mediaKind(f) !== "screenshot").slice(0, 1);
  const preview = document.getElementById("ownPreview");
  if (!ownFiles.length) { preview.innerHTML = files.length ? `<p class="small">We can check pictures, voice notes and videos only.</p>` : ""; return; }
  const kind = mediaKind(ownFiles[0]);
  const url = (f) => URL.createObjectURL(f);
  preview.innerHTML = `
    ${kind === "screenshot" ? ownFiles.map((f) => `<img class="thumb" src="${url(f)}" alt="Your screenshot">`).join("") : ""}
    ${kind === "voice" ? `<audio controls src="${url(ownFiles[0])}"></audio>` : ""}
    ${kind === "video" ? `<video class="shot" controls muted playsinline src="${url(ownFiles[0])}"></video>` : ""}
    <p class="small">${kind === "screenshot" ? `${ownFiles.length} picture${ownFiles.length > 1 ? "s" : ""}` : kind === "voice" ? "Voice note" : "Video"} added.
      <button class="link small" id="removeFiles">Remove</button></p>
    ${pictures.length > MAX_PICTURES && kind === "screenshot" ? `<p class="small">Only the first ${MAX_PICTURES} pictures are checked.</p>` : ""}`;
  document.getElementById("removeFiles").onclick = () => { ownFiles = []; preview.innerHTML = ""; };
}

// A picture, made smaller (longest side 1280 pixels) and turned into text the server can receive.
async function shrinkPicture(blob, maxSide = 1280) {
  const bmp = await createImageBitmap(blob);
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.8);
}

function toBase64(blob) {
  return new Promise((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1]);
    r.onerror = () => fail(r.error);
    r.readAsDataURL(blob);
  });
}

const within = (ms, promise) => Promise.race([promise, new Promise((_, fail) => setTimeout(() => fail(new Error("timeout")), ms))]);

// How long a voice note or video is, in seconds (null if the phone can't tell).
async function mediaSeconds(file, kind) {
  const el = document.createElement(kind === "video" ? "video" : "audio");
  el.preload = "metadata"; el.src = URL.createObjectURL(file);
  try {
    await within(5000, new Promise((ok, fail) => { el.onloadedmetadata = ok; el.onerror = fail; }));
    return Number.isFinite(el.duration) ? el.duration : null;
  } catch { return null; } finally { URL.revokeObjectURL(el.src); }
}

// 4 still frames from a video, spread across it.
async function videoFrames(file, count = 4) {
  const v = document.createElement("video");
  v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = URL.createObjectURL(file);
  try {
    await within(15000, new Promise((ok, fail) => { v.onloadeddata = ok; v.onerror = () => fail(new Error("cannot play")); }));
    const length = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 8;
    const frames = [];
    for (let i = 0; i < count; i++) {
      v.currentTime = Math.min(length * (i + 0.5) / count, Math.max(0, length - 0.1));
      await within(5000, new Promise((ok) => { v.onseeked = ok; }));
      const scale = Math.min(1, 768 / Math.max(v.videoWidth, v.videoHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(v.videoWidth * scale); c.height = Math.round(v.videoHeight * scale);
      c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
      frames.push(c.toDataURL("image/jpeg", 0.7));
    }
    return frames;
  } finally { URL.revokeObjectURL(v.src); }
}

// What to send for a post: text, plus { kind, images, sound } for a screenshot, voice note or video.
async function mediaFor(id) {
  if (id !== "own") {
    const p = data.factCheckPosts.find((x) => x.id === id);
    if (p.image) return { kind: "screenshot", images: [await shrinkPicture(await (await fetch(p.image)).blob())] };
    if (p.sound) { const b = await (await fetch(p.sound)).blob(); return { kind: "voice", sound: { data: await toBase64(b), type: b.type || "audio/wav", name: p.sound.split("/").pop() } }; }
    return {};
  }
  if (!ownFiles.length) return {};
  const kind = mediaKind(ownFiles[0]);
  if (kind === "screenshot") return { kind, images: await Promise.all(ownFiles.map((f) => shrinkPicture(f))) };
  const f = ownFiles[0];
  const seconds = await mediaSeconds(f, kind);
  if (f.size > MAX_FILE_MB * 1024 * 1024 || (seconds && seconds > MAX_SECONDS)) return { tooBig: true };
  const sound = { data: await toBase64(f), type: f.type, name: f.name };
  if (kind === "voice") return { kind, sound };
  let images = [];
  try { images = await videoFrames(f); } catch { /* the phone can't play this video: the sound is still checked */ }
  return { kind, images, sound };
}

async function runCheck(btn) {
  const id = btn.dataset.id;
  const text = id === "own" ? document.getElementById("ownPost").value : data.factCheckPosts.find((p) => p.id === id).text;
  const out = document.getElementById("r-" + id);
  if (!text.trim() && !(id === "own" && ownFiles.length)) { out.innerHTML = `<p class="small">Type a post, or add a screenshot, voice note or video first.</p>`; return; }
  btn.disabled = true;
  out.innerHTML = `<p class="small muted">Getting it ready…</p>`;
  try {
    const media = await mediaFor(id);
    if (media.tooBig) {
      out.innerHTML = `<p><b>This file is too big to check.</b></p><p class="small">Voice notes and videos: up to about 3 minutes. For a longer video, take a screenshot of it with its caption, or type what it says.</p>`;
      return;
    }
    out.innerHTML = `<p class="small muted">Checking…${media.sound ? " Voice notes and videos can take up to a minute." : ""}</p>`;
    const r = await fetch("/api/factcheck", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, ...media }) }).then((x) => x.json());
    if (r.error) throw new Error(r.error);
    const list = (title, items, cls) => items.length ? `<h3 class="${cls}">${title}</h3><ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : "";
    const footer = { ai: "Checked by AI. AI can be wrong.", demo: "Demo answer, written in advance.", fixed: "The AI could not check this, so this reply was written in advance." }[r.mode] || "";
    out.innerHTML = `
      <p><b>${esc(r.summary)}</b></p>
      ${list("What's accurate", r.accurate, "ok")}
      ${list("What's misleading", r.misleading, "bad")}
      ${list("Not sure / check this", r.uncertain, "maybe")}
      ${r.sources.length ? `<p class="small">Sources: ${r.sources.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>`).join(", ")}</p>` : ""}
      ${r.careNote ? `<p class="care">${esc(r.careNote)}</p>` : ""}
      ${r.heard ? `<details class="small"><summary>What we heard</summary><p>${esc(r.heard)}</p><p class="muted">Written by a machine, so it may have mistakes.</p></details>` : ""}
      ${media.kind === "video" && media.images.length ? `<details class="small"><summary>What the AI looked at</summary>${media.images.map((src) => `<img class="thumb" src="${src}" alt="A still from the video">`).join("")}</details>` : ""}
      <p class="small muted">${footer}${r.note ? " " + esc(r.note) : ""}</p>`;
  } catch {
    out.innerHTML = `<p class="small">Could not check right now. Is the server running?</p>`;
  } finally { btn.disabled = false; }
}

// ---------- Social Space and What Has Worked (same flow) ----------
function space(kind) {
  const worked = kind === "worked";
  const posts = state[kind].filter((p) => p.status === "published");
  screen.innerHTML = `
    <h1>${worked ? "What Has Worked" : "Social Space"}</h1>
    <p class="muted">${worked ? "Share what helped you with online harm. Posts that show someone is in danger go to a trained adult, not the feed." : "A moderated space. Everyone uses a pseudonym."}</p>
    <div class="compose">
      <p class="small">Posting as <b>${esc(state.pseudonym)}</b> <button class="link small" id="newName">change</button></p>
      ${worked ? `<select id="tag">${data.workedTags.map((t) => `<option>${t}</option>`).join("")}</select>` : ""}
      <textarea id="text" rows="3" maxlength="1000" placeholder="${worked ? "What helped? Keep out names and places." : "Say something kind…"}"></textarea>
      <button id="post">Post</button>
      <div id="feedback" aria-live="polite"></div>
    </div>
    ${posts.slice().reverse().map((p) => `
      <article class="post">
        <p class="meta">${esc(p.author)}${p.tag ? " · " + esc(p.tag) : ""}</p>
        <p>${esc(p.text)}</p>
        <div class="row">
          <button class="link small" data-like="${p.id}">${worked ? "This helped" : "Like"} (${worked ? p.helped : p.likes})</button>
          <button class="link small" data-report="${p.id}">Report</button>
        </div>
      </article>`).join("")}`;

  document.getElementById("newName").onclick = () => {
    state.pseudonym = PSEUDONYMS[(PSEUDONYMS.indexOf(state.pseudonym) + 1) % PSEUDONYMS.length]; save(); space(kind);
  };
  document.getElementById("post").onclick = () => {
    const text = document.getElementById("text").value.trim();
    if (!text) return;
    const result = moderate(text, rules);
    const fb = document.getElementById("feedback");
    if (result.status === "sent_back") { fb.innerHTML = `<p class="notice">${esc(result.message)}</p>`; return; }
    const post = { id: kind[0] + Date.now(), author: state.pseudonym, text, status: result.status, likes: 0, helped: 0 };
    if (worked) post.tag = document.getElementById("tag").value;
    state[kind].push(post);
    if (result.status !== "published") {
      state.queue.push({ postId: post.id, kind, text, author: post.author, reason: result.reason, priority: result.status === "with_adult" ? "urgent" : "check", at: new Date().toISOString(), actions: [] });
    }
    save();
    if (result.status === "published") return space(kind);
    fb.innerHTML = result.status === "with_adult"
      ? `<div class="notice care"><p>${esc(result.message)}</p><p class="small">Demo only: no real adult is notified.</p><button class="link" data-go="talk">Talk to someone now</button></div>`
      : `<p class="notice">${esc(result.message)}</p>`;
    document.getElementById("text").value = "";
  };
  screen.querySelectorAll("[data-like]").forEach((b) => b.onclick = () => {
    const p = state[kind].find((x) => x.id === b.dataset.like); worked ? p.helped++ : p.likes++; save(); space(kind);
  });
  screen.querySelectorAll("[data-report]").forEach((b) => b.onclick = () => {
    const p = state[kind].find((x) => x.id === b.dataset.report);
    p.status = "reported";
    state.queue.push({ postId: p.id, kind, text: p.text, author: p.author, reason: "Reported by " + state.pseudonym, priority: "check", at: new Date().toISOString(), actions: [] });
    save(); space(kind);
  });
}

// ---------- Talk to someone (optional, the young person decides) ----------
function talk() {
  screen.innerHTML = `
    <h1>Talk to someone</h1>
    <p class="muted">Only if you want to. You can stop any time. Nothing here is sent in this prototype.</p>
    <div class="cards">
      <button class="card" id="chatAdult"><b>Chat to a trained adult at GRIT</b><span>Demo: shows what would happen</span></button>
      <div class="card"><b>Childline: 116</b><span>Free, 24 hours, for anyone under 18</span></div>
      <div class="card"><b>GBV Command Centre: 0800 428 428</b><span>Free, 24 hours</span></div>
      <button class="card" data-go="home"><b>Not now</b><span>That's okay. Help is here when you need it.</span></button>
    </div>
    <div id="talkOut" aria-live="polite"></div>`;
  document.getElementById("chatAdult").onclick = () => {
    document.getElementById("talkOut").innerHTML = `<p class="notice">In the real app: a trained adult would reply here within an agreed time, and you choose what to share. (Demo: no one is contacted.)</p>`;
  };
}

// ---------- Trained adult view (demo moderation queue) ----------
function adult() {
  const open = state.queue.filter((q) => !q.done).sort((a, b) => (a.priority === "urgent" ? -1 : 1) - (b.priority === "urgent" ? -1 : 1));
  const closed = state.queue.filter((q) => q.done);
  screen.innerHTML = `
    <h1>Trained adult view</h1>
    <p class="demo-banner">Demo. In real life this is only for trained, vetted adults.</p>
    ${open.length ? "" : `<p class="muted">Nothing waiting. Try posting "he will leak my nudes" or "you're so stupid" in the Space.</p>`}
    ${open.map((q, i) => `
      <article class="post ${q.priority}">
        <p class="meta">${q.priority === "urgent" ? "URGENT · " : ""}${esc(q.reason)} · ${q.kind === "worked" ? "What Has Worked" : "Social Space"}</p>
        <p>${esc(q.text)}</p>
        <p class="small muted">by ${esc(q.author)}</p>
        <div class="row">
          ${q.priority === "urgent"
            ? `<button data-act="Reached out with support" data-i="${state.queue.indexOf(q)}">Reach out</button><button data-act="Referred (Childline / GBV Command Centre)" data-i="${state.queue.indexOf(q)}">Refer</button>`
            : `<button data-act="Safe to publish" data-i="${state.queue.indexOf(q)}">Publish</button><button data-act="Removed" data-i="${state.queue.indexOf(q)}">Remove</button>`}
        </div>
      </article>`).join("")}
    ${closed.length ? `<h3>Done</h3><ul class="small">${closed.map((q) => `<li>${esc(q.text.slice(0, 50))}… → ${esc(q.actions.join(", "))}</li>`).join("")}</ul>` : ""}
    <p><a href="#home">Back to the app</a></p>`;
  screen.querySelectorAll("[data-act]").forEach((b) => b.onclick = () => {
    const q = state.queue[Number(b.dataset.i)];
    q.actions.push(b.dataset.act);
    const post = state[q.kind].find((p) => p.id === q.postId);
    if (b.dataset.act === "Safe to publish") { post.status = "published"; q.done = true; }
    if (b.dataset.act === "Removed") { post.status = "removed"; q.done = true; }
    // Urgent posts stay hidden; reaching out or referring closes the item but never publishes it.
    if (b.dataset.act.startsWith("Reached") || b.dataset.act.startsWith("Referred")) q.done = true;
    save(); adult();
  });
}

// ---------- Discreet panic button and quick exit ----------
function closeSheet() { document.getElementById("panicSheet").hidden = true; }
function setUpPanic() {
  const sheet = document.getElementById("panicSheet");
  const cover = document.getElementById("cover");
  document.getElementById("panicBtn").onclick = () => { sheet.hidden = false; };
  document.getElementById("closeSheet").onclick = closeSheet;
  document.getElementById("sendAlert").onclick = (e) => {
    e.target.textContent = "Demo: in the real app your trusted contacts would get your alert";
  };
  const exit = () => { closeSheet(); cover.hidden = false; document.title = "Weather"; };
  document.getElementById("quickExit").onclick = exit;
  let lastEsc = 0;
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const now = Date.now();
    if (now - lastEsc < 600) exit();
    lastEsc = now;
  });
  let taps = 0, timer;
  document.getElementById("coverTemp").onclick = () => {
    taps++; clearTimeout(timer); timer = setTimeout(() => taps = 0, 800);
    if (taps >= 3) { cover.hidden = true; document.title = "Safe Space (prototype)"; taps = 0; }
  };
}

start();
