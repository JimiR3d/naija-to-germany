# Helping out

**The most useful things need no code:** the questions you got at the visa test, the day you registered and the day the consulate wrote to you, or a rule that changed. [Send them through the site](https://naija-to-germany.vercel.app/about.html#tell), or [open an issue](https://github.com/JimiR3d/naija-to-germany/issues/new/choose) and choose the matching form.

Please don't post names, passport numbers, phone numbers, screenshots of chats or documents, yours or anyone else's.

## Changing test questions

Each degree has one file in `app/content/subjects/`. A card looks like this:

```json
{"id": "c1234567", "t": 0, "q": "What is inflation?", "a": "A general rise in prices over time.", "w": "One extra line, or empty.", "s": 0, "r": 1}
```

- `t` is the topic, counted from 0 in the file's `topics` list. `s: 1` marks a sum.
- `r: 1` means an applicant really reported the question. Only set it when that is true.
- Never change or reuse an `id`. People's progress is saved under it.
- Keep answers short enough to write in one minute.

## Changing rules or steps

Rules must link to a page of the German missions in `app/content/official.json`. Anything else is a report, and the text has to say so ("Members say...").

## Changing code

Run `npm run types` and `npm test` before you open a pull request. The browser tests use Microsoft Edge. Set `BROWSER=chrome` for Chrome.
