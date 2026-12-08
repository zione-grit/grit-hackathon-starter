# What I can showcase from my GitHub

This is for the "Builders who showcase" slot: demo tech built from community need and talk through the development choices. The young people build the app themselves; this is the expert demo.

## Best pick: the ZFutures African Tokenizer

**Repo:** `ZiFutures/superbpe-african-tokenizer`. **Live demo:** https://zifutures.github.io/African-tokenizer-demo/

**What it is:** a SuperBPE tokenizer for 14 African languages (including isiZulu, isiXhosa, Sesotho, Setswana, Afrikaans, Swahili and Chichewa). It needs about 27% fewer pieces than the GPT-4o tokenizer for the same text in most of these languages, and almost 80% fewer in Amharic.

**Why it fits this event:**
- Built from a community need: most AI tools are trained mostly on English, so they split African-language text into many small pieces. More pieces means higher cost, slower answers and weaker understanding.
- It connects straight to the young people's app: a Fact-Check or moderation feature has to understand how young people in Johannesburg actually write (isiZulu, Sesotho, Afrikaans, mixed with English).
- It has real development choices to talk through: which data is allowed, cleaning, fairness across languages, testing, and honest limits.

**Demo:** type a sentence and see how it splits into tokens. Runs in the browser; nothing typed is sent anywhere. See `SHOWCASE.md` in the demo repo.

## The hackathon starter

The safety app starter (this repo) is separate. It is new code with fake data only.
