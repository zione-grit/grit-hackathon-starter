// GRIT youth safety app. Plain JavaScript, no build step.
// On this phone only (localStorage): your made-up name, Control Centre progress, phone plan,
// and the secret codes for your own conversations with a trained adult.
// Sent to our server only when you choose: a post to check, a post to share, a message to a trained adult.

const STORE_KEY = "grit-app-v3";
const screen = document.getElementById("screen");
let data, guide, msgs, help, worked, state, tr, feedTopics;
let poll = null; // the timer that checks for new messages

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const save = () => localStorage.setItem(STORE_KEY, JSON.stringify(state));
const api = async (method, url, body, token) => {
  const r = await fetch(url, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(out.error || "Something went wrong. Try again in a minute."), { status: r.status });
  return out;
};
const when = (iso) => {
  if (!iso) return "";
  const d = new Date(iso), mins = Math.round((Date.now() - d) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  if (mins < 24 * 60) return `${Math.round(mins / 60)} h ago`;
  return d.toLocaleDateString([], { day: "numeric", month: "short" }) + " " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};
const clock = (iso) => iso ? new Date(iso).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";

// ---------- Your made-up name ----------
// No sign-up. The server gives this phone a secret code and a unique made-up name (like "QuietFox482").
// The name can change once a month. The code stays on this phone.
let meReady = null;
function ensureMe() {
  meReady = api("POST", "/api/me", { device: state.device || undefined })
    .then((r) => { state.device = r.device; state.pseudonym = r.name; state.nameNext = r.nextChange; save(); return true; })
    .catch(() => false);
  return meReady;
}
// Before posting or replying: make sure this phone has its name.
async function needMe() {
  if (!(await (meReady || ensureMe())) && !(await ensureMe())) throw new Error("We couldn't connect. Try again in a minute.");
  return state.device;
}

async function start() {
  [data, guide, msgs, help, worked, tr, feedTopics] = await Promise.all(
    ["sample-data", "control-guide", "app-messages", "help-numbers", "what-has-worked", "translations", "feed-topics"].map((f) => fetch(`data/${f}.json`).then((r) => r.json())));
  state = { ...freshState(), ...(JSON.parse(localStorage.getItem(STORE_KEY) || "null") || {}) };
  for (const app of PHONE_APPS) state.phone.apps[app] ||= { limit: 0, paused: false };
  window.addEventListener("hashchange", route);
  document.getElementById("tabs").addEventListener("click", (e) => {
    const t = e.target.closest("button[data-tab]");
    if (t) location.hash = t.dataset.tab;
  });
  document.body.addEventListener("click", (e) => {
    const go = e.target.closest("[data-go]");
    if (go) { closeSheet(); location.hash = go.dataset.go; }
  });
  ensureMe();
  setUpPanic();
  applyHelpLanguage();
  route();
}

// ---------- Help messages in other languages ----------
// Only the short help messages (panic sheet, Talk to someone, what happens to a post), and only
// languages a speaker has checked (checkedBy in data/translations.json). The rest stays in English,
// and what people write is never translated.
const checkedLanguages = () => Object.entries(tr.languages).filter(([, l]) => l.checkedBy && Object.keys(l.text).length);
const t = (en) => (state.helpLang && tr.languages[state.helpLang]?.checkedBy && tr.languages[state.helpLang].text[en]) || en;
// Phone numbers in a help message become tap-to-call links.
const withCalls = (text) => esc(text).replace(/\b(10111|116|0800 428 428)\b/g, (n) => `<a href="tel:${n.replace(/ /g, "")}">${n}</a>`);
function applyHelpLanguage() {
  document.querySelectorAll("[data-t]").forEach((el) => { el.dataset.t ||= el.textContent.trim(); el.textContent = t(el.dataset.t); });
}
// When a post is in a checked language, help messages follow it, unless the young person chose one.
function followLanguage(name) {
  if (state.helpLangChosen || !name) return;
  const hit = checkedLanguages().find(([, l]) => name.toLowerCase().startsWith(l.name.toLowerCase()));
  if (hit && state.helpLang !== hit[0]) { state.helpLang = hit[0]; save(); applyHelpLanguage(); }
}

function freshState() {
  return {
    device: "", pseudonym: "", nameNext: "", // from the server (see ensureMe)
    done: {}, goal: "all", openApp: "Instagram",
    phone: { apps: {}, bedtime: "Off", device: "android" },
    liked: {},
    interests: {},   // topic -> points, for the For you feed (this phone only)
    hiddenPosts: {}, // posts hidden with "Hide this post for me"
    myPosts: {},     // post id -> private code, so the poster can hide replies on their own post
    myReplies: {},   // replies written on this phone, so they can be deleted
    blocked: {},     // made-up names blocked on this phone
    myRequests: [], // [{ id, token, type, createdAt }]
  };
}

function route() {
  clearInterval(poll);
  const [tab, arg] = (location.hash || "#home").slice(1).split("/");
  const views = { home, control, factcheck, second, guides, social: () => space("social"), worked: () => space("worked"), talk, adult };
  if (tab !== "adult" && document.title !== "Weather") document.title = "Safe Space";
  (views[tab] || home)(arg);
  const tabFor = { second: "factcheck", guides: "home", talk: "home" }[tab] || tab;
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tabFor));
  screen.focus();
}

function helpNumbers(n = 3) {
  return `<ul class="numbers">${help.numbers.slice(0, n).map((h) =>
    `<li><a href="tel:${esc(h.number.replace(/\s/g, ""))}"><b>${esc(h.name)}: ${esc(h.number)}</b></a><span>${esc(h.when)} · ${esc(h.for)}</span></li>`).join("")}</ul>`;
}

// ---------- Home ----------
function home() {
  const waiting = state.myRequests.length;
  screen.innerHTML = `
    <h1>What do you need today?</h1>
    ${waiting ? `<a class="card mine" href="#talk"><b>Your conversations (${waiting})</b><span>See replies from a trained adult</span></a>` : ""}
    <div class="cards">
      <a class="card" href="#control"><b>Control Centre</b><span>Safety settings in Instagram, TikTok, Facebook and WhatsApp, and limits on your phone</span></a>
      <a class="card" href="#factcheck"><b>Fact-Check</b><span>Is this post true? Paste it, or add a screenshot or voice note</span></a>
      <a class="card" href="#second"><b>Second Thought</b><span>Paste a message before you send it, and get a second opinion</span></a>
      <a class="card" href="#social"><b>Social Space</b><span>Talk with others, under a made-up name</span></a>
      <a class="card" href="#worked"><b>What Has Worked</b><span>Tips from young people who've been there</span></a>
      <a class="card" href="#guides"><b>Help centre</b><span>Help numbers, guides on sextortion, scams, bullying and more, and trusted websites</span></a>
      <a class="card" href="#talk"><b>Talk to someone</b><span>A trained adult, only if and when you want to</span></a>
    </div>
    <p class="small muted">The leaf at the top is for help and quick exit. We never read your messages or your feed.</p>
    ${checkedLanguages().length ? `<p class="small">Help messages in <select id="helpLang" class="inline" aria-label="Language for help messages"><option value="">English</option>${checkedLanguages().map(([k, l]) => `<option value="${k}" ${state.helpLang === k ? "selected" : ""}>${esc(l.name)}</option>`).join("")}</select></p>` : ""}
    <details class="small"><summary>My data on this phone</summary>
      <p>Your Control Centre progress, your For you topics and the codes for your conversations are kept only on this phone. We only know your made-up name, never who you are. Clearing gives you a new name.</p>
      ${Object.keys(state.blocked).length ? `<p>Blocked: ${Object.keys(state.blocked).map((n) => `<span class="ugc">${esc(n)}</span> <button class="link small" data-unblock="${esc(n)}">unblock</button>`).join(" · ")}</p>` : ""}
      <button class="link small" id="reset">Clear everything on this phone</button>
    </details>`;
  const hl = document.getElementById("helpLang");
  if (hl) hl.onchange = () => { state.helpLang = hl.value; state.helpLangChosen = true; save(); applyHelpLanguage(); };
  screen.querySelectorAll("[data-unblock]").forEach((b) => b.onclick = () => { delete state.blocked[b.dataset.unblock]; save(); home(); document.querySelector("details.small").open = true; });
  document.getElementById("reset").onclick = () => {
    if (!confirm("Clear your name, progress and conversations from this phone? You won't be able to see your old conversations again.")) return;
    localStorage.removeItem(STORE_KEY); state = freshState(); for (const app of PHONE_APPS) state.phone.apps[app] = { limit: 0, paused: false }; save(); ensureMe(); home();
  };
}

// ---------- Control Centre ----------
// We can't change Instagram, TikTok, Facebook or WhatsApp for the young person (see docs/02).
// So the Control Centre is a guided checklist: what each setting does, exactly where it is,
// and "I've done this". The text lives in data/control-guide.json.
// The phone part: the young person makes a plan here, and their phone's own settings
// (Digital Wellbeing on Android, Screen Time on iPhone) do the limiting.
const PHONE_APPS = ["Instagram", "TikTok", "Facebook", "WhatsApp"];
const APP_LINKS = { Instagram: "https://www.instagram.com/", TikTok: "https://www.tiktok.com/", Facebook: "https://www.facebook.com/", WhatsApp: "https://wa.me/" };
const PHONE_STEPS = {
  android: {
    name: "Android",
    limit: ["Settings", "Digital Wellbeing & parental controls", "Dashboard", "Pick the app", "App timer: set the minutes"],
    pause: ["Settings", "Digital Wellbeing & parental controls", "Focus mode", "Choose the apps to pause", "Turn on now"],
    quiet: ["Settings", "Digital Wellbeing & parental controls", "Bedtime mode", "Set the times"],
  },
  iphone: {
    name: "iPhone",
    limit: ["Settings", "Screen Time", "App Limits", "Add Limit", "Pick the app and set the time"],
    pause: ["Settings", "Screen Time", "Downtime", "Turn on until tomorrow"],
    quiet: ["Settings", "Focus", "Sleep (or Do Not Disturb)", "Set a schedule"],
  },
};

