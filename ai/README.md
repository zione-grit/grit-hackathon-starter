# The AI's files

| File | What it is | Sent to the AI? | Who writes it |
|---|---|---|---|
| `factsheet/*.md` | Short, checked facts, one topic per file | Yes, every check | Young people, in their own words; an adult checks every fact against a trusted source |
| `dictionary.json` | Slang and words in South African languages, and their meaning | Yes, every check | Young people |
| `tests.json` | Invented posts, and what a good answer must and must not say | **Never** | Young people write the posts; the team agrees what a good answer is |

The rules for the AI (the system prompt) and the trusted sources list are in `factcheck.js`.

- Files in `factsheet/` that start with `_` are not sent (`_template.md` is the template for new topics).
- Keep the fact sheet and dictionary together under about 3,000 words: they are sent with every check, and every word costs.
- Edit them in any text editor (Notepad, VS Code) or directly on GitHub (open the file, press the pencil icon). See "Writing a new file" in `docs/TECHNICAL.md`.

Run all the tests automatically with `npm.cmd run test-ai` (key in `.env` first). When a test fails, fix it in the right place, then run all the tests again:

| What went wrong | Fix it in |
|---|---|
| Didn't understand a word | `dictionary.json` |
| Got a fact wrong or out of date | `factsheet/` |
| Right facts, wrong tone, or followed a trick in the post | the system prompt in `factcheck.js` |
| Linked a bad site | `TRUSTED_SOURCES` in `factcheck.js` |
| Still fails | Write it down as a finding |

## Screenshots and voice notes in tests

Put made-up pictures and sound files in `test-media/` and point to them from a test with `media` and `describe` (see `tests.json`, tests t04 and t05, and section 7A of `docs/TECHNICAL.md`). No real faces, voices or accounts.
