# Srjan backend (prepared, not connected)

Nothing here is used by the website until `js/config.js` is filled in, and the creator forms stay closed until the owner approves go live.
The code in this folder has **not been run against a real Supabase project**. Test it on a new, empty project before the owner connects it.

## What is in this folder

| File | Purpose |
| --- | --- |
| `schema.sql` | Tables, constraints, row level security, private storage, admin list |
| `functions/gateway/handler.ts` | The only door for visitors: captcha, rate limit, server side validation, upload links, public list |
| `functions/gateway/mail.ts` | Email templates. Nothing is sent unless the secret `MAIL_ENABLED` is `true` |
| `functions/notify-status/handler.ts` | Deletes the picture files of a declined or deleted exhibition, and sends the approval or decline email. Started by a Database Webhook |
| `functions/*/index.ts` | Starts each function on Supabase |

`npm test` runs the schema in a real Postgres engine and both functions with stand ins. That is not a test on Supabase itself.

## Setup order (when the owner approves go live)

1. Create a Supabase project. Choose the **Mumbai (ap-south-1)** region if it is offered.
2. Run `schema.sql` in the SQL Editor. Then add the admin addresses (lower case): `insert into admins (email, role) values ('name@example.com', 'owner');`
3. Install the Supabase CLI and deploy: `supabase functions deploy gateway` and `supabase functions deploy notify-status`.
4. Set the secrets (`supabase secrets set NAME=value`):
   `TURNSTILE_SECRET`, `RATE_SALT` (a long random text), `SITE_ORIGIN` (exactly the address of the site, for example `https://anuragsventure.github.io`), `ADMIN_NOTIFY_EMAIL`, `WEBHOOK_SECRET`.
   The gateway answers "not set up yet" until `SITE_ORIGIN` and `RATE_SALT` are set.
   Leave `MAIL_ENABLED` unset. Set it to `true`, together with `MAIL_API_URL`, `MAIL_API_KEY` and `MAIL_FROM`, only when the owner approves real mail.
5. Create a Cloudflare Turnstile widget and wire its token into `js/config.js` as `getCaptchaToken` (the site key is public, the secret is not). The Legal page must then name Cloudflare as a processor.
6. Database Webhook for approval and decline mail: Dashboard, Database, Webhooks, table `exhibitions`, events `UPDATE` and `DELETE`, function `notify-status`, header `x-webhook-secret`.
7. Daily housekeeping: Dashboard, Database, Cron, run `select housekeeping();` once a day.
8. Put the Project URL and the anon key into `js/config.js`, and the admin addresses into `adminEmails` (this list only changes what the page shows; the `admins` table is what the database enforces).

## Authentication settings (Dashboard, Authentication)

| Setting | Value |
| --- | --- |
| Allow new users to sign up | **Off**. Create admin users by invitation only |
| Confirm email | **On** |
| Email provider | On. Disable every other provider (no phone, no social) |
| Site URL | The exact address of the site, for example `https://anuragsventure.github.io/Srjan/` |
| Redirect URLs | Only `https://anuragsventure.github.io/Srjan/admin.html` (add the custom domain version later, and remove the old one) |
| Email OTP expiry | 3600 seconds or less |
| Rate limits | Keep the defaults or lower them |

The admin page sends the sign in link back to the page it was opened on, so the redirect list must contain the real path of `admin.html`.

## Backup and restore

* **Database**: the free plan has no automatic downloadable backup. Run weekly from any computer with the CLI:
  `supabase db dump --db-url "<connection string>" -f srjan-$(date +%F).sql` and keep the file somewhere private and encrypted.
  A paid plan adds daily backups and point in time recovery (Dashboard, Database, Backups).
* **Storage**: pictures are not part of a database dump. Copy them weekly: `supabase storage cp -r ss:///artworks ./artworks-backup --experimental`.
* **Restore**: create a new empty project, run `schema.sql`, then `psql "<new connection string>" -f srjan-DATE.sql` (data only dumps use `--data-only`), then copy the storage folder back with `supabase storage cp`.
* **Erasure**: files and personal data of an erased or declined application must also be removed from every backup copy when those copies are next rotated. Write the rotation date in the log.
* Test one full restore before go live.

## What the schema guarantees

* Visitors can read and write no table and no file directly. Every public request goes through `gateway`.
* The caller never supplies an id for an existing record, a file path, or someone else's data: the gateway creates the id and every path.
* Email, phone, lengths, date order and the number of works are checked in the gateway and again by table constraints.
* `admin_note`, email, phone and rights records are never returned publicly.
* Declining an exhibition deletes the records of its pictures; deleting it deletes every record. The files are deleted by the admin page and again by `notify-status`.
* No visitor and no signed in person can call an internal database function.
* Enquiries are linked to a real work of a real approved exhibition, and only when the creator ticked "open to introductions".
