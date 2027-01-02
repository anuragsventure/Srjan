# Srjan

The Act of Creation. A place to walk through art, spaces and design. This repository is the Srjan site; it starts with the Art wing.

A static website: a collection of works with creators, rooms and curated exhibitions, a zoomable viewer and a 3D tour. Applications by creators, with admin approval, open once the database is connected. The numbers of works and creators shown on the home page are counted by the site itself, and the text in `index.html` is only what shows before the scripts load. Update it when the collection changes. No build step.

## For artists
The home page shows only Rooms and Exhibitions. A single "For Artists" menu entry opens a choice between hosting an exhibition (up to 12 works, own page) and featuring paintings (up to 6 works, shown in the Featured Artists room, which appears once the first feature request is approved).

## Pages and folders
- `index.html` the public gallery, `legal.html` Privacy and Disclaimers (with the image credits), `admin.html` the admin page
- `js/data*.js` works, creators, rooms and the ten curated exhibitions. `js/images.js` is written by the image build.
- `js/app/` the page scripts, one file for each part of the site, starting at `main.js`
- `css/` the styles: `base.css`, `pages.css`, `theme.css`, in that order
- `js/config.js` database settings (empty: the site runs without a database and the creator forms are closed)
- `supabase/` the prepared backend (database, gateway, mail). **Not connected.** Read `supabase/README.md`.
- `_work/tools/` image build, the site checks, the licence rule and its test

## Checks
`node _work/tools/check-site.mjs` checks counts, exhibitions (every work once), link names, picture files, the image report, licences and page links.
`node _work/tools/check-site.mjs --fix` rewrites the work and creator counts in the page files and these notes after works are added or removed.
The same check runs in GitHub Actions on every pull request, and the deploy stops if it fails.

`npm ci` once, then `npm test` runs the automated tests: the site, the forms, the admin page, the gateway and the database rules. They also run on every pull request.
`npm run stamp` renews the cache numbers. The deploy does this by itself as well.
`.claude/skills/srjan-site/SKILL.md` describes the steps for each common task.

## Creator forms are closed
Until a database is connected, the forms for creators and the requests for an introduction are closed. Adding `?demo=1` to the address opens them for testing on one device only (saved in that browser, sent nowhere).

## Going live
Going live is a decision for the owner, taken separately. See `GO-LIVE.md` (publishing, domain) and `supabase/README.md` (database). Before that: the name search, the Grievance Officer details on the Legal page, the logo provenance, and a lawyer's review.

## How rights are protected
- Applicants must tick four rights statements, and the time of acceptance is stored with the application.
- Artist works are shown at web size with right-click saving blocked. Originals are never stored, only a 2000 px version.
- Every work carries a copyright line. Terms are in the "Artist rights and terms" page (edit in `index.html`, id `legal`).
- Have a lawyer review the terms and privacy text before launch.

## Ways to earn from it (pick later)
- Listing plans: free tier (one exhibition, up to 12 works), paid tier (more works, longer runs, priority review).
- Featured artist slots, sold monthly.
- A commission on a sale that follows an introduction made by Srjan. Srjan does not sell works and takes no payment on the Site. Agree the rate with each creator in writing before any introduction.
- Sponsored exhibitions by galleries, brands and institutions.
- Virtual opening nights with ticketing.
- Prints and merchandise for approved artists.
Payments can be added with Razorpay (India) or Stripe once you choose a model.

## Wings
Rooms belong to wings (Art, Spaces, Design). Wings are listed in `window.WINGS` in `js/data.js`. A wing tab appears on the home page only when `ready` is true and at least two wings are ready, so visitors never see an empty wing.

## The earlier version
