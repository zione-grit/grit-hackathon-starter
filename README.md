# GRIT Youth-Led Hackathon starter

A clickable prototype for the Johannesburg hackathon, 9 to 11 December 2026, UniPOD. Teams build on this. It is **not a live app**: all data is fake, nothing is sent to anyone, the panic button is a demo.

## Run it

You need Node.js 18 or newer. In the Command Prompt:

```
cd grit-hackathon-starter
npm install
npm start
```

Then open http://localhost:3000. Use a phone-sized browser window, or open it on a phone on the same Wi-Fi.

**Fact-Check with real AI (optional):** copy `.env.example`, name the copy `.env`, and put the event key after `OPENAI_API_KEY=`. Then `npm start`. `.env` never goes to GitHub (it is in `.gitignore`); never send it to anyone.

Without a key, or without internet, Fact-Check shows answers written in advance for the five sample posts. That is enough for most demos. Fact-Check uses OpenAI for now (model `gpt-5-mini`, change it with `set FACTCHECK_MODEL=...`). The Claude version is kept in `factcheck.js`, switched off with `//`, for later.

**Screenshots, voice notes and videos:** with the key on, Fact-Check also checks screenshots (the AI reads the picture), voice notes (turned into words first) and short videos (4 still frames plus what is said). When it can't, it gives a fixed reply written in advance. See section 5.4A of `docs/TECHNICAL.md`.

**Testing Fact-Check automatically:** `npm.cmd run test-ai` (with the key in `.env`) runs every test in `ai/tests.json` and marks the answers. See section 11.3 of `docs/TECHNICAL.md`.

## Put it on GitHub

Create an empty repo on GitHub (no README, no .gitignore), then in the Command Prompt:

```
cd C:\Users\EDGI\grit-hackathon-starter
git init
git add .
git commit -m "Hackathon starter: Control Centre, Fact-Check, Social Space, What Has Worked, panic button demo"
git branch -M main
git remote add origin https://zione-grit@github.com/zione-grit/grit-hackathon-starter.git
git push -u origin main
```

`node_modules` and `.env` are left out by `.gitignore`. There are no keys in the code.

## Put it online (Render)

The app has a small server (for Fact-Check), so Render is the simplest host.

1. On render.com, sign in with GitHub, then **New > Blueprint** and pick the repo. Render reads `render.yaml`.
2. It asks for `OPENAI_API_KEY`. Paste the event key, or leave it empty to run in demo mode.
3. Wait for the build, then open the `onrender.com` link.

The free plan goes to sleep after about 15 minutes without visitors, and the first visit then takes up to a minute. Open the link a few minutes before you present.

Netlify and Vercel host static pages for free too, but the Fact-Check server would need rewriting as a "function" there. Render runs it as it is.

## What is in it

| Screen | What it does | What is fake |
|---|---|---|
| Home | Links to everything. Second Thought shown as "under ethical review, not built". | |
| Control Centre | A guided safety check for Instagram, TikTok and Facebook. Pick a goal ("Stop strangers reaching me", "Fewer hurtful comments"…), see what each setting does and exactly where it is, tick "I've done this", watch the progress bar. "On your phone": time limits, pause an app, quiet hours, and a help button on the home screen. | We can't change the apps for the young person, so they switch each setting themselves. "Open Instagram" and everything under "On your phone" are demos. |
| Fact-Check | Tap a post, get plain words on what is accurate, misleading or uncertain, with sources from a fixed trusted list. | The posts. AI is real only if a key is set. |
| Social Space | Post by pseudonym. Simple moderation: danger goes to a trained adult, personal details are sent back, unkind words are held for a peer moderator. Report button. | All posts and people. |
| What Has Worked | Same flow with tags ("Pressure for pics", "Fake account of me"…). "This helped" button. | All posts. |
| Talk to someone | Optional. The young person chooses. Helplines and a demo "chat to a trained adult". | Nobody is contacted. |
| Panic button (leaf icon, top right, every screen) | Opens Help: demo alert, quick exit, talk to someone. Quick exit shows a weather screen; tap the temperature 3 times to come back. Esc twice also exits. | No alert is sent. |
| Trained adult view (link under the phone, or `#adult`) | The moderation queue. Urgent posts first. Reach out, refer, publish or remove. | Demo only. |

Try it: in Social Space, post "he will leak my nudes" (goes to the adult queue, with help shown at once), "call me on 082 123 4567" (sent back), "you're so stupid" (held for a peer moderator).

## Files teams will change

- `public/data/moderation-rules.json`: the moderation words and messages. **The youth consultants own this file.**
- `public/data/control-guide.json`: the Control Centre steps: goals, what each setting does, and where it is in each app. **The UX and Content team owns this file.** App menus change, so check every path on a real phone before the demo.
- `public/data/sample-data.json`: fake posts. Add more, all invented.
- `public/app.js`: the screens. Plain JavaScript, no build step.
- `public/styles.css`: the look.
- `server.js`: the server. `factcheck.js`: the Fact-Check prompt, the trusted sources list and the AI call.
- `ai/`: the AI's fact sheet, dictionary and tests. Plain text files, no coding needed. See `ai/README.md` and "Writing a new file" in `docs/TECHNICAL.md`.

## Limits (say these out loud in the demo)

- Moderation runs in the browser and is only a word list. A real app needs server-side checks, an AI meaning check and trained people reviewing what it flags.
- Data is saved only in this browser (localStorage). "Reset demo data" on Home clears it.
- See `docs/02-what-an-app-can-and-cannot-do.md` before promising any feature.

## Docs

1. `docs/01-what-we-can-reuse.md`
2. `docs/02-what-an-app-can-and-cannot-do.md`
3. `docs/03-prep-plan.md`
4. `docs/04-safety-and-ethics-rules.md`
5. `docs/05-showcase-guide.md`
6. `docs/06-ai-track-programme.md`
7. `docs/07-expert-meeting-8-dec.md`

**Technical documentation:** `docs/TECHNICAL.md` (how it is built, every file, running, deploying, working together with Git, testing, troubleshooting).
