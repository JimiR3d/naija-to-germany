# Naija to Germany

A free guide to the German student visa for Nigerians, from admission to the first weeks in Germany.

**Open it: [naija-to-germany.vercel.app](https://naija-to-germany.vercel.app)**

![The guide on a phone: visa steps, a test question, the waiting list and a German lesson](docs/screens.png)

## What it does

- **Visa steps and papers** for the stage you're at, based on the Lagos consulate's own list
- **Waiting list timeline**: which registration dates are being called now, from dates applicants shared
- **Visa test practice**: timed mock tests and questions with answers for 23 degrees, including questions applicants really got
- **German from zero**: 72 short lessons with 4,286 recordings, quizzes and flashcards that come back when you're about to forget them
- **Short notes** from 55,000 messages in two Telegram groups, “Nigerian Students and Experts in Germany” and “Study in Germany”, with no members’ names in them

It works without an account. If you sign in, your progress follows you to another phone.

## Before you trust it

This is an independent project. It has no link to the German missions, and [their pages](https://nigeria.diplo.de/ng-en/2750690-2750690) always win. Reports from the groups can be wrong or out of date. AI wrote and checked the lessons and the test answers, and no teacher has reviewed them.

## Help make it better

You don't need to write code. [Send a message on the site](https://naija-to-germany.vercel.app/about.html#tell) or [open an issue](https://github.com/JimiR3d/naija-to-germany/issues/new/choose) with the questions you got at your test, the date your email came, or a mistake you found. Leave out names and passport numbers. [CONTRIBUTING.md](CONTRIBUTING.md) has more.

## Run it yourself

You need Python 3.9 or newer, and Node 24 for the server and the tests.

```
npm install
npm run build
npm run dev
```

Then open http://localhost:4173. Accounts and numbers run on a database in memory that is gone when you stop it.

| Path | What is in it |
|---|---|
| `app/content/` | Test cards for each degree, German words and lessons, notes, the consulate's rules with links |
| `app/plan_data.py` | Visa stages, steps, papers, questions and answers |
| `app/src/` | The pages' JavaScript and CSS, with no framework |
| `app/build.py` | Turns all of that into static files in `public/` |
| `api/index.ts`, `db/schema.sql` | Optional accounts, visit totals and messages |
| `tests/` | `npm test` runs the server tests and the browser tests |

Without a database the site still works and hides accounts. To turn them on, run `db/schema.sql` on a Postgres database and set `DATABASE_URL`, `GOOGLE_CLIENT_ID` and `OWNER_EMAILS`. The owner's numbers are at `/admin.html`.

## Licence

Code: [MIT](LICENSE). Lessons, cards and notes: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Voices, icons and other parts: [LICENSES.md](LICENSES.md).