function control() {
  const goal = state.goal || "all";
  const all = Object.values(guide.apps).flat();
  const doneCount = all.filter((s) => state.done[s.id]).length;
  const pct = Math.round((doneCount / all.length) * 100);
  const show = (s) => goal === "all" || s.goals.includes(goal);
  const dev = PHONE_STEPS[state.phone.device] || PHONE_STEPS.android;
  const path = (steps) => `<ol class="path small">${steps.map((p) => `<li>${esc(p)}</li>`).join("")}</ol>`;
  screen.innerHTML = `
    <h1>Control Centre</h1>
    <p class="muted">You decide how your apps work for you. We show you where each setting is, and you switch it. Nobody else can change it for you here.</p>
    <div class="progress" aria-label="Your safety check">
      <div class="bar"><span style="width:${pct}%"></span></div>
      <p class="small"><b>${doneCount} of ${all.length}</b> steps done</p>
    </div>
    <p class="small"><b>What do you want today?</b></p>
    <div class="chips">${guide.goals.map((g) => `<button class="chip ${g.id === goal ? "on" : ""}" data-goal="${g.id}">${esc(g.title)}</button>`).join("")}</div>
    ${guide.teenNote ? `<p class="note small">${esc(guide.teenNote)}</p>` : ""}
    ${Object.entries(guide.apps).map(([app, steps]) => {
      const list = steps.filter(show);
      if (!list.length) return "";
      const d = steps.filter((s) => state.done[s.id]).length;
      return `<details class="app-card" ${state.openApp === app ? "open" : ""} data-appcard="${esc(app)}">
        <summary>${esc(app)} <span class="small muted">${d} of ${steps.length} done</span></summary>
        ${list.map((s) => stepCard(s, app)).join("")}
      </details>`;
    }).join("")}
    ${guide.ageNote ? `<p class="small muted">${esc(guide.ageNote)}</p>` : ""}

    <h2 class="section">On your phone</h2>
    <p class="small muted">Make your plan here. Your phone's own settings do the limiting, and nobody else can see your plan.</p>
    <div class="chips">${Object.entries(PHONE_STEPS).map(([k, v]) => `<button class="chip ${k === state.phone.device ? "on" : ""}" data-device="${k}">${v.name}</button>`).join("")}</div>
    ${PHONE_APPS.map(phoneRow).join("")}
    <details class="small"><summary>How to set a time limit on ${dev.name}</summary>${path(dev.limit)}</details>
    <details class="small"><summary>How to pause apps on ${dev.name}</summary>${path(dev.pause)}</details>
    <div class="setting">
      <label for="bedtime">Quiet hours (no notifications)</label>
      <select id="bedtime">${["Off", "21:00 to 06:00", "22:00 to 06:00", "23:00 to 07:00"].map((o) => `<option ${o === state.phone.bedtime ? "selected" : ""}>${o}</option>`).join("")}</select>
      <details class="small"><summary>How to set quiet hours on ${dev.name}</summary>${path(dev.quiet)}</details>
    </div>
    <div class="plan" id="plan">${planText()}</div>
    <div class="step widget">
      <b>Help on your home screen</b>
      <p class="small">Add this app to your home screen, so help is one tap away. In your browser's menu, tap "Add to Home screen".</p>
    </div>
    <p class="small muted">${esc(guide.checkedNote || "")}</p>
    <p class="saved small muted" id="saved" aria-live="polite"></p>`;

  screen.querySelectorAll("[data-goal]").forEach((b) => b.onclick = () => { state.goal = b.dataset.goal; save(); control(); });
  screen.querySelectorAll("[data-device]").forEach((b) => b.onclick = () => { state.phone.device = b.dataset.device; save(); control(); });
  screen.querySelectorAll("[data-appcard]").forEach((d) => d.addEventListener("toggle", () => { if (d.open) { state.openApp = d.dataset.appcard; save(); } }));
  screen.querySelectorAll("button.where").forEach((b) => b.onclick = () => b.nextElementSibling.hidden = !b.nextElementSibling.hidden);
  screen.querySelectorAll("[data-missing]").forEach((b) => b.onclick = async () => {
    b.disabled = true;
    try { await api("POST", "/api/control/missing", { step: b.dataset.missing, device: state.phone.device }); } catch { /* still show the tip */ }
    const tip = document.createElement("p");
    tip.className = "small note";
    tip.textContent = `Thanks for telling us. We'll check this step. For now, look for a search box in the app's settings and type "${b.dataset.setting}".`;
    b.replaceWith(tip);
  });
  screen.querySelectorAll("input[data-done]").forEach((c) => c.onchange = () => { state.done[c.dataset.done] = c.checked; save(); control(); });
  screen.querySelectorAll("[data-phone]").forEach((el) => el.addEventListener("input", onPhone));
  document.getElementById("bedtime").onchange = (e) => { state.phone.bedtime = e.target.value; save(); savedMsg("Quiet hours"); };
}

function stepCard(s, app) {
  const done = !!state.done[s.id];
  return `<div class="step ${done ? "done" : ""}">
      <label class="done-box"><input type="checkbox" data-done="${esc(s.id)}" ${done ? "checked" : ""}> <b>${esc(s.title)}</b></label>
      <p class="small">${esc(s.what)}</p>
      <div class="row">
        <button class="link small where">Show me where</button>
        <ol class="path small" hidden>${s.path.map((p) => `<li>${esc(p)}</li>`).join("")}</ol>
      </div>
      <div class="row"><button class="link small missing" data-missing="${esc(s.id)}" data-setting="${esc(s.path.at(-1).split(":")[0])}">I can't find this</button></div>
      ${APP_LINKS[app] ? `<div class="row"><a class="small open-app" href="${APP_LINKS[app]}" target="_blank" rel="noopener">Open ${esc(app)}</a> <span class="badge r-guide">You switch it</span></div>` : ""}
    </div>`;
}

function phoneRow(app) {
  const p = state.phone.apps[app];
  return `<div class="setting">
      <label>${esc(app)}</label>
      <div class="row">
        <input type="range" min="0" max="240" step="15" value="${p.limit}" data-phone="${esc(app)}" data-key="limit" aria-label="${esc(app)} daily limit">
        <output>${p.limit === 0 ? "No limit" : p.limit + " min a day"}</output>
      </div>
      <label class="small"><input type="checkbox" data-phone="${esc(app)}" data-key="paused" ${p.paused ? "checked" : ""}> Pause ${esc(app)} for now</label>
    </div>`;
}

function planText() {
  const lines = PHONE_APPS.map((a) => {
    const p = state.phone.apps[a];
    if (p.paused) return `Pause ${a}`;
    return p.limit ? `${a}: ${p.limit} min a day` : "";
  }).filter(Boolean);
  if (state.phone.bedtime !== "Off") lines.push(`Quiet hours: ${state.phone.bedtime}`);
  return lines.length ? `<b>My plan</b><ul class="small">${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul><p class="small muted">Now set it on your phone, using the steps above.</p>` : "";
}

function onPhone(e) {
  const el = e.target, p = state.phone.apps[el.dataset.phone];
  if (el.type === "checkbox") p.paused = el.checked;
  else { p.limit = Number(el.value); el.nextElementSibling.textContent = p.limit === 0 ? "No limit" : p.limit + " min a day"; }
  save(); savedMsg(el.dataset.phone);
  document.getElementById("plan").innerHTML = planText();
}

function savedMsg(what) { document.getElementById("saved").textContent = `Saved on this phone: ${what}.`; }

// ---------- Fact-Check ----------
// One box per post: paste the words, and add screenshots, a voice note or a video.
// "Add another post" checks several posts at once, each on its own.
// Pictures are made smaller on the phone before they are sent. For a video, the phone takes
// 4 still frames and sends them with the sound.
const MAX_PICTURES = 6;      // per post
const MAX_POSTS = 5;
const MAX_FILE_MB = 20;      // voice note or video
const MAX_SECONDS = 180;     // voice note or video: about 3 minutes
let fcPosts = [];            // [{ key, text, files: [] }]
let fcCount = 0;
const newFcPost = () => ({ key: "p" + ++fcCount, text: "", files: [] });

function factcheck() {
  fcPosts = [newFcPost()];
  screen.innerHTML = `
    <h1>Fact-Check</h1>
    <p class="muted">${esc(msgs.factCheck.intro)}</p>
    <div id="fcList"></div>
    <div class="row">
      <button id="fcCheck">Check</button>
      <button class="link" id="fcAdd">+ Add another post</button>
    </div>
    <p class="small muted">${esc(msgs.factCheck.uploadWarning)} If someone is threatening you with pictures,
      <button class="link small" data-go="talk">talk to someone</button>.</p>
    <details class="examples">
      <summary>Try an example</summary>
      ${data.factCheckPosts.map((p) => `
        <article class="post">
          <p class="meta ugc">${esc(p.author)} · ${esc(p.app)}</p>
          ${p.image ? `<img class="shot" src="${esc(p.image)}" alt="Screenshot of the post">` : ""}
          ${p.sound ? `<audio controls preload="none" src="${esc(p.sound)}"></audio>` : ""}
          <p class="ugc">${esc(p.text)}</p>
          <button class="check" data-sample="${esc(p.id)}">Check this</button>
          <div class="result" id="r-${esc(p.id)}" aria-live="polite"></div>
        </article>`).join("")}
    </details>`;
  drawFcList();
  document.getElementById("fcAdd").onclick = () => {
    if (fcPosts.length >= MAX_POSTS) return;
    fcPosts.push(newFcPost()); drawFcList();
    document.querySelector(`textarea[data-key="${fcPosts.at(-1).key}"]`).focus();
  };
  document.getElementById("fcCheck").onclick = async (e) => {
    const ready = fcPosts.filter((p) => p.text.trim() || p.files.length);
    if (!ready.length) { document.getElementById("r-" + fcPosts[0].key).innerHTML = `<p class="small">Paste a post, or add a screenshot, voice note or video first.</p>`; return; }
    e.target.disabled = true;
    for (const p of ready) await runCheck(p.text, () => ownMedia(p.files), document.getElementById("r-" + p.key));
    e.target.disabled = false;
  };
  screen.querySelectorAll("button[data-sample]").forEach((b) => b.onclick = async () => {
    const p = data.factCheckPosts.find((x) => x.id === b.dataset.sample);
    b.disabled = true; await runCheck(p.text, () => sampleMedia(p), document.getElementById("r-" + p.id)); b.disabled = false;
  });
}

