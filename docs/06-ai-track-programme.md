# AI in the build: 9 to 11 December 2026

I am the AI lead, working remotely from Malawi. GRIT's programme sets the times; this is how the AI parts fit into it. The Back-end and Safety team lead (in the room) owns the AI work during the event.

## What the young people should leave with

1. They can explain in plain words what an AI tool does and why it gets things wrong.
2. They have tested Fact-Check and the moderation rules on their own language and slang, and written down where they failed.
3. They shaped the AI parts: the Fact-Check wording and trusted sources, and the moderation rules.
4. They know where AI must stop: no reading private messages, no real data, a person always reviews what is flagged.

## Day 1, Wednesday 9 December

| Time | Session | AI part |
|---|---|---|
| 10:20 to 11:50 | Sprint 1 | Back-end and Safety: write down the data decisions (what the app stores, where, for how long, who sees it) and what the AI receives: only the post the young person chooses to check. |
| 13:20 to 14:50 | Sprint 2 | Bot-breaking round 1 (30 min, with the Content team): try to fool Fact-Check and the moderation rules with slang, mixed languages and spelling tricks. Every test goes in the test log sheet. |
| 14:50 to 15:30 | Regroup | Back-end and Safety shares its top 3 findings. I join online for technical questions. |

## Day 2, Thursday 10 December

| Time | Session | AI part |
|---|---|---|
| 09:50 to 12:00 | Sprint 3 | Turn the findings into better moderation words and a better Fact-Check prompt. Bot-breaking round 2: run the same tests again. Did it get better? Did anything get worse? |
| 13:15 to 14:50 | Sprint 4 | Freeze the AI parts by 14:00. Only fixes after that. Check spending on the event key. |
| 14:50 to 15:30 | Internal demo | Each team shows one thing the AI did well and one place it failed. A failure found and explained is a result, not a weakness. |

## Day 3, Friday 11 December

Prototype demo at 11:30. Open the live link a few minutes before, because the free hosting sleeps.

## Tools for the AI work

| Tool | Who | What for |
|---|---|---|
| Fact-Check in the starter (event key) | Everyone | Check fake posts and judge the answers |
| `public/data/moderation-rules.json` | Young people with the Content team | Moderation words and messages, no coding |
| `factcheck.js` | AI expert | Fact-Check instructions and trusted sources |
| `npm.cmd run test-ai` | AI expert | Runs every test in `ai/tests.json` and marks the answers automatically |
| Test log sheet | Everyone testing | What was typed, what the AI did, what it should have done |
| African tokenizer demo | Optional, any break | Shows how an AI cuts up their language |

Not allowed: any AI tool with real personal information in it, and anything that reads, scans or monitors private messages.

## The event AI key

- One key just for the event, with a low spending limit. It lives only in the hosting settings and the AI expert's terminal, never in code or chat.
- I switch it off about a week after the event.
