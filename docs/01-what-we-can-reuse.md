# What I can showcase from my GitHub

Checked on 1 December 2026: github.com/Zionie111, 23 public repos. This is for the "Builders who showcase" slot: demo tech built from community need and talk through the development choices. The young people build the app themselves; this is the expert demo.

## Best pick: the African languages tokenizer

**Repo:** `Zionie111/C10-team-Bangweulu` (a fork of the team repo `AtfiWiam/C10-team-Bangweulu`; credit the whole C10 Bangweulu team when presenting).

**What it is:** a SuperBPE tokenizer for 30+ African languages (isiZulu, isiXhosa, Xitsonga, Afrikaans, Shona, Chichewa, Kiswahili, Yoruba, Amharic and more), 20,000 tokens, 3.33 characters per token, 100% lossless.

**Why it fits this event:**
- Built from a community need: most AI tools are trained mostly on English, so they split African-language text into many small pieces. More pieces means higher cost, slower answers and weaker understanding.
- It connects straight to the young people's app: a Fact-Check or moderation feature has to understand how young people in Johannesburg actually write (isiZulu, Sesotho, Afrikaans, mixed with English).
- It has real development choices to talk through: data cleaning (removing handles, personal details and spam), budget split by language type, fairness across languages, testing.

**Demo:** `african-tokenizer-demo` folder. A web page where you type a sentence and see how it splits into tokens. Runs in the browser, no server, no data leaves the page. See its `SHOWCASE.md`.

## Other repos

| Repo | Showcase? | Why |
|---|---|---|
| Capstone_Pilot (explainable ML for financial fraud) | Maybe, as a second example | Good story on explainability (SHAP) and honest limits, but it is about US company accounts, far from the young people's topic. |
| SRHMedi_bot (Python SRH bot) | Not as it is | README is empty and it has not been safety-reviewed. Showing a health bot to young people needs that first. |
| ZField, ZFutures framework, zik-landing-page | No | Small HTML pages, nothing to demo. |
| ai-foundations, practice and tutorial repos, forks | No | Learning material. |

## The hackathon starter

The safety app starter (this folder) is separate from all of the above. It is new code with fake data and is a separate repo when pushed.
