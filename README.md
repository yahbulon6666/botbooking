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
For a fresh database, apply `migrations/0001_init.sql` then `migrations/0002_master_schedule.sql`.
For an existing database, take a backup and inspect `sqlite_master` and `PRAGMA table_info(bookings)` first. Do not rerun the initial migration blindly. Apply migration 0002 exactly once using Wrangler's migration workflow. Existing bookings receive a NULL `master_id`; assign masters only after confirming the business's real appointment data.

## Deploy
1. Create a Cloudflare D1 database and put its actual ID in `wrangler.toml`.
2. Apply migrations with Wrangler.
3. Set Worker secret `BOT_TOKEN`; set `OWNER_ID` and business variables.
4. Deploy the Worker.
5. Register Telegram webhook at `https://api.telegram.org/bot<TOKEN>/setWebhook` with the deployed Worker URL and, if configured, `secret_token`.
6. In Telegram, send `/myid` to obtain the owner ID, configure it, then use `/addservice`, `/addmaster` and `/schedule`.

## Validation
GitHub Actions checks JavaScript syntax and executes the SQLite migration/overlap tests on pushes and pull requests.
