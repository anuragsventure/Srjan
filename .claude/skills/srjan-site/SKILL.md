---
name: srjan-site
description: Work safely on the Srjan gallery site. Use for adding or removing a work or exhibition, changing site text, style or scripts, checking before a release, comparing a refactor with the old site, measuring speed, or changing the prepared backend.
---

# Working on Srjan

Run everything from the top folder of this repository. First time: `npm ci`. Chrome must be installed (or set `CHROME_PATH`).

## Rules
- Visible text: simple, formal English. No emojis, arrows, hyphens, dashes or asterisks. Every fact checked.
- Do not connect the database, open the forms, remove `noindex`, connect a domain or send mail. These are the owner's decisions (`GO-LIVE.md`).
- Do not put back a removed work. Do not invent an operator, Grievance Officer, email address or logo source.
- Never put a secret in the repository. `js/config.js` may hold only public values.
- The government schemes project is separate. Nothing from it belongs here.
- The owner also commits to `main`. Fetch it before starting and again before merging.

## Every change
1. Make a branch.
2. Make the change, then `npm run stamp`.
3. `npm run check` and `npm test`. A failing test is a fault to understand. Never remove or loosen a test only to make it pass.
4. Open a pull request. Merge only when both checks are green. Merging to `main` publishes the site.

## Add or remove a work
Follow `_work/tools/ADDING-WORKS.md`, then `node _work/tools/check-site.mjs --fix` to correct the counts.

## A change that must not alter the site
```
git worktree add ../srjan-old origin/main
node _work/tests/behaviour.mjs --compare ../srjan-old .
git worktree remove ../srjan-old
```
It reads every work, room, filter, sort, exhibition and the Legal page on a desktop and a phone size, and prints any difference.

## Speed
`node _work/tests/measure.mjs <old folder> .` imitates a slow phone. Run nothing else at the same time. About 35 seconds for each folder.

## Where things are
| Part | Place |
|---|---|
| Works, creators, rooms | `js/data.js`, `js/data-wings.js`, `js/data-more.js` |
| Exhibitions | `js/data-exhibitions.js` |
| Page scripts | `js/app/` (starts at `main.js`) |
| Styles, in this order | `css/base.css`, `css/pages.css`, `css/theme.css` |
| Backend, not connected | `supabase/`, `js/store.js` |
| Tests | `_work/tests/` |
