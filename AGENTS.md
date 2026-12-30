# Notes for AI agents working here

- Public repository. The site links here but tells no story about its maker: no names, no "I", no personal plans in lesson examples. Never add names, phone numbers, message links, raw Telegram exports, private notes, keys or `.env` files. Commits use the GitHub noreply address.
- Content rules: an official rule needs a link in `app/content/official.json`. Everything else says that members reported it. Never reuse or rename an id in `STEPS`, `DOCS` or the cards, because people's progress is saved under them.
- Plain English, no em dashes. English next to every German line. One fold open at a time.
- New page: add it in `app/build.py`, to the sitemap list there and to `PAGES` in `api/index.ts`. A test checks the last one.
- New browser storage key: add it to `BACKUP_KEYS` in `app/src/common.js`, `KEYS` in `api/index.ts`, the check in `db/schema.sql`, the join rules in `app/src/account.js` and the privacy text.
- Before a commit: `npm run types`, `npm run build`, `npm test`.
- Deploys, database changes and messages to people need the owner's yes.
