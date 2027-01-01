# State

**29 December 2026, first release is live** at https://naija-to-germany.vercel.app
- Vercel project `naija-to-germany`, built from commit `cc45b68` on `main`.
- Checked live: 31 pages in the sitemap, share picture, sitemap, robots, 404 page, security headers. Private files (`package.json`, `db/schema.sql`) are not served. Twelve pages opened in a phone-size browser without script errors.

**Published again on 29 December 2026** from `a79f177`
- Shorter About page, matching waiting times, Vercel's visitor count, accounts, online count, message form and numbers page.
- Checked live: the server answers `{"on":true}`, the visitor count script loads, the About page has the short text.
- The database is Neon project `naija-to-germany` (Frankfurt, free plan). `DATABASE_URL`, `OWNER_EMAILS` and `GOOGLE_CLIENT_ID` are set in Vercel for production.

**Email updates published on 29 December 2026** from `12168c5`
- Checked live: `account.js`, `admin_app.js` and `app.css` match the build from `main`. The updates box shows and starts empty, and it isn't on the owner's page. The two new columns are in the Neon database.
- Google accepts the site's address. Its button loads, its window opens for naija-to-germany.vercel.app, and the privacy link there opens "Your data".
- Signed-out browsers get 401 for the numbers and the updates, and requests from another site get 403.

**Checks for the email updates:** type check, 15 of 15 server tests and 19 of 19 browser tests pass. The new schema file was run twice on a copy of the old layout and kept the person in it.

**Last check before sharing, 30 December 2026**
- Live: all 31 pages and their links open (two Goethe pages refuse robots and were not checked). The main pages work in Edge and in Safari's engine at iPhone size, without script errors.
- A second reader (Gemini Neon) went through all pages and found no private details. The blocked account amount and the birth certificate date match the consulate's pages.
- Branch `clearer-paper-rules` states five rules in full: who swears the declaration of age, what an obligation letter must show, what the portal asks for, where interviews happen, and insurance from 30. Type check, 15 of 15 server tests and 19 of 19 browser tests pass. Merged as PR 4 and published on 30 December from `8b97554`.
- Nobody has signed in yet: 0 accounts.

**New dates and VFS fees, published on 31 December 2026** from `867d29d`
- Queue now reaches 22 March 2026, reported on 30 December. The comparison starts from 26 November, so “a month before” stays true. Pace changed from 2.7 to 2.6 days a day.
- The VFS service fee is paid online before submitting and the visa fee at the appointment. VFS sells its own courier envelope.
- Checks: types pass, 15 of 15 server tests, 19 of 19 browser tests.

**The groups are named, 1 January 2027** (branch `name-the-groups`)
- Every page that uses reports from the two Telegram groups says which groups they are, and About thanks their admins.

**Who signed in, published on 31 December 2026** from `ab69889`
- The numbers page lists the first name and joining day of everyone who signed in, without the owner. "Your data" on the About page says so.
- Not counted any more: the owner (signed in, or on a browser where the owner has signed in once, kept as `mine-v1`) and browsers that say they are automatic (`navigator.webdriver`).
- Two test runs on 30 December had counted as 18 visitors. They were taken out of `guide.daily`.

**Passed date answer, published on 31 December 2026** from `eefa4c3`
- New answer for people whose date has passed without an email, under the date checker on the timeline page and in Help. It links to the consulate's contact form.
- From the groups: dates skipped in June 2026 (old booking system, many solved on 30 June) and one report on the new portal from 18 December with no known ending.
- Checks: types pass, 15 of 15 server tests, 19 of 19 browser tests.

**Neutral wording, published on 30 December 2026** from `9dc105a`
- Pages speak for the guide and not for one person. Lesson examples use invented people. 57 recordings were made again, and the share picture is new.
- The licence texts are on the site as `licences.txt`. A browser test fails if a page tells a story about its maker.
- Type check, 15 of 15 server tests and 19 of 19 browser tests pass.

**Not checked yet:** signing in with a real Google account (the owner's, then one that isn't in the Google project, which shows that the app is open to everybody), iPhone Safari on a real phone.

**Known limits:** answers and lessons were written and checked by AI. Dates come from group members, and the newest is from 30 December 2026 (22 March 2026 registrations).
