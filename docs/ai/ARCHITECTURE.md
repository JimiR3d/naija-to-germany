# How it is built

`app/build.py` reads the content files and writes plain pages to `public/`. There is no framework and no build step for JavaScript. Each page loads `common.js`, `account.js` and its own script.

**Saving.** Everything is saved in the browser first (`localStorage`), so the site works with no account and mostly without a connection. If somebody signs in, `account.js` sends each saved item with its revision number. If another phone was quicker, the server answers 409, the two versions are joined and sent again. Signing out empties the phone, and a second person on the same phone never mixes with the first.

**Server.** `api/index.ts` is one function on Vercel and works with any Postgres (`db/schema.sql`, schema `guide`, row security on with no public rules). Without `DATABASE_URL` it answers `{on: false}` and the site hides accounts, the online count, the message form and the numbers page.

**Signing in.** Google's button gives a token. The server checks the signature, the audience, the time and a nonce kept in a cookie. It stores Google's ID number and the first name. The email address is kept only while somebody has the updates box ticked (`people.email`). Unticking it or deleting the account deletes the address, and so can the owner from the numbers page. The site itself sends no email: the owner copies the addresses. Session tokens are stored hashed. Requests that change something need the right `Origin`.

**Online count.** Each open page has a random number and says hello once a minute. It leaves the count when the page closes or after 100 seconds. The count lives in the server's memory, not in the database.

**Keeping the free database free.** Neon's free plan gives each project about 400 hours awake a month, and a database falls asleep after five quiet minutes. Visit totals therefore wait in memory and are written in batches, so that visits keep it awake for at most 40% of the time. On a quiet day every visit is written at once. If the server restarts, the few visits still waiting are lost. If the database doesn't answer, the site works as usual without accounts.

**Reading times.** `app/content/notes.json` has the reported dates (`queue`, `waits`). The estimate on the timeline page uses the speed between the last two dates and, as the slow case, one day per day.
