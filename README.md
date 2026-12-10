# Safe Space: GRIT's youth-controlled safety app

A working first version (MVP) of the app designed with young researchers in Johannesburg, for GRIT's Youth-Led Hackathon, December 2026.

## What it does

| Screen | What works |
|---|---|
| **Home** | Links to everything, and "Your conversations" when a trained adult has replied. |
| **Made-up names** | No sign-up. The server gives each phone a secret code and a unique made-up name (like "QuietFox482"); it keeps only a fingerprint of the code, never anything about the person. The name is used for posts and replies, and can change **once a month**. Trained adults see a private label ("Person 4F2A") and, for this week, how many of that phone's posts or replies weren't shown and how many times it asked for help, so they can notice someone who keeps causing harm, or who needs help. Clearing the app's data on the phone gives a new name and label. Talk to someone and the panic alert work even without a code. |
| **Control Centre** | 26 steps to safety settings in Instagram, TikTok, Facebook and WhatsApp, by goal ("Stop strangers reaching me"…), with the exact taps and a progress bar. **On your phone:** a plan for time limits, pausing apps and quiet hours, with the steps for Android and iPhone. Our app can't change other apps or the phone, so the young person switches each setting. |
| **Fact-Check** | One box: paste a post and add screenshots (up to 6), a voice note or a short video. "Add another post" checks up to 5 posts at once, each on its own. Plain words on what's accurate, misleading or not sure, sources only from the trusted list, and a help note on harm topics. Without the AI key, the sample posts still have answers. |
| **Second Thought** | The young person pastes a message they're about to send, or one they got, and gets a second opinion. Nothing reads their messages; the text isn't kept. GRIT is still reviewing this feature. |
| **Social Space** | Shared posts under made-up names, with an optional topic and **one picture**. Every post is checked on the server first: danger goes to a trained adult (not shown), personal details are sent back, unkind words are held for a check. Pictures: made smaller on the phone (which removes location data), checked by OpenAI's free moderation check before anything is saved (a sexual picture is never kept, and the young person is offered a conversation), then **every picture waits for a trained adult to approve it**. **⋯ menu** on each post: report with a reason ("someone may be in danger" and "sexual or nude content" are urgent on the adults' page) or hide it for me. **For you / Newest:** For you learns from likes, topics, posts and hides, **on the phone only**; "Start fresh" clears it. Topics are in `public/data/feed-topics.json`. **Replies:** words only, checked like posts (danger goes to a trained adult, personal details sent back, unkind held), public in the space (there are no private messages, on purpose), with kind starters from `docs/peer-support-language.md` (the list is in `feed-topics.json`). The poster can hide replies on their own post; anyone can report a reply. People can delete their own posts and replies (hidden, not erased, so a reported one can still be checked), unlike, and **block** a made-up name on their phone (unblock on Home). Videos and reels: not yet (they can't be checked properly, and cost young people data). |
| **What Has Worked** | The same, with its own topics, writing prompts and search. "This helped" instead of replies, so it stays a library of tips. |
| **Help centre** | Help numbers (tap to call), the 10 topic guides (sextortion, scams, bullying, fake news, HIV myths…), and the trusted websites. Fact-Check uses the same files. |
| **Talk to someone** | The young person writes to a trained adult at GRIT and chats in the app. Only their phone has the code to see the conversation. Help numbers, tap to call. |
| **Panic button** (leaf, top right) | "Press the panic button" alerts a trained adult (straight to the dashboard as urgent). With Twilio set up, **GRIT's phone rings straight away** and gets a text with the **location** (a map link), so the young person doesn't have to talk. The location updates every 30 seconds for up to 30 minutes, the young person can tap "Stop sharing", and it's deleted when the request is marked done. They can allow location ahead of time from the panic sheet. Without Twilio, the location still reaches the adults page, and adults can tap **Turn on the panic alarm**: with the page open, a new panic alert sounds an alarm, vibrates and shows a notification. Also: quick exit (a weather screen; tap the temperature 3 times to come back), help numbers. |
| **Languages** | Young people write in any language; nothing they write is translated. With the AI key: every post is also checked by AI that understands South African languages and slang, so danger isn't missed; Fact-Check and Second Thought answer in the language of the post; trained adults get "Translate for me" under young people's messages. The short help messages (panic sheet, Talk to someone, after posting) can show in isiZulu, isiXhosa, Sesotho or Afrikaans once a speaker has checked them: `npm run draft-translations -- zu` makes AI drafts in `public/data/translations.json`, and the language only appears when `checkedBy` is filled in. |
| **Trained adults** (`#adult`) | Log in. One shared list: urgent first. For each request: who reached out and when, **who took it** and when, the conversation, and **who marked it done**, when and how (outcome). Take, give back, take over, reply, mark done, publish or remove checked posts, and **pause a person from posting for 7 days** (they can still talk to a trained adult). Refreshes every 15 seconds. |

Young people only ever see "a trained adult", never a name.

## Run it on a laptop

Node.js 20.12 or newer. In the Command Prompt:

```
cd C:\Users\EDGI\grit-hackathon-starter
npm install
npm start
```

Open http://localhost:3000.

Settings go in a `.env` file (copy `.env.example`): the AI key, the trained adults' names and passwords, and optionally a database link. `.env` never goes to GitHub.

## Put it online (Render)

Render runs the server as a **Web Service** (not a Static Site). See the step-by-step guide in `docs/PUBLISH.md`.

## Settings

| Setting | What it is |
|---|---|
| `OPENAI_API_KEY` | The AI key for Fact-Check and Second Thought. Without it: sample answers, and Second Thought uses word lists. |
| `ADULTS` | Trained adults, `Name:password` separated by commas. Without it, nobody can open the dashboard. |
| `SESSION_SECRET` | Any long random text. Keeps the adults logged in. |
| `DATABASE_URL` | A free Postgres database (for example Neon). Without it, data is kept in `data/store.json`, which Render's free plan wipes on every restart. |
| `FACTCHECK_MODEL`, `TRANSCRIBE_MODEL` | Optional. The AI models. |

## Files

| File | What it holds |
|---|---|
| `server.js` | The server: sends the app, answers Fact-Check, Second Thought and the guides. |
| `phone.js` | Panic: rings GRIT's phone and texts the location (Twilio). |
| `community.js` | Posts, moderation, Talk to someone, the panic alert, the adults' dashboard. |
| `store.js` | Where shared data is kept: the database, or a file. |
| `factcheck.js` | Fact-Check: the AI's instructions and the AI call. |
| `secondthought.js` | Second Thought. |
| `public/` | The app: `index.html`, `app.js` (the screens), `styles.css`. |
| `public/data/` | Content: Control Centre steps, moderation words, help numbers, app messages, What Has Worked topics, sample posts. |
| `ai/` | The guides (`factsheet/`), dictionary, trusted sources and Fact-Check tests. |
| `docs/` | Planning, safety rules, moderation model, peer support language, technical notes. |

**Testing Fact-Check:** `npm.cmd run test-ai` (with the key in `.env`) runs the 15 tests in `ai/tests.json`.

## Before real young people use it

- **Every help number checked** by an adult (`public/data/help-numbers.json`, fill in `checkedBy` and `checkedOn`).
- **The trained adults agree** when they reply, and who covers evenings and weekends. The app says it is not an emergency service.
- **A safeguarding plan** for what an adult does with a disclosure, and **POPIA**: consent, how long conversations are kept, deleting on request.
- **Second Thought** stays as it is (paste only) until GRIT's ethics review is done.
