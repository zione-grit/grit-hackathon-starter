# AI track programme: 8 to 11 December 2026

I am the AI lead. This is the programme the young people and team leads follow for anything AI. Times are a proposal until the event lead sets the day's hours.

## What the young people will leave with

1. They can explain in plain words what an AI tool does, and why it gets things wrong.
2. They have tested an AI feature on their own language and slang, and written down where it failed.
3. They have shaped the AI parts of their app: the Fact-Check wording and sources, and the moderation rules.
4. They know where AI must stop: no reading private messages, no real data, a person always reviews what is flagged.

## Tools they can use

No coding needed:

| Tool | What they do with it |
|---|---|
| The starter app (in the browser) | Click through every screen, try the panic button, post fake messages and watch moderation work |
| `moderation-rules.json` and `sample-data.json` | Change the moderation words and messages, and write new fake posts. Plain text files, edited in Notepad or VS Code |
| Fact-Check (event AI key) | Ask it about fake posts and judge the answers: right, wrong, or unsure |
| African tokenizer demo (zifutures.github.io/African-tokenizer-demo) | Type a sentence in their language and see how an AI cuts it up. Shows the "language tax" |
| Test log sheet (from the bot-breaking workshop) | Record each test: what they typed, what the AI did, what it should have done |
| Paper, sticky notes, Canva or Figma | Sketch screens and the showcase slides |

Light coding (for those who want it, with a team lead):

| Tool | What they do with it |
|---|---|
| VS Code | Change `app.js` screens and `styles.css` |
| `server.js` | Edit the Fact-Check instructions and the trusted sources list |
| GitHub and Render | Put the team's version online for the showcase |

Not allowed: any AI tool with real personal information in it, and anything that reads, scans or monitors private messages (safety rules 5 and 8).

## Day by day

**Day 1, Tue 8 Dec: understand**
- Opening: read the safety rules together. Everyone picks a pseudonym.
- AI in 20 minutes (me): what a model is, what a prompt is, how an AI reads text in pieces (tokenizer demo, live, with their own sentences), and three ways AI goes wrong: makes things up, misses slang, flags the wrong people.
- Starter demo (10 minutes), then teams split.
- In teams: each team names the one problem their part of the app solves, and who it is for.
- End of day check-in (me with team leads): is every team on scope?

**Day 2, Wed 9 Dec: test and build**
- Bot-breaking round 1 (45 minutes, all teams): try to fool Fact-Check and the moderation rules with slang, mixed languages (isiZulu, Sesotho, Afrikaans with English) and spelling tricks. Every test goes in the log sheet.
- Teams build. Back-end and Safety team turns the findings into new moderation words and a better Fact-Check prompt.
- AI clinic (me, 30 minutes after lunch): any team brings a "can AI do this?" question. I answer honestly, using doc 02.
- End of day: each team picks its top 3 findings.

**Day 3, Thu 10 Dec: improve and check**
- Bot-breaking round 2 (30 minutes): run the same tests again on the improved version. Did it get better? Did anything get worse?
- Teams build and test with another team (swap phones, 15 minutes).
- Ethics circle (45 minutes, youth-led, discussion only): Second Thought. What would have to be true before an AI is allowed near private messages? Their questions go to the ethics review.
- End of day: freeze the features. Only fixes from here.

**Day 4, Fri 11 Dec: show**
- Morning: practise the demo. Each team shows one thing the AI did well and one place it failed (doc 05, showcase guide).
- Builders who showcase (me): the African tokenizer (see `SHOWCASE.md` in that repo).
- Showcase.
- Close: what did we learn about AI? What should GRIT build next?

## My job each day

- Hold the event AI key. Check spending at lunch and at the end of each day.
- Run the AI sessions above, and be the "is this possible?" person. I do not code live for teams.
- Make sure the AI rules are followed. Anything about a disclosure goes to the safeguarding lead, not to me.
- Keep the findings: the test log sheets come home with me (fake data only) for the next version of the app.

## Still to decide

- Event hours each day (event lead).
- Event AI key: created, with a low spending limit.
- Starter shared by USB and shared drive, or by GitHub.
- How many young people per team, and how many laptops.