function drawFcList() {
  const many = fcPosts.length > 1;
  document.getElementById("fcList").innerHTML = fcPosts.map((p, i) => `
    <article class="post fc" data-post="${p.key}">
      ${many ? `<p class="meta row">Post ${i + 1} <button class="link small" data-drop="${p.key}">Remove this post</button></p>` : ""}
      <textarea data-key="${p.key}" rows="3" maxlength="2000" placeholder="Paste the post here">${esc(p.text)}</textarea>
      <div class="preview" id="pv-${p.key}"></div>
      <label class="upload">
        <input type="file" data-files="${p.key}" accept="image/*,audio/*,video/*,.opus,.ogg,.m4a" multiple hidden>
        + Add screenshots, a voice note or a video
      </label>
      <div class="result" id="r-${p.key}" aria-live="polite"></div>
    </article>`).join("");
  document.getElementById("fcAdd").hidden = fcPosts.length >= MAX_POSTS;
  fcPosts.forEach(drawPreview);
  screen.querySelectorAll("textarea[data-key]").forEach((t) => t.oninput = () => { fcPosts.find((p) => p.key === t.dataset.key).text = t.value; });
  screen.querySelectorAll("input[data-files]").forEach((inp) => inp.onchange = () => {
    addFiles(fcPosts.find((p) => p.key === inp.dataset.files), [...inp.files]); inp.value = "";
  });
  screen.querySelectorAll("[data-drop]").forEach((b) => b.onclick = () => { fcPosts = fcPosts.filter((p) => p.key !== b.dataset.drop); drawFcList(); });
}

function mediaKind(file) {
  if (file.type.startsWith("image/")) return "screenshot";
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("audio/") || /\.(opus|ogg|m4a|mp3|wav|aac|amr|webm)$/i.test(file.name)) return "voice";
  return "";
}

// Files can be added a few at a time. A post has pictures (up to 6), or one voice note, or one video.
function addFiles(post, files) {
  const known = files.filter(mediaKind);
  const note = document.getElementById("pv-" + post.key);
  if (!known.length) { if (files.length) note.insertAdjacentHTML("beforeend", `<p class="small">We can check pictures, voice notes and videos only.</p>`); return; }
  const pictures = known.filter((f) => mediaKind(f) === "screenshot");
  const sound = known.find((f) => mediaKind(f) !== "screenshot");
  let msg = "";
  if (sound) {
    post.files = [sound];
    if (known.length > 1) msg = "One voice note or video per post. Put the others in another post.";
  } else {
    if (post.files.length && mediaKind(post.files[0]) !== "screenshot") post.files = [];
    const room = MAX_PICTURES - post.files.length;
    post.files.push(...pictures.slice(0, room));
    if (pictures.length > room) msg = `Up to ${MAX_PICTURES} pictures per post. Put the others in another post.`;
  }
  drawPreview(post);
  if (msg) note.insertAdjacentHTML("beforeend", `<p class="small">${esc(msg)}</p>`);
}

function drawPreview(post) {
  const el = document.getElementById("pv-" + post.key);
  if (!el) return;
  const url = (f) => URL.createObjectURL(f);
  el.innerHTML = post.files.map((f, i) => {
    const kind = mediaKind(f);
    const media = kind === "screenshot" ? `<img class="thumb" src="${url(f)}" alt="Your screenshot">`
      : kind === "voice" ? `<audio controls src="${url(f)}"></audio>`
      : `<video class="shot" controls muted playsinline src="${url(f)}"></video>`;
    return `<span class="file">${media}<button class="link small" data-unfile="${i}" aria-label="Remove">Remove</button></span>`;
  }).join("");
  el.querySelectorAll("[data-unfile]").forEach((b) => b.onclick = () => { post.files.splice(Number(b.dataset.unfile), 1); drawPreview(post); });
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

// What to send for a post: { kind, images, sound } for screenshots, a voice note or a video.
async function sampleMedia(p) {
  if (p.image) return { kind: "screenshot", images: [await shrinkPicture(await (await fetch(p.image)).blob())] };
  if (p.sound) { const b = await (await fetch(p.sound)).blob(); return { kind: "voice", sound: { data: await toBase64(b), type: b.type || "audio/wav", name: p.sound.split("/").pop() } }; }
  return {};
}

async function ownMedia(files) {
  if (!files.length) return {};
  const kind = mediaKind(files[0]);
  if (kind === "screenshot") return { kind, images: await Promise.all(files.map((f) => shrinkPicture(f))) };
  const f = files[0];
  const seconds = await mediaSeconds(f, kind);
  if (f.size > MAX_FILE_MB * 1024 * 1024 || (seconds && seconds > MAX_SECONDS)) return { tooBig: true };
  const sound = { data: await toBase64(f), type: f.type, name: f.name };
  if (kind === "voice") return { kind, sound };
  let images = [];
  try { images = await videoFrames(f); } catch { /* the phone can't play this video: the sound is still checked */ }
  return { kind, images, sound };
}

async function runCheck(text, getMedia, out) {
  out.innerHTML = `<p class="small muted">Getting it ready…</p>`;
  try {
    const media = await getMedia();
    if (media.tooBig) {
      out.innerHTML = `<p><b>This file is too big to check.</b></p><p class="small">Voice notes and videos: up to about 3 minutes. For a longer video, take a screenshot of it with its caption, or type what it says.</p>`;
      return;
    }
    out.innerHTML = `<p class="small muted">Checking…${media.sound ? " Voice notes and videos can take up to a minute." : ""}</p>`;
    const r = await fetch("/api/factcheck", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, ...media }) }).then((x) => x.json());
    if (r.error) throw new Error(r.error);
    const list = (title, items, cls) => items.length ? `<h3 class="${cls}">${title}</h3><ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : "";
    const footer = { ai: msgs.factCheck.aiWarning, demo: "Answer written in advance by our team.", fixed: "The AI could not check this, so this reply was written in advance." }[r.mode] || "";
    out.innerHTML = `
      <p><b>${esc(r.summary)}</b></p>
      ${list("What's accurate", r.accurate, "ok")}
      ${list("What's misleading", r.misleading, "bad")}
      ${list("Not sure / check this", r.uncertain, "maybe")}
      ${r.sources.length ? `<p class="small">Sources: ${r.sources.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>`).join(", ")}</p>` : ""}
      ${r.careNote ? `<p class="care">${esc(r.careNote)}</p>` : ""}
      ${r.heard ? `<details class="small"><summary>What we heard</summary><p>${esc(r.heard)}</p><p class="muted">Written by a machine, so it may have mistakes.</p></details>` : ""}
      ${media.kind === "video" && media.images.length ? `<details class="small"><summary>What the AI looked at</summary>${media.images.map((src) => `<img class="thumb" src="${src}" alt="A still from the video">`).join("")}</details>` : ""}
      <p class="small muted">${esc(footer)}${r.note ? " " + esc(r.note) : ""}</p>`;
  } catch {
    out.innerHTML = `<p class="small">Could not check right now. Try again in a minute.</p>`;
  }
}

