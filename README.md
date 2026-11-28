# BotBooking

Telegram appointment booking for a small business, built with Cloudflare Workers and D1.

## Included
- Telegram booking flow: service → master (or any available) → date → available slot → name → phone.
- Individual weekly working hours (ISO weekdays Monday=1 through Sunday=7).
- Day off, vacation, sick leave and other absence periods.
- Availability calculation using service duration and each master's schedule.
- SQL triggers reject overlapping confirmed bookings for the same master, including concurrent insert attempts.
- Customer booking list and self-cancellation.
- Owner commands for services, masters, schedules, absences and daily appointments.
- Optional Telegram webhook secret validation using `WEBHOOK_SECRET`.

## Owner commands
- `/helpadmin` — command reference
- `/addmaster Name | Description`
- `/masters`
- `/schedule MASTER_ID WEEKDAY HH:MM HH:MM`
- `/schedule MASTER_ID WEEKDAY off`
- `/absence MASTER_ID YYYY-MM-DD YYYY-MM-DD Причина | note`
- `/absences MASTER_ID`
- `/delabsence ABSENCE_ID`
- `/addservice Name | Price | DurationMinutes`
- `/services`, `/today`, `/ondate YYYY-MM-DD`, `/cancel BOOKING_ID`

Reasons for absence: `Выходной`, `Отпуск`, `Больничный`, `Другое`.

## Configuration
Set Cloudflare Worker variables: `BUSINESS_NAME`, `TIMEZONE`, `OWNER_ID`, `SLOT_STEP_MINUTES`. Set `BOT_TOKEN` as a Worker secret, never commit it. Optional `WEBHOOK_SECRET` must match Telegram's `secret_token` configured on the webhook. Bind D1 as `DB`.

## Database migration
For a fresh, empty D1 database, apply `migrations/0001_init.sql` then `migrations/0002_master_schedule.sql`.
For an existing database, take a backup and inspect `sqlite_master` and `PRAGMA table_info(bookings)` first. Do not rerun the initial migration blindly. Apply migration 0002 exactly once using Wrangler's migration workflow. Existing bookings receive a NULL `master_id`; assign masters only after confirming the business's real appointment data.

## Deploy using GitHub Actions (iPhone-friendly)
The manual workflow is `.github/workflows/deploy-cloudflare.yml`. It applies tracked D1 migrations, stores the Telegram token as a Worker secret, deploys the Worker, and registers the Telegram webhook.

1. Create a **new empty** Cloudflare D1 database named `botbooking`. Do not point this workflow at a database containing existing bookings unless its schema and migration history have been checked first.
2. In GitHub → Settings → Secrets and variables → Actions, add these repository secrets:
   - `CLOUDFLARE_API_TOKEN` — Cloudflare API token with permissions to edit Workers and D1 for the target account.
   - `CLOUDFLARE_ACCOUNT_ID` — Cloudflare account ID.
   - `D1_DATABASE_ID` — ID of the new D1 database.
   - `TELEGRAM_BOT_TOKEN` — token from BotFather (secret; never commit or paste into chat).
   - `TELEGRAM_OWNER_ID` — numeric Telegram user ID of the salon owner.
3. In Cloudflare, enable the Worker `workers.dev` subdomain if it is not already enabled.
4. In GitHub → Actions → Deploy BotBooking to Cloudflare → Run workflow, enter:
   - `worker_url`: the Worker URL, normally `https://botbooking.<your-subdomain>.workers.dev`.
   - `business_name`: the real salon/business name.
   - `timezone`: the business's IANA timezone, e.g. `Europe/Stockholm` (use the actual business location).
5. Confirm the workflow finishes successfully. Then open the bot in Telegram and send `/start`; send `/myid` to verify the configured owner ID.

The workflow is manual by design: it will not deploy on every push. Never use a database with existing customer bookings for the first deployment without a backup and schema review.

## Validation
GitHub Actions checks JavaScript syntax and executes the SQLite migration/overlap tests on pushes and pull requests.
