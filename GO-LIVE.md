# Srjan: going live on your own domain

This page is written for the owner of the site. Follow the steps in order.

## 1. Where everything is saved

Everything lives in one GitHub repository: `anuragsventure/Srjan`.

| What | Where |
| --- | --- |
| The Srjan website (pages, styles, scripts, data) | the top of this repository |
| Collection data (works, creators, rooms, exhibitions) | `js/data.js`, `data-wings.js`, `data-more.js`, `data-exhibitions.js` |
| Saved pictures (four sizes of every work, WebP) | `img/w/` |
| List of the saved pictures and their credits | `js/images.js` (written by the image build) |
| Privacy and Disclaimers page | `legal.html` |
| Admin page | `admin.html` |
| Database and gateway for creator applications (prepared, not connected) | `supabase/` (read `supabase/README.md`) |
| Settings (database address and key, admin addresses) | `js/config.js` |
| Image build (runs on GitHub) | `_work/tools/build-images.mjs`, `.github/workflows/images.yml` |
| Report of the last image build | `_work/tools/image-report.json` |
| Publishing to the web | `.github/workflows/pages.yml` |
| Guide for adding works | `_work/tools/ADDING-WORKS.md` |

Once Pages is switched on (step 2), the site is at `https://anuragsventure.github.io/Srjan/`.

## 2. Switch the site to publish from GitHub Actions (one time)

1. Open the repository on GitHub, then **Settings**, then **Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Open the **Actions** tab, choose **Deploy site to GitHub Pages**, and press **Run workflow**.

The source must stay on **GitHub Actions**. If it were set to publish from a branch, the folders `_work` and `supabase` would become public. The deploy workflow copies only the website files and runs `_work/tools/check-site.mjs` first.

After this the site is published at `https://anuragsventure.github.io/Srjan/`.

## 3. Add your domain in GitHub

1. In **Settings**, **Pages**, find **Custom domain**.
2. Type your domain exactly as you will use it. Use the plain domain, for example `yourname.in`, as the main address.
3. Press **Save**. GitHub starts a DNS check. It will report an error until step 4 is finished, and that is normal.

## 4. Point the domain to GitHub (at the company where you bought it)

Open the DNS settings of your domain and make these records. Delete any older `A`, `AAAA` or `CNAME` records for the same names first.

| Type | Name or host | Value |
| --- | --- | --- |
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |
| AAAA | `@` | `2606:50c0:8000::153` |
| AAAA | `@` | `2606:50c0:8001::153` |
| AAAA | `@` | `2606:50c0:8002::153` |
| AAAA | `@` | `2606:50c0:8003::153` |
| CNAME | `www` | `anuragsventure.github.io` |

Changes usually reach the world within an hour, and can take up to 24 hours. Keep any mail records (`MX`, `TXT`) that you already have.

## 5. Turn on HTTPS

When GitHub shows a green tick next to the domain, tick **Enforce HTTPS** in **Settings**, **Pages**. The certificate can take up to an hour after the DNS check passes.

## 6. Make the site public (ask Claude: "go public")

The site is marked private for search engines while it is a preview. When you are ready, ask Claude to go public. That change will:

- remove `noindex` from the pages, so that Google can list the site;
- add a sitemap and a robots file;
- keep the admin page hidden from search engines.

## 7. Before you invite the public

1. **Database and admin sign in.** Follow the section "Go live" in `README.md`. It creates the free database, adds the keys to `js/config.js`, and sets your admin email. Until this is done, the application forms and the admin page work only in demo mode, on one device.
2. **Sign in address.** In the database settings, set the site address to your new domain so that the sign in link in the email opens the right page.
3. **Contact details.** `legal.html` says that Srjan is not a company, has no email address and has named no Grievance Officer, and gives Instagram as the contact. When any of these changes, update clauses 1.1A, 6.2 and 6.5.
4. **A lawyer.** Ask an Indian lawyer to read `legal.html` once. It was written with care, but only a lawyer can confirm it for your business.
5. **Pictures.** Open `_work/tools/image-report.json` and check that no work you care about was dropped.

## 8. Everyday work

- **New works** are added by the weekly task or by asking Claude. They are checked for Indian copyright and for a freely licensed picture, as described in `_work/tools/ADDING-WORKS.md`.
- **Creator applications** arrive in the admin page. Approve or decline there.
- **Changes to words or design:** ask Claude. Claude changes the files and publishes them.

## 9. If something goes wrong

| Problem | What to do |
| --- | --- |
| The domain shows a GitHub 404 page | Check that Source is GitHub Actions and that the **Deploy site** run in the Actions tab is green. |
| GitHub says the DNS check failed | Check the records in step 4 for typing mistakes, then wait an hour and press **Check again**. |
| The old version appears | Press Ctrl+F5, or open the site in a private window. |
| A work is missing | Look for it in `_work/tools/image-report.json`. A work without a freely licensed picture is hidden on purpose. |