// ---------- Second Thought ----------
// Only what the young person pastes is checked. Nothing reads their messages, and the text is not kept.
function second() {
  screen.innerHTML = `
    <h1>Second Thought</h1>
    <p class="muted">About to send something, or got a message that worries you? Paste it here for a second opinion before you reply.</p>
    <p class="note small">We never read your messages. Only what you paste here is checked, and it is not kept. GRIT is still reviewing this feature with young people and experts.</p>
    <textarea id="stText" rows="4" maxlength="2000" placeholder="Paste the message here"></textarea>
    <button id="stGo">Give me a second thought</button>
    <div id="stOut" aria-live="polite"></div>`;
  document.getElementById("stGo").onclick = async (e) => {
    const text = document.getElementById("stText").value.trim();
    const out = document.getElementById("stOut");
    if (!text) { out.innerHTML = `<p class="small">Paste a message first.</p>`; return; }
    e.target.disabled = true; out.innerHTML = `<p class="small muted">Thinking…</p>`;
    try {
      const r = await api("POST", "/api/secondthought", { text });
      const label = { ok: "Looks okay", careful: "Be careful", stop: "Stop and think" }[r.verdict];
      out.innerHTML = `
        <div class="verdict ${esc(r.verdict)}"><b>${label}</b><p>${esc(r.summary)}</p></div>
        ${r.points.length ? `<ul>${r.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}
        ${r.tryInstead ? `<p class="small"><b>You could say:</b> ${esc(r.tryInstead)}</p>` : ""}
        ${r.careNote ? `<p class="care">${esc(r.careNote)} <button class="link" data-go="talk">Talk to someone</button></p>` : ""}
        <p class="small muted">${r.mode === "ai" ? "Checked by AI. AI can be wrong." : "A quick check by our word lists."}</p>`;
    } catch (err) { out.innerHTML = `<p class="small">${esc(err.message)}</p>`; }
    finally { e.target.disabled = false; }
  };
}

// ---------- Guides (the same topic files Fact-Check uses) ----------
let sourcesCache = null, topicsCache = null;
async function guides(id) {
  screen.innerHTML = `<p class="muted">Loading…</p>`;
  try { if (!topicsCache) { const r = await api("GET", "/api/topics"); topicsCache = r.topics; sourcesCache = r.sources; } }
  catch { screen.innerHTML = `<h1>Help centre</h1><h2 class="section">Get help now</h2>${helpNumbers(help.numbers.length)}<p class="small">The guides didn't load. Try again in a minute.</p>`; return; }
  const t = id && topicsCache.find((x) => x.id === id);
  if (!t) {
    screen.innerHTML = `<h1>Help centre</h1>
      <h2 class="section">Get help now</h2>
      <p class="small muted">Tap a number to call it.</p>
      ${helpNumbers(help.numbers.length)}
      <p><button class="link" data-go="talk">Or write to a trained adult in the app</button></p>
      <h2 class="section">Guides</h2>
      <p class="small muted">What's true, the myths we see, signs to watch for, and what you can do.</p>
      <div class="cards">${topicsCache.map((x) => `<a class="card" href="#guides/${esc(x.id)}"><b>${esc(x.title)}</b></a>`).join("")}</div>
      ${sourcesCache?.length ? `<h2 class="section">Trusted websites</h2><ul class="sources">${sourcesCache.map((x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a>${x.for ? ` <span class="small muted">${esc(x.for)}</span>` : ""}</li>`).join("")}</ul>` : ""}`;
    return;
  }
  screen.innerHTML = `<p><a href="#guides">← Help centre</a></p><h1>${esc(t.title)}</h1><div class="guide">${markdown(t.body)}</div>
    <p class="care small">Need to talk? <button class="link" data-go="talk">Talk to someone</button></p>`;
}

// Just enough Markdown for the guides: headings, lists, bold, links.
function markdown(md) {
  const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\[(.+?)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  let html = "", list = "";
  const close = () => { if (list) { html += `</${list}>`; list = ""; } };
  for (const line of md.split(/\r?\n/)) {
    let m;
    if ((m = line.match(/^#{2,3} (.+)/))) { close(); html += `<h3>${inline(m[1])}</h3>`; }
    else if ((m = line.match(/^\s*[-*] (.+)/))) { if (list !== "ul") { close(); html += "<ul>"; list = "ul"; } html += `<li>${inline(m[1])}</li>`; }
    else if ((m = line.match(/^\s*\d+\. (.+)/))) { if (list !== "ol") { close(); html += "<ol>"; list = "ol"; } html += `<li>${inline(m[1])}</li>`; }
    else if (line.trim()) { close(); html += `<p>${inline(line)}</p>`; }
    else close();
  }
  close();
  return html;
}

// ---------- Social Space and What Has Worked (same flow, shared through the server) ----------
// Posts can have one picture. The phone makes it smaller (which also removes hidden location data),
// the server's AI check refuses sexual pictures without saving them, and a trained adult approves
// every other picture before it shows.
// "For you" learns what this young person likes from their likes, topics and hides. It is worked out
// on this phone only: the server never keeps a profile of anyone.
const REPORT_REASONS = [
  ["danger", "Someone may be in danger"], ["sexual", "Sexual or nude content"], ["unkind", "Unkind or bullying"],
  ["personal", "Shares someone's personal details"], ["spam", "Spam or scam"],
];
const LIKE_POINTS = { like: 3, unlike: -3, post: 2, topic: 1, hide: -3, report: -3 };

function learn(tag, how) {
  if (!tag) return;
  const v = (state.interests[tag] || 0) + LIKE_POINTS[how];
  state.interests[tag] = Math.max(-10, Math.min(10, v));
  save();
}
function forYouScore(p) {
  const hours = (Date.now() - new Date(p.createdAt)) / 3_600_000;
  return (state.interests[p.tag] || 0) * 2 - hours / 12 + Math.min(p.likes, 20) / 10 - (state.liked[p.id] ? 3 : 0);
}

// Block: hides a made-up name's posts and replies on this phone. Undo it in Home → My data on this phone.
function blockPerson(name) {
  if (!name || name === state.pseudonym) return false;
  if (!confirm(`Block ${name}? You won't see their posts or replies on this phone. You can unblock them on Home, under "My data on this phone".`)) return false;
  state.blocked[name] = true; save();
  return true;
}

async function space(kind) {
  const isWorked = kind === "worked";
  const topics = isWorked ? worked.tags : feedTopics.social;
  const prompt = isWorked ? worked.prompts[Math.floor(Math.random() * worked.prompts.length)] : "Say something kind…";
  const hasInterests = Object.values(state.interests).some((v) => v > 0);
  let mode = state.feedMode || (hasInterests ? "foryou" : "newest");
  let posts = [], filter = "", search = "", picture = "", pictures = false;
  screen.innerHTML = `
    <h1>${isWorked ? "What Has Worked" : "Social Space"}</h1>
    <p class="muted">${isWorked ? "Share what helped you, so it can help someone else. Posts that show someone is in danger go to a trained adult, not the feed." : "A moderated space. Everyone uses a made-up name. Every post is checked before it shows."}</p>
    <div class="compose">
      <p class="small">Posting as <b class="ugc" id="myName">${esc(state.pseudonym || "…")}</b> <button class="link small" id="newName">change</button></p>
      <select id="tag" aria-label="Topic">${isWorked ? "" : `<option value="">Topic (you can skip this)</option>`}${topics.map((t) => `<option>${esc(t)}</option>`).join("")}</select>
      <textarea id="text" rows="3" maxlength="1000" placeholder="${esc(prompt)}"></textarea>
      <div id="picPreview"></div>
      <label class="upload" id="picLabel" hidden>
        <input type="file" id="picFile" accept="image/*" hidden>
        + Add a picture
      </label>
      <p class="small muted">${esc(isWorked ? worked.rules : "No names, schools, places or numbers. Be kind: \"It's not your fault\" helps more than \"Why did you…\".")}
        <span id="picRule" hidden>Pictures: no faces, school uniforms or anything that shows where you are. Never nude or sexual pictures. A trained adult checks every picture before it shows.</span></p>
      <button id="post">Post</button>
      <div id="feedback" aria-live="polite"></div>
    </div>
    <div class="row feed-mode">
      <div class="seg" role="group" aria-label="Order">
        <button data-mode="foryou">For you</button><button data-mode="newest">Newest</button>
      </div>
      <button class="link small" id="resetLearn" hidden>Start fresh</button>
    </div>
    <p class="small muted" id="forYouNote" hidden>For you is based on what you liked, posted and hid. It's worked out on this phone only.</p>
    <div class="chips" id="filters"><button class="chip on" data-filter="">All</button>${topics.map((t) => `<button class="chip" data-filter="${esc(t)}">${esc(t)}</button>`).join("")}</div>
    ${isWorked ? `<input id="search" type="search" placeholder="Search tips" aria-label="Search tips">` : ""}
    <div id="feed"><p class="muted small">Loading posts…</p></div>`;

  const setMode = (m) => {
    mode = m; state.feedMode = m; save();
    screen.querySelectorAll("[data-mode]").forEach((b) => b.classList.toggle("on", b.dataset.mode === m));
    document.getElementById("forYouNote").hidden = m !== "foryou";
    document.getElementById("resetLearn").hidden = m !== "foryou" || !Object.keys(state.interests).length;
  };
  const draw = () => {
    let shown = posts.filter((p) => !state.hiddenPosts[p.id] && !state.blocked[p.author] && (!filter || p.tag === filter) && (!search || p.text.toLowerCase().includes(search)));
    if (mode === "foryou") shown = shown.map((p) => [forYouScore(p), p]).sort((a, b) => b[0] - a[0]).map(([, p]) => p);
    document.getElementById("feed").innerHTML = shown.length ? shown.map((p) => `
      <article class="post" data-post="${esc(p.id)}">
        <div class="post-top">
          <p class="meta"><span class="ugc">${esc(p.author)}</span>${p.tag ? " · " + esc(p.tag) : ""} · ${when(p.createdAt)}</p>
          <button class="dots" data-more="${esc(p.id)}" aria-label="More options" aria-expanded="false">⋯</button>
        </div>
        ${p.hasImage ? `<img class="shot" loading="lazy" src="/api/posts/${esc(p.id)}/image" alt="Picture shared with the post">` : ""}
        ${p.text ? `<p class="ugc">${esc(p.text)}</p>` : ""}
        <div class="row">
          <button class="link small" data-like="${esc(p.id)}" aria-pressed="${!!state.liked[p.id]}">${state.liked[p.id] ? (isWorked ? "This helped ✓" : "Liked ✓") : (isWorked ? "This helped" : "Like")} (${p.likes})</button>
          ${isWorked ? "" : `<button class="link small" data-replies="${esc(p.id)}" aria-expanded="${openReplies.has(p.id)}">${p.replies ? `Replies (${p.replies})` : "Reply"}</button>`}
        </div>
        ${isWorked ? "" : `<div class="replies" id="rep-${esc(p.id)}" ${openReplies.has(p.id) ? "" : "hidden"}></div>`}
        <div class="more" id="more-${esc(p.id)}" hidden></div>
      </article>`).join("") : `<p class="muted small">${filter || search ? "No posts match." : "No posts here yet."}</p>`;
    openReplies.forEach((id) => document.getElementById("rep-" + id) && loadReplies(id));
  };

  // Replies: words only, checked like posts, public in the space (never private messages).
  // The person who wrote the post can hide replies under it.
  const openReplies = new Set();
  const loadReplies = async (id) => {
    const box = document.getElementById("rep-" + id);
    if (!box) return;
    const draft = box.querySelector("textarea")?.value || "";
    let r;
    try { r = await api("GET", `/api/posts/${id}/replies${state.myPosts[id] ? "?owner=" + encodeURIComponent(state.myPosts[id]) : ""}`); }
    catch { box.innerHTML = `<p class="small">Replies didn't load. <button class="link small" data-replies-retry="${esc(id)}">Try again</button></p>`; return; }
    box.innerHTML = `
      ${r.replies.filter((x) => !state.blocked[x.author]).map((x) => `<div class="reply" data-reply="${esc(x.id)}" data-author="${esc(x.author)}">
        <div class="post-top"><p class="meta"><span class="ugc">${esc(x.author)}</span> · ${when(x.createdAt)}</p>
          <button class="dots" data-rmore="${esc(x.id)}" aria-label="More options">⋯</button></div>
        <p class="ugc">${esc(x.text)}</p>
        <div class="more" id="rmore-${esc(x.id)}" hidden></div>
      </div>`).join("") || `<p class="small muted">No replies yet. Be the first to say something kind.</p>`}
      <div class="chips starters">${feedTopics.replyStarters.map((t) => `<button class="chip" data-starter="${esc(id)}">${esc(t)}</button>`).join("")}</div>
      <textarea rows="2" maxlength="500" data-reply-text="${esc(id)}" placeholder="Write a kind reply" aria-label="Your reply">${esc(draft)}</textarea>
      <div class="row"><button class="small-btn" data-send-reply="${esc(id)}">Reply as ${esc(state.pseudonym || "you")}</button></div>
      <div class="small" id="rfb-${esc(id)}" aria-live="polite"></div>`;
    box.dataset.mine = r.mine ? "1" : "";
  };
  // Quietly tries again (the server may be waking up); the note shows only if it still fails.
  const load = async (tries = 3) => {
    try {
      const r = await api("GET", `/api/posts?space=${kind}`);
      posts = r.posts; pictures = r.pictures;
      document.getElementById("picLabel").hidden = !pictures;
      document.getElementById("picRule").hidden = !pictures;
      draw();
    } catch {
      const feed = document.getElementById("feed");
      if (!feed) return;
      if (tries > 1) return setTimeout(() => load(tries - 1), 4000);
      feed.innerHTML = `<p class="small">Posts didn't load. <button class="link small" id="reload">Try again</button></p>`;
      document.getElementById("reload").onclick = () => { feed.innerHTML = `<p class="muted small">Loading posts…</p>`; load(); };
    }
  };
  setMode(mode);
  load();

  screen.querySelectorAll("[data-mode]").forEach((b) => b.onclick = () => { setMode(b.dataset.mode); draw(); });
  document.getElementById("resetLearn").onclick = () => { state.interests = {}; save(); setMode(mode); draw(); };
  (meReady || ensureMe()).then(() => { const n = document.getElementById("myName"); if (n) n.textContent = state.pseudonym || "…"; });
  document.getElementById("newName").onclick = async () => {
    const fb = document.getElementById("feedback");
    if (state.nameNext && new Date(state.nameNext) > new Date()) {
      fb.innerHTML = `<p class="notice">You can change your name once a month. Next time: ${new Date(state.nameNext).toLocaleDateString([], { day: "numeric", month: "long" })}.</p>`;
      return;
    }
    if (!confirm("You can change your name once a month. A new made-up name will be picked for you. Change it now?")) return;
    try {
      const r = await api("POST", "/api/me/name", { device: await needMe() });
      state.pseudonym = r.name; state.nameNext = r.nextChange; save();
      document.getElementById("myName").textContent = r.name;
      fb.innerHTML = `<p class="notice">You're now ${esc(r.name)}.</p>`;
    } catch (err) { fb.innerHTML = `<p class="notice">${esc(err.message)}</p>`; }
  };
  document.getElementById("filters").onclick = (e) => {
    const b = e.target.closest("[data-filter]"); if (!b) return;
    filter = b.dataset.filter;
    if (filter) learn(filter, "topic");
    document.querySelectorAll("#filters .chip").forEach((c) => c.classList.toggle("on", c === b));
    draw();
  };
  if (isWorked) document.getElementById("search").oninput = (e) => { search = e.target.value.trim().toLowerCase(); draw(); };

  // One picture per post, made smaller on the phone.
  const drawPicture = () => {
    document.getElementById("picPreview").innerHTML = picture
      ? `<span class="file"><img class="thumb" src="${picture}" alt="Your picture"><button class="link small" id="picRemove">Remove</button></span>` : "";
    if (picture) document.getElementById("picRemove").onclick = () => { picture = ""; drawPicture(); };
  };
  document.getElementById("picFile").onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = "";
    if (!f || !f.type.startsWith("image/")) return;
    try {
      picture = await shrinkPicture(f, 1080);
      if (picture.length > 650_000) picture = await shrinkPicture(f, 720);
    } catch { picture = ""; document.getElementById("feedback").innerHTML = `<p class="notice">This picture can't be used. Try another one.</p>`; }
    drawPicture();
  };

  document.getElementById("post").onclick = async (e) => {
    const text = document.getElementById("text").value.trim();
    const tag = document.getElementById("tag").value;
    const fb = document.getElementById("feedback");
    if (!text && !picture) return;
    e.target.disabled = true;
    fb.innerHTML = picture ? `<p class="small muted">Checking your picture…</p>` : "";
    try {
      const r = await api("POST", "/api/posts", { space: kind, device: await needMe(), text, tag, image: picture || undefined });
      followLanguage(r.language);
      if (r.status === "sent_back") { fb.innerHTML = `<p class="notice">${esc(t(r.message))}</p>`; return; }
      if (r.ownerToken) { state.myPosts[r.post?.id || r.postId] = r.ownerToken; save(); }
      document.getElementById("text").value = ""; picture = ""; drawPicture();
      learn(tag, "post");
      if (r.status === "published") { fb.innerHTML = ""; await load(); return; }
      if (r.status === "with_adult" || r.status === "picture_blocked") {
        rememberRequest({ id: r.caseId, token: r.token, type: "danger", createdAt: new Date().toISOString() });
        fb.innerHTML = `<div class="notice care"><p>${withCalls(t(r.message))}</p>${r.status === "with_adult" ? `<p class="small">${esc(t("A trained adult will see it and can reply to you privately."))}</p>` : ""}
          <a href="#talk/${esc(r.caseId)}">${esc(t("Open your conversation"))}</a>${helpNumbers(2)}</div>`;
        return;
      }
      fb.innerHTML = `<p class="notice">${esc(t(r.message))}</p>`;
    } catch (err) { fb.innerHTML = `<p class="notice">${esc(err.message)}</p>`; }
    finally { e.target.disabled = false; }
  };

  // Likes, and the ⋯ menu: report (with a reason) or hide for me.
  document.getElementById("feed").onclick = async (e) => {
    const el = (sel) => e.target.closest(sel);
    const post = (id) => posts.find((p) => p.id === id);
    let b;
    if ((b = el("[data-replies]")) || (b = el("[data-replies-retry]"))) {
      const id = b.dataset.replies || b.dataset.repliesRetry, box = document.getElementById("rep-" + id);
      if (b.dataset.replies && openReplies.has(id)) { openReplies.delete(id); box.hidden = true; b.setAttribute("aria-expanded", "false"); return; }
      openReplies.add(id); box.hidden = false; b.setAttribute("aria-expanded", "true");
      box.innerHTML = `<p class="small muted">Loading replies…</p>`;
      return loadReplies(id);
    }
    if ((b = el("[data-starter]"))) {
      const ta = document.querySelector(`textarea[data-reply-text="${b.dataset.starter}"]`);
      ta.value = (ta.value ? ta.value.trimEnd() + " " : "") + b.textContent; ta.focus();
      return;
    }
    if ((b = el("[data-send-reply]"))) {
      const id = b.dataset.sendReply, ta = document.querySelector(`textarea[data-reply-text="${id}"]`), fbx = document.getElementById("rfb-" + id);
      const text = ta.value.trim();
      if (!text) return;
      b.disabled = true;
      try {
        const r = await api("POST", `/api/posts/${id}/replies`, { device: await needMe(), text });
        followLanguage(r.language);
        if (r.status === "sent_back") { fbx.innerHTML = `<p class="notice">${esc(t(r.message))}</p>`; return; }
        ta.value = "";
        learn(post(id)?.tag, "post");
        if (r.status === "published") { if (r.replyId) { state.myReplies[r.replyId] = true; save(); } post(id).replies++; const cb = document.querySelector(`[data-replies="${id}"]`); if (cb) cb.textContent = `Replies (${post(id).replies})`; return loadReplies(id); }
        if (r.status === "with_adult") {
          rememberRequest({ id: r.caseId, token: r.token, type: "danger", createdAt: new Date().toISOString() });
          fbx.innerHTML = `<div class="notice care"><p>${withCalls(t(r.message))}</p><a href="#talk/${esc(r.caseId)}">${esc(t("Open your conversation"))}</a></div>`;
          return;
        }
        fbx.innerHTML = `<p class="notice">${esc(t(r.message))}</p>`;
      } catch (err) { fbx.innerHTML = `<p class="notice">${esc(err.message)}</p>`; }
      finally { b.disabled = false; }
      return;
    }
    if ((b = el("[data-rmore]"))) {
      const id = b.dataset.rmore, box = document.getElementById("rmore-" + id);
      const mine = !!b.closest(".replies").dataset.mine;
      if (!box.hidden) { box.hidden = true; return; }
      box.hidden = false;
      const author = b.closest(".reply").dataset.author;
      box.innerHTML = state.myReplies[id] ? `<button class="link" data-rdelete="${esc(id)}">Delete my reply</button>`
        : `${mine ? `<button class="link" data-rhide="${esc(id)}">Hide this reply from my post</button>` : ""}
        <button class="link" data-block="${esc(author)}">Block ${esc(author)}</button>
        <p class="small"><b>Report this reply:</b></p>
        ${REPORT_REASONS.map(([k, label]) => `<button class="link" data-rreport="${esc(id)}" data-why="${k}">${esc(label)}</button>`).join("")}`;
      return;
    }
    if ((b = el("[data-rdelete]"))) {
      const id = b.dataset.rdelete, postId = b.closest(".replies").id.slice(4);
      if (!confirm("Delete your reply?")) return;
      try {
        await api("POST", `/api/replies/${id}/delete`, { device: state.device });
        delete state.myReplies[id]; save();
        post(postId).replies = Math.max(0, post(postId).replies - 1);
        const cb = document.querySelector(`[data-replies="${postId}"]`); if (cb) cb.textContent = post(postId).replies ? `Replies (${post(postId).replies})` : "Reply";
        await loadReplies(postId);
      } catch (err) { alert(err.message); }
      return;
    }
    if ((b = el("[data-rhide]")) || (b = el("[data-rreport]"))) {
      const id = b.dataset.rhide || b.dataset.rreport, postId = b.closest(".replies").id.slice(4);
      try {
        if (b.dataset.rhide) await api("POST", `/api/replies/${id}/hide`, { owner: state.myPosts[postId] });
        else await api("POST", `/api/replies/${id}/report`, { device: state.device, reason: b.dataset.why });
        post(postId).replies = Math.max(0, post(postId).replies - 1);
        const cb = document.querySelector(`[data-replies="${postId}"]`); if (cb) cb.textContent = post(postId).replies ? `Replies (${post(postId).replies})` : "Reply";
        await loadReplies(postId);
        document.getElementById("rfb-" + postId).innerHTML = `<p class="notice">${b.dataset.rhide ? "Hidden from your post." : "Thanks for telling us. The reply is hidden until a trained adult checks it."}</p>`;
      } catch (err) { alert(err.message); }
      return;
    }
    if ((b = el("[data-like]"))) {
      const id = b.dataset.like;
      const undo = !!state.liked[id];
      b.disabled = true;
      if (undo) delete state.liked[id]; else state.liked[id] = true;
      learn(post(id)?.tag, undo ? "unlike" : "like");
      try { const r = await api("POST", `/api/posts/${id}/${undo ? "unlike" : "like"}`, {}); post(id).likes = r.likes; } catch { /* fine */ }
      draw();
    } else if ((b = el("[data-more]"))) {
      const box = document.getElementById("more-" + b.dataset.more);
      const open = box.hidden;
      document.querySelectorAll("#feed .more").forEach((m) => { m.hidden = true; });
      document.querySelectorAll("#feed [data-more]").forEach((m) => m.setAttribute("aria-expanded", "false"));
      if (!open) return;
      box.hidden = false; b.setAttribute("aria-expanded", "true");
      const p = post(b.dataset.more);
      box.innerHTML = state.myPosts[b.dataset.more]
        ? `<button class="link" data-delete="${esc(b.dataset.more)}">Delete my post</button>`
        : `<button class="link" data-report-start="${esc(b.dataset.more)}">Report this post</button>
        <button class="link" data-hide="${esc(b.dataset.more)}">Hide this post for me</button>
        <button class="link" data-block="${esc(p?.author || "")}">Block ${esc(p?.author || "this person")}</button>`;
    } else if ((b = el("[data-delete]"))) {
      if (!confirm("Delete your post? It will disappear for everyone.")) return;
      try { await api("POST", `/api/posts/${b.dataset.delete}/delete`, { device: state.device }); posts = posts.filter((p) => p.id !== b.dataset.delete); draw(); }
      catch (err) { alert(err.message); }
    } else if ((b = el("[data-block]"))) {
      blockPerson(b.dataset.block) && draw();
    } else if ((b = el("[data-hide]"))) {
      state.hiddenPosts[b.dataset.hide] = true; learn(post(b.dataset.hide)?.tag, "hide"); draw();
    } else if ((b = el("[data-report-start]"))) {
      const id = b.dataset.reportStart;
      document.getElementById("more-" + id).innerHTML = `<p class="small"><b>What's wrong with it?</b></p>
        ${REPORT_REASONS.map(([k, label]) => `<button class="link" data-report="${esc(id)}" data-why="${k}">${esc(label)}</button>`).join("")}
        <button class="link small muted" data-more="${esc(id)}">Cancel</button>`;
    } else if ((b = el("[data-report]"))) {
      const id = b.dataset.report, why = b.dataset.why, box = document.getElementById("more-" + id);
      try {
        await api("POST", `/api/posts/${id}/report`, { device: state.device, reason: why });
        learn(post(id)?.tag, "report");
        posts = posts.filter((p) => p.id !== id); draw();
        const thanks = `<p class="notice">Thanks for telling us. The post is hidden until a trained adult checks it.${why === "danger" || why === "sexual" ? ` If it's about you, <a href="#talk">talk to someone</a>.` : ""}</p>`;
        document.getElementById("feedback").innerHTML = thanks;
        document.getElementById("feedback").scrollIntoView({ behavior: "smooth", block: "center" });
      } catch (err) { box.insertAdjacentHTML("beforeend", `<p class="small">${esc(err.message)}</p>`); }
    }
  };
}

// ---------- Talk to someone ----------
// A trained adult at GRIT reads the message in their dashboard and replies here.
// Only this phone has the code to see the conversation.
function rememberRequest(r) {
  state.myRequests = [r, ...state.myRequests.filter((x) => x.id !== r.id)].slice(0, 20);
  save();
}
const STATUS_YOUNG = { new: "Waiting for a trained adult", taken: "A trained adult is with you", done: "Closed. You can write again any time." };
const TOPICS = ["Someone is pressuring me", "Pictures of me were shared", "Bullying", "Someone I met online", "A scam", "I'm not okay", "Something else"];

async function talk(id) {
  if (id) return conversation(id);
  screen.innerHTML = `
    <h1>${esc(t("Talk to someone"))}</h1>
    <p class="muted">${esc(t("Only if you want to. A trained adult at GRIT reads your message and replies here. You don't need to give your real name, and you can stop any time."))}</p>
    <p class="note small">${withCalls(t("In danger right now? Call the police on 10111 or Childline on 116. This chat is not an emergency service."))}</p>
    <div id="mine"></div>
    <div class="compose">
      <p class="small"><b>What's it about?</b> (you can skip this)</p>
      <div class="chips" id="topics">${TOPICS.map((t) => `<button class="chip" data-topic="${esc(t)}">${esc(t)}</button>`).join("")}</div>
      <textarea id="talkText" rows="4" maxlength="1000" placeholder="Write as much or as little as you want."></textarea>
      <p class="small muted">${esc(t("Please don't share your full name, school, address or pictures."))}</p>
      <button id="talkSend">Send to a trained adult</button>
      <div id="talkOut" aria-live="polite"></div>
    </div>
    <h2 class="section">Or call, free</h2>
    ${helpNumbers(help.numbers.length)}
    <button class="link" data-go="home">Not now</button>`;
  let topic = "";
  document.getElementById("topics").onclick = (e) => {
    const b = e.target.closest("[data-topic]"); if (!b) return;
    topic = topic === b.dataset.topic ? "" : b.dataset.topic;
    document.querySelectorAll("#topics .chip").forEach((c) => c.classList.toggle("on", c.dataset.topic === topic));
  };
  document.getElementById("talkSend").onclick = async (e) => {
    const text = document.getElementById("talkText").value.trim();
    if (!text) { document.getElementById("talkOut").innerHTML = `<p class="small">Write a message first. Even "hi" is fine.</p>`; return; }
    e.target.disabled = true;
    try {
      const r = await api("POST", "/api/talk", { device: state.device, topic, text });
      rememberRequest({ id: r.caseId, token: r.token, type: "talk", createdAt: r.request.createdAt });
      location.hash = "talk/" + r.caseId;
    } catch (err) { document.getElementById("talkOut").innerHTML = `<p class="notice">${esc(err.message)}</p>`; e.target.disabled = false; }
  };
  if (!state.myRequests.length) return;
  const rows = await Promise.all(state.myRequests.map(async (m) => {
    try { return { m, r: (await api("GET", `/api/cases/${m.id}?token=${encodeURIComponent(m.token)}`)).request }; } catch { return null; }
  }));
  const ok = rows.filter(Boolean);
  if (!document.getElementById("mine")) return;
  document.getElementById("mine").innerHTML = ok.length ? `<h2 class="section">Your conversations</h2>${ok.map(({ m, r }) => {
    const last = r.messages[r.messages.length - 1];
    return `<a class="card mine" href="#talk/${esc(m.id)}"><b>${esc(STATUS_YOUNG[r.status])}</b><span>${last ? (last.from === "adult" ? "Trained adult" : "You") + ": <span class=ugc>" + esc(last.text.slice(0, 60)) + "</span>" : ""} · ${when(last?.at || r.createdAt)}</span></a>`;
  }).join("")}` : "";
}

async function conversation(id) {
  const mine = state.myRequests.find((m) => m.id === id);
  if (!mine) { screen.innerHTML = `<p>This conversation isn't on this phone.</p><a href="#talk">Back</a>`; return; }
  screen.innerHTML = `
    <p><a href="#talk">← Talk to someone</a></p>
    <h1>Your conversation</h1>
    <p class="small muted" id="convStatus"></p>
    <div class="chat" id="chat"></div>
    <div class="compose">
      <textarea id="reply" rows="2" maxlength="1000" placeholder="Write a message"></textarea>
      <button id="send">Send</button>
      <div id="convOut" aria-live="polite"></div>
    </div>
    <p class="small muted">In danger right now? Call <a href="tel:10111">10111</a> or Childline <a href="tel:116">116</a>.</p>`;
  let count = -1;
  const draw = (r) => {
    document.getElementById("convStatus").textContent = STATUS_YOUNG[r.status] + (r.status === "new" ? ". We'll reply here as soon as we can." : "");
    if (r.messages.length === count) return;
    count = r.messages.length;
    const chat = document.getElementById("chat");
    chat.innerHTML = r.messages.map((m) => `<div class="bubble ${m.from}"><p class="ugc">${esc(m.text)}</p><span>${esc(t(m.from === "adult" ? "Trained adult" : "You"))} · ${when(m.at)}</span></div>`).join("");
    chat.lastElementChild?.scrollIntoView({ block: "end" });
  };
  const load = async () => {
    try { draw((await api("GET", `/api/cases/${id}?token=${encodeURIComponent(mine.token)}`)).request); }
    catch { document.getElementById("convStatus").textContent = "Can't connect right now. We'll keep trying."; }
  };
  await load();
  poll = setInterval(() => { if (document.getElementById("chat")) load(); else clearInterval(poll); }, 5000);
  document.getElementById("send").onclick = async (e) => {
    const box = document.getElementById("reply"), text = box.value.trim();
    if (!text) return;
    e.target.disabled = true;
    try { draw((await api("POST", `/api/cases/${id}/messages`, { token: mine.token, text })).request); box.value = ""; document.getElementById("convOut").innerHTML = ""; }
    catch (err) { document.getElementById("convOut").innerHTML = `<p class="notice">${esc(err.message)}</p>`; }
    finally { e.target.disabled = false; }
  };
}

// ---------- Trained adults' dashboard ----------
// Who reached out, who took it, and when it was done: one shared list for the whole team.
const TYPE_LABEL = { alert: "PANIC ALERT", danger: "POSSIBLE DANGER (post)", talk: "Talk to someone", review: "Post check" };
const OUTCOMES = ["Supported, no further action", "Referred to Childline", "Referred to GBV Command Centre", "Referred to police", "Referred to social worker", "No reply from the young person", "Other"];
let adultFilter = "open";

// ---------- Panic alarm on the trained adults' page ----------
// Free, no phone service needed: keep this page open (on a phone or laptop) and a new panic alert
// sounds an alarm, vibrates and shows a notification. Browsers only allow sound after a tap,
// so the adult taps "Turn on the alarm" once.
let seenAlerts = null;
let alarmOn = false;
let audio = null;
function soundAlarm(name) {
  try {
    audio ||= new AudioContext();
    audio.resume();
    for (let i = 0; i < 6; i++) {          // six loud beeps, high and low, about 3 seconds
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = "square"; o.frequency.value = i % 2 ? 660 : 990;
      g.gain.value = 0.25;
      o.connect(g); g.connect(audio.destination);
      o.start(audio.currentTime + i * 0.5); o.stop(audio.currentTime + i * 0.5 + 0.35);
    }
  } catch { /* no sound on this device */ }
  navigator.vibrate?.([600, 200, 600, 200, 600]);
  if (window.Notification?.permission === "granted") new Notification("Safe Space panic alert", { body: `${name} pressed the panic button. Open the trained adults page.`, requireInteraction: true });
}
function checkNewAlerts(cases) {
  const alerts = cases.filter((c) => c.type === "alert" && c.status === "new");
  if (seenAlerts === null) { seenAlerts = new Set(alerts.map((c) => c.id)); return; }  // first load: no alarm for old ones
  const fresh = alerts.filter((c) => !seenAlerts.has(c.id));
  fresh.forEach((c) => seenAlerts.add(c.id));
  if (fresh.length && alarmOn) soundAlarm(fresh[0].pseudonym);
}
// "Translate for me": a young person's words in English, for the adult only. Kept while the page is open.
const adultTexts = new Map(), adultEnglish = new Map();
let canTranslate = null;
function translateLink(key, text) {
  adultTexts.set(key, text);
  if (!canTranslate) return "";
  const done = adultEnglish.get(key);
  return done ? `<p class="english small"><b>In English</b>${done.language ? " (from " + esc(done.language) + ")" : ""}: ${esc(done.english)}</p>`
    : `<button class="link small" data-tr="${esc(key)}">Translate for me</button>`;
}

async function adult() {
  const token = sessionStorage.getItem("adultToken");
  if (!token) return adultLogin();
  let r;
  try { r = await api("GET", "/api/adult/cases", null, token); }
  catch (err) { if (err.status === 401) { sessionStorage.removeItem("adultToken"); return adultLogin(); } screen.innerHTML = `<p>${esc(err.message)}</p>`; return; }
  const { me, cases, missing = [] } = r;
  checkNewAlerts(cases);
  if (canTranslate === null) canTranslate = await api("GET", "/api/status").then((x) => x.translate).catch(() => false);
  const open = cases.filter((c) => c.status !== "done");
  const lists = { open, mine: open.filter((c) => c.takenBy === me), done: cases.filter((c) => c.status === "done") };
  const newUrgent = open.filter((c) => c.status === "new" && (["alert", "danger"].includes(c.type) || c.urgent)).length;
  document.title = newUrgent ? `(${newUrgent}) Urgent` : "Trained adults";
  const opened = new Set([...screen.querySelectorAll("details.case[open]")].map((d) => d.dataset.id));
  const drafts = Object.fromEntries([...screen.querySelectorAll("textarea[data-reply]")].map((t) => [t.dataset.reply, t.value]));
  screen.innerHTML = `
    <div class="row"><h1>Trained adults</h1><span class="small muted">Logged in as <b>${esc(me)}</b> · <button class="link small" id="logout">Log out</button></span></div>
    <p class="small muted">Young people only see "a trained adult". Never share your own phone number or social media. "Person 4F2A" labels are private to the team: they show it's the same phone, never who it is.</p>
    <p class="small">${alarmOn ? `🔔 <b>Alarm on.</b> Keep this page open: a new panic alert sounds an alarm. <button class="link small" id="alarmTest">Test it</button>` : `<button id="alarmOn">🔔 Turn on the panic alarm</button> <span class="muted">Keep this page open, and a new panic alert sounds an alarm on this device.</span>`}</p>
    <div class="chips">
      <button class="chip ${adultFilter === "open" ? "on" : ""}" data-f="open">Open (${open.length})</button>
      <button class="chip ${adultFilter === "mine" ? "on" : ""}" data-f="mine">Mine (${lists.mine.length})</button>
      <button class="chip ${adultFilter === "done" ? "on" : ""}" data-f="done">Done (${lists.done.length})</button>
    </div>
    ${lists[adultFilter].length ? lists[adultFilter].map((c) => caseCard(c, me, opened.has(c.id), drafts[c.id])).join("") : `<p class="muted">Nothing here.</p>`}
    ${missing.length ? `<h2 class="section">Control Centre steps people couldn't find</h2>
      <p class="small muted">Check these on a real phone, fix the steps in data/control-guide.json, then mark them fixed.</p>
      <ul class="sources">${missing.map((x) => `<li><b>${esc(x.app)}:</b> ${esc(x.title)} <span class="small muted">· ${x.device === "iphone" ? "iPhone" : "Android"} · ${x.count} ${x.count === 1 ? "time" : "times"}</span> <button class="link small" data-fixed="${esc(x.id)}">Fixed</button></li>`).join("")}</ul>` : ""}
    <p class="small muted">Refreshes every ${alarmOn ? 10 : 15} seconds.</p>`;
  screen.querySelectorAll("[data-f]").forEach((b) => b.onclick = () => { adultFilter = b.dataset.f; adult(); });
  document.getElementById("alarmOn")?.addEventListener("click", async () => {
    alarmOn = true;
    try { audio ||= new AudioContext(); await audio.resume(); } catch { /* no sound */ }
    if (window.Notification && Notification.permission === "default") await Notification.requestPermission().catch(() => {});
    adult();
  });
  document.getElementById("alarmTest")?.addEventListener("click", () => soundAlarm("Test"));
  screen.querySelectorAll("[data-fixed]").forEach((b) => b.onclick = async () => {
    b.disabled = true;
    try { await api("POST", `/api/adult/missing/${b.dataset.fixed}/fixed`, {}, token); } catch (err) { alert(err.message); }
    adult();
  });
  document.getElementById("logout").onclick = () => { sessionStorage.removeItem("adultToken"); document.title = "Safe Space"; adultLogin(); };
  screen.querySelectorAll("[data-act]").forEach((b) => b.onclick = async () => {
    const id = b.dataset.id, act = b.dataset.act, body = {};
    if (act === "message") { body.text = screen.querySelector(`textarea[data-reply="${id}"]`).value.trim(); if (!body.text) return; }
    if (act === "done") body.outcome = screen.querySelector(`select[data-outcome="${id}"]`).value;
    if (act === "take" && b.dataset.other && !confirm(`${b.dataset.other} has this request. Take it over?`)) return;
    if (act === "remove" && !confirm("Remove this post?")) return;
    if (act === "pause" && !confirm("Pause this person from posting and replying for 7 days? They can still talk to a trained adult.")) return;
    b.disabled = true;
    try { await api("POST", `/api/adult/cases/${id}/${act}`, body, token); if (act === "message") screen.querySelector(`textarea[data-reply="${id}"]`).value = ""; }
    catch (err) { alert(err.message); }
    adult();
  });
  screen.querySelectorAll("[data-tr]").forEach((b) => b.onclick = async () => {
    b.disabled = true; b.textContent = "Translating…";
    try { adultEnglish.set(b.dataset.tr, await api("POST", "/api/adult/translate", { text: adultTexts.get(b.dataset.tr) }, token)); b.outerHTML = translateLink(b.dataset.tr, adultTexts.get(b.dataset.tr)); }
    catch (err) { b.disabled = false; b.textContent = "Translate for me"; alert(err.message); }
  });
  clearInterval(poll);
  poll = setInterval(() => {
    const typing = document.activeElement?.matches?.("textarea, select");
    if (location.hash.startsWith("#adult") && !typing) adult();
  }, alarmOn ? 10000 : 15000);
}

function caseCard(c, me, isOpen, draft = "") {
  const urgent = ["alert", "danger"].includes(c.type) || !!c.urgent;
  const status = c.status === "new" ? `<b class="bad">New: nobody has taken it yet</b>`
    : c.status === "taken" ? `Taken by <b>${esc(c.takenBy)}</b> · ${clock(c.takenAt)}`
    : `Done by <b>${esc(c.doneBy)}</b> · ${clock(c.doneAt)} · ${esc(c.outcome)}`;
  const chat = c.type !== "review";
  return `<details class="case post ${urgent && c.status !== "done" ? "urgent" : ""}" data-id="${esc(c.id)}" ${isOpen ? "open" : ""}>
    <summary>
      <span class="meta">${c.urgent ? "URGENT REPORT" : c.type === "review" && c.reply ? "Reply to check" : c.type === "review" && c.post?.hasImage ? "Picture to check" : TYPE_LABEL[c.type]} · ${esc(c.pseudonym)} · reached out ${clock(c.createdAt)}</span><br>
      <span class="small">${status}</span>
      ${c.topic ? `<br><span class="small muted">About: ${esc(c.topic)}</span>` : ""}
      ${c.location ? `<br><span class="small"><b class="bad">📍 Location</b> <a href="https://www.google.com/maps?q=${encodeURIComponent(c.location.lat + "," + c.location.lng)}" target="_blank" rel="noopener">Open map</a> · within about ${esc(c.location.accuracy)} m · updated ${clock(c.location.at)}</span>` : c.type === "alert" && c.locationDenied ? `<br><span class="small muted">Location not shared</span>` : ""}
      ${c.person ? `<br><span class="small muted" title="A private label for the team. Young people never see it.">${esc(c.person.label)} · this week: ${c.person.notShown} post${c.person.notShown === 1 ? "" : "s"} or replies not shown · ${c.person.requests} request${c.person.requests === 1 ? "" : "s"} for help</span>${c.person.notShown >= 3 ? ` <b class="bad small">Keep an eye on this person</b>` : ""}${c.person.pausedUntil ? ` <b class="small">Paused until ${clock(c.person.pausedUntil)}</b>` : ""}` : ""}
    </summary>
    ${c.reason ? `<p class="small muted">${esc(c.reason)}${c.space ? " · in " + (c.space === "worked" ? "What Has Worked" : "Social Space") : ""}</p>` : ""}
    ${c.reply ? `<p class="small muted">In reply to: <span class="ugc">${esc((c.post?.text || "a post").slice(0, 140))}</span></p>` : ""}
    ${c.reply && !chat ? `<blockquote>${esc(c.reply.text)}</blockquote>${translateLink(c.id + ":reply", c.reply.text)}` : ""}
    ${c.post && !chat && !c.reply ? `${c.post.image ? `<img class="shot" src="${esc(c.post.image)}" alt="The picture in this post">` : c.post.hasImage ? `<p class="small muted">The post had a picture.</p>` : ""}${c.post.text ? `<blockquote>${esc(c.post.text)}</blockquote>${translateLink(c.id + ":post", c.post.text)}` : ""}` : ""}
    ${chat ? `<div class="chat">${c.messages.map((m, i) => `<div class="bubble ${m.from === "adult" ? "adult" : "young"}"><p>${esc(m.text)}</p>${m.from === "adult" ? "" : translateLink(c.id + ":" + i, m.text)}<span>${m.from === "adult" ? esc(m.name) : esc(c.pseudonym)} · ${clock(m.at)}</span></div>`).join("") || `<p class="small muted">No messages yet.</p>`}</div>
      <textarea data-reply="${esc(c.id)}" rows="2" placeholder="Reply to ${esc(c.pseudonym)}">${esc(draft)}</textarea>
      <div class="row"><button data-act="message" data-id="${esc(c.id)}">Send reply</button></div>` : ""}
    <div class="row">
      ${c.status !== "done" && c.takenBy !== me ? `<button data-act="take" data-id="${esc(c.id)}" ${c.takenBy ? `data-other="${esc(c.takenBy)}"` : ""}>${c.takenBy ? "Take over" : "Take this"}</button>` : ""}
      ${c.status === "taken" && c.takenBy === me ? `<button class="link small" data-act="release" data-id="${esc(c.id)}">Give back to the team</button>` : ""}
      ${c.person && c.type !== "alert" && c.type !== "talk" ? (c.person.pausedUntil ? `<button class="link small" data-act="unpause" data-id="${esc(c.id)}">Let them post again</button>` : `<button class="link small" data-act="pause" data-id="${esc(c.id)}">Pause ${esc(c.person.label)} from posting (7 days)</button>`) : ""}
      ${c.type === "review" && c.status !== "done" ? `<button data-act="publish" data-id="${esc(c.id)}">Publish</button><button data-act="remove" data-id="${esc(c.id)}">Remove</button>` : ""}
    </div>
    ${chat && c.status !== "done" ? `<div class="row"><select data-outcome="${esc(c.id)}" aria-label="Outcome">${OUTCOMES.map((o) => `<option>${o}</option>`).join("")}</select>
      <button data-act="done" data-id="${esc(c.id)}">Mark done</button></div>` : ""}
    <details class="small"><summary>History</summary><ul>${c.log.map((l) => `<li>${clock(l.at)} · ${esc(l.by)}: ${esc(l.what)}</li>`).join("")}</ul></details>
  </details>`;
}

function adultLogin() {
  clearInterval(poll);
  screen.innerHTML = `
    <h1>Trained adults</h1>
    <p class="muted">For the GRIT team only.</p>
    <form id="login" class="compose">
      <label class="small">Name <input id="aName" autocomplete="username" required></label>
      <label class="small">Password <input id="aPass" type="password" autocomplete="current-password" required></label>
      <button>Log in</button>
      <p class="small" id="loginOut" aria-live="polite"></p>
    </form>
    <p><a href="#home">Back to the app</a></p>`;
  document.getElementById("login").onsubmit = async (e) => {
    e.preventDefault();
    try {
      const r = await api("POST", "/api/adult/login", { name: document.getElementById("aName").value, password: document.getElementById("aPass").value });
      sessionStorage.setItem("adultToken", r.token); adult();
    } catch (err) { document.getElementById("loginOut").textContent = err.message; }
  };
}

// ---------- Panic: share location ----------
// Right away, then every 30 seconds for up to 30 minutes, until "Stop sharing" or the request is closed.
let locationWatch = null;
function stopSharing() {
  if (locationWatch !== null) navigator.geolocation.clearWatch(locationWatch);
  locationWatch = null;
  document.getElementById("locBar")?.remove();
}
function shareLocation(caseId, token) {
  const send = (body) => api("POST", `/api/cases/${caseId}/location`, { token, ...body }).then((r) => { if (r.stop) stopSharing(); }).catch(() => {});
  if (!navigator.geolocation) return send({ denied: true });
  stopSharing();
  let last = 0;
  const started = Date.now();
  const got = (p) => {
    if (Date.now() - started > 30 * 60_000) return stopSharing();
    if (Date.now() - last < 30_000) return;
    last = Date.now();
    send({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy });
  };
  navigator.geolocation.getCurrentPosition(got, () => send({ denied: true }), { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
  locationWatch = navigator.geolocation.watchPosition((p) => got(p), () => {}, { enableHighAccuracy: true, maximumAge: 30000 });
  const bar = document.createElement("div");
  bar.id = "locBar";
  bar.className = "locbar";
  bar.innerHTML = `<span>${esc(t("Sharing your location with GRIT"))}</span> <button class="link">${esc(t("Stop sharing"))}</button>`;
  bar.querySelector("button").onclick = stopSharing;
  document.body.appendChild(bar);
}

// ---------- Discreet panic button and quick exit ----------
function closeSheet() { document.getElementById("panicSheet").hidden = true; }
function setUpPanic() {
  const sheet = document.getElementById("panicSheet");
  const cover = document.getElementById("cover");
  document.getElementById("sheetNumbers").innerHTML = helpNumbers(3);
  document.getElementById("panicBtn").onclick = () => { sheet.hidden = false; document.getElementById("alertOut").textContent = ""; };
  document.getElementById("closeSheet").onclick = closeSheet;
  // Say what really happens: with a GRIT phone set, it rings straight away.
  api("GET", "/api/status").then((s) => {
    if (s.panicCall) document.getElementById("panicInfo").textContent = t("GRIT's phone rings straight away, and gets your location if you allow it. You don't have to talk. It does not call the police: in danger right now, call 10111.");
  }).catch(() => {});
  // Let people allow location before an emergency, so the panic button doesn't have to ask.
  const ready = document.getElementById("locReady");
  if (navigator.geolocation) {
    navigator.permissions?.query({ name: "geolocation" }).then((p) => { ready.hidden = p.state === "granted"; }).catch(() => { ready.hidden = false; });
    ready.onclick = () => navigator.geolocation.getCurrentPosition(
      () => { ready.hidden = true; document.getElementById("alertOut").textContent = t("Location is on for the panic button."); },
      () => { document.getElementById("alertOut").textContent = t("Location is off. You can still press the panic button."); },
      { timeout: 15000 });
  }
  document.getElementById("sendAlert").onclick = async (e) => {
    e.target.disabled = true;
    const out = document.getElementById("alertOut");
    try {
      const r = await api("POST", "/api/alert", { device: state.device });
      rememberRequest({ id: r.caseId, token: r.token, type: "alert", createdAt: r.request.createdAt });
      shareLocation(r.caseId, r.token);
      closeSheet(); location.hash = "talk/" + r.caseId;
    } catch (err) { out.textContent = err.message + " " + t("Please call Childline on 116."); }
    finally { e.target.disabled = false; }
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
    if (taps >= 3) { cover.hidden = true; document.title = "Safe Space"; taps = 0; }
  };
}

start();
