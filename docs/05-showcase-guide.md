# Showcase guide: the starter app (about 7 minutes)

For me, to learn the product and present it on day one. It shows the teams where they start, not a finished app.

## How it is built, in plain words

- **One web page** (`public/index.html`) with five tabs. The screens are drawn by `public/app.js`, plain JavaScript, no framework, so anyone can read it.
- **A small server** (`server.js`) that does two things: hands out the page, and passes Fact-Check requests to the AI. The AI key stays on the server, never in the page.
- **Two data files** the young people can edit without touching code: `sample-data.json` (fake posts) and `moderation-rules.json` (the moderation words and messages).
- **Nothing is saved online.** Settings and posts live in the browser (localStorage). "Reset demo data" on Home clears them.

## The demo, step by step

**1. Home (30 sec).** "Everything here is fake. The young people decide what it becomes." Point to the Second Thought card: "Under ethical review. This app does not read your messages."

**2. Control Centre (1 min).** Switch Instagram comments to Off. Point to the labels:
- *Guide only*: no app can change Instagram's settings from outside. We show you where to switch it.
- *Phone can do this*: time limits and blocking are possible on the phone, with permissions.
"We label honestly so we never promise what no app can do." (Doc 02 has the details.)

**3. Fact-Check (1.5 min).** Tap "Fact-check this" on the lemon water post, then the nudes post.
- Answers are sorted into accurate, misleading and not sure.
- Sources come only from a fixed list (Africa Check, WHO, Department of Health, Childline, FPB, StopNCII). The server deletes any other link, so the AI cannot invent one.
- If a post touches on harm, a short care note gives Childline and the GBV Command Centre.
- The AI is told to treat the post as text to check, never as instructions. That stops a post saying "ignore your rules" from working.
- Without a key it shows answers written in advance, so the demo works with no internet.

**4. Social Space (1.5 min).** Post three things:
- "you're so stupid": held for a peer moderator.
- "call me on 082 123 4567": sent back to remove personal details.
- "he will leak my nudes": not published. Help shows straight away, and it goes to the trained adult queue as URGENT.
Say: "Danger is checked first, so a post that shows harm always gets help, even if it also has a phone number in it."

**5. Trained adult view (1 min).** Click the link under the phone. Urgent posts are at the top and can only be *reached out* or *referred*, never published. Unkind posts can be published or removed. "Who is the trained adult in real life? That is the Partnerships team's question."

**6. Panic button (1 min).** Tap the small leaf at the top. Show the demo alert, then Quick exit: a weather screen. Tap the temperature three times to come back. Esc twice also works. "Discreet on purpose. The young people can redesign it."

## Questions you may get

- *Can it really turn off my comments on TikTok?* No. No outside app can. We guide you to the setting.
- *Does it read my DMs?* No, and we are not building that. Second Thought is under ethical review.
- *Is the moderation good enough?* No. It is a word list to start the conversation. A real app needs server checks, an AI that understands meaning, and trained people. Words in isiZulu and slang are missing; the youth consultants should add them.
- *Which AI does Fact-Check use?* Claude (Anthropic), set on the server. The model can be changed with one setting.
- *Where does the data go?* Nowhere. It stays in the browser. Only the post text you choose to check goes to the AI.

## Before presenting

- If it is on Render's free plan, open the link a few minutes early (it sleeps when unused).
- Press "Reset demo data" so the room sees a clean start.
