# Handoff

Updated 30 December 2026.

**Goal:** a free public guide to the German student visa for Nigerians, with accounts that are optional.

**Owner's decisions**
- Name: Naija to Germany. Publishing the site is approved.
- The site links to this repository but says nothing about its maker. The aim is an open project that many people contribute to.
- Notes stay short and never quote or name group members. No politics or scare stories.
- One fold open at a time. Weeks side by side. The online count is a small badge and shows from 2 people.
- An email address is stored only for people who tick the updates box. The box always starts empty. Visits are kept as daily totals only.

**Where things stand:** see [STATE.md](STATE.md).

**Next**
1. Test live: sign in on two phones, turn updates on and off, delete the account, send a message, open `/admin.html` as the owner.
2. Change the support email in Google Cloud (Google Auth Platform, Branding) to a project address.
3. After that, the owner posts to the Telegram groups and Nairaland. Links carry `?via=telegram`, `?via=nairaland` or `?via=whatsapp`.
4. When somebody reports a new date, change `queue` and `waits` in `app/content/notes.json` and deploy.
