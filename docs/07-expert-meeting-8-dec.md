# Expert meeting, Tuesday 8 December

Hackathon: 9 to 11 December 2026, UniPOD, Johannesburg. Two build days, then graduation. This is my plan for the meeting with the technical experts. GRIT's "Briefing for Technical Experts" is the main document; this adds the technical side.

## Agenda (about 60 minutes)

1. **Introductions** (10 min): each expert says their skills and the tools they use most.
2. **The starter app** (10 min): I show the live link and the four files each team will change. It already runs end to end with fake data, so nobody builds from nothing.
3. **What can and cannot be built** (10 min): docs/02. The brief is ambitious by design. Our job is to explain the trade-offs so the young people choose.
4. **Decisions** (20 min): the list below. We leave the meeting with an answer to each.
5. **Safeguarding and data** (10 min): the code of conduct and the data rules in GRIT's briefing.

## Decisions we need tomorrow

| # | Decision | My recommendation |
|---|---|---|
| 1 | Web app or native mobile app? | **Web app that works on a phone.** Two days is too short for a native app and app-store rules. The briefing asks for mobile developers: their skills still fit (phone layout, touch, offline). |
| 2 | Build on the starter, or start fresh? | **Build on the starter.** Plain HTML and JavaScript, no setup, about 550 lines. Teams change their own files. |
| 3 | One shared place for the code | **One GitHub repo** (zione-grit/grit-hackathon-starter). Each expert uses their own GitHub account. Young people do not need accounts. |
| 4 | Who joins up the parts | **One named expert**, ideally the Front-end lead. Merges at the 14:50 regroup on Day 1 and through Sprint 4 on Day 2, not only at the end. |
| 5 | Where the data lives | **Only in the browser (fake data).** No database at the event. The Back-end and Safety team documents how real data would be handled (anonymity, data minimisation, POPIA) as its Sprint 1 output. |
| 6 | AI for Fact-Check | **OpenAI for now (the Claude version is kept, switched off), through the event key on the server.** No other AI tool gets any real personal information. The AI expert owns the Fact-Check instructions and trusted sources in `factcheck.js`, and runs the automatic tests (`npm.cmd run test-ai`). |
| 7 | Panic button | **Inside our app on every screen, plus a home-screen shortcut idea.** It cannot appear inside Instagram or TikTok. Question for GRIT: can the prototype link to the existing GRIT App panic button, or do we show a demo? |
| 8 | Second Thought | **Not built.** Under ethical review. Teams can sketch questions for the review only. |
| 9 | Hosting for the demo | **Render** (free), from the GitHub repo. Open the link a few minutes before the demo, because the free plan sleeps. |

## Which team works on what

| Team (GRIT's briefing) | In the starter | Sprint 1 output (briefing) |
|---|---|---|
| UX/UI | Wording and look: `public/data/control-guide.json`, `public/styles.css`, paper wireframes | Wireframe of the main flow |
| Front-end | Screens: `public/app.js`, `public/index.html` | Basic navigation |
| Back-end and Safety | Fact-Check (`factcheck.js`, `server.js`), moderation (`public/moderation.js`), what the app can access | Data architecture decisions written down |
| Content, safeguarding and moderation | `public/data/moderation-rules.json` (with the young people), referral wording, fake posts in `sample-data.json` | First draft of two content sections |

## Things to check on a real phone before Day 1

- Every "Show me where" path in the Control Centre (`control-guide.json`). App menus change.
- The live link opens on a cheap Android phone on mobile data.

## What I need from the experts

- Their GitHub usernames (to add them to the repo).
- That they read docs/02 and docs/04 and GRIT's briefing before Day 1.
- One person to be the "join up the parts" lead.

## My part

I am in Malawi, so I will not be in the room. Before the event I have the starter, the live link and the event AI key ready. During the event I can join the 14:50 regroups online for technical questions. The experts lead the teams in the room.
