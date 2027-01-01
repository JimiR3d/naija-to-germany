# Handoff

## Current checkpoint: live, shared and growing
Written 2 January 2027 by Claude Code. True then; check anything that can move.

Goal: a free public guide to the German student visa for Nigerians, with accounts that are optional, built in the open.

### Decisions in force
- The name is Naija to Germany. The site links to this repository but says nothing about its maker.
- Notes stay short and never quote or name group members. The two Telegram groups they come from are named, and their admins are thanked. No politics or scare stories.
- New dates come from the form on the site, not from new copies of group chats.
- One fold open at a time. Weeks side by side. The online count is a small badge and shows from 2 people.
- An email address is stored only for people who tick the updates box. The box always starts empty.
- Visits are kept as daily totals only. The owner's devices and automatic browsers are not counted.
- The owner publishes. Work goes on a branch and through a pull request.

### Next
1. When somebody reports a new date, change `queue` and `waits` in `app/content/notes.json`, build, test and publish. The newest is 22 March 2026, reported on 30 December 2026. (checked)
2. Make the Lessons page lighter: it was 589 KB, the aim is under 250 KB. (assumed, measure it again first)
3. Write a few starter issues for contributors. There are none yet. (checked)

### State
`main` at `9aa9a8d` is live at https://naija-to-germany.vercel.app. Checks on 1 January 2027: types pass, 16 of 16 server tests, 19 of 19 browser tests, GitHub's check passes.
Run them with `npx tsc --noEmit`, `node --test tests/api.test.ts`, then `python -X utf8 app/build.py public --audio audio` and `node tests/app.test.cjs`.
Key files: [STATE.md](STATE.md), [ARCHITECTURE.md](ARCHITECTURE.md), `app/build.py`, `app/plan_data.py`, `app/content/`, `app/src/`, `api/index.ts`.
