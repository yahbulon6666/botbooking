# Master schedule module

This branch adds the database and backend primitives for individual master schedules.

## Migration
Apply `migrations/0002_master_schedule.sql` only after taking a D1 backup and confirming that `migrations/0001_init.sql` has already been applied. Existing bookings receive `master_id = NULL`; they remain intact and are not automatically assigned to a master.

## Module
`src/master-schedule.js` exports:
- `listMasters(db)`
- `getMasterAvailability(db, masterId, date)`
- `setMasterDay(db, masterId, weekday, isWorking, startTime, endTime)`
- `addMasterAbsence(db, masterId, startDate, endDate, reason, note)`
- `removeMasterAbsence(db, absenceId)`
- `getMasterSlots(db, masterId, date, durationMinutes, stepMinutes)`
- `assertMasterCanTakeBooking(db, masterId, startsAt, endsAt)`

Weekdays use ISO numbering (Monday=1 ... Sunday=7). Absence reasons are Выходной, Отпуск, Больничный and Другое. SQL triggers independently reject overlapping confirmed bookings for the same master, including concurrent insert attempts.

## Required application wiring (not yet included in this branch)
The current `src/index.js` booking conversation still follows the old service/date/time/name/phone flow. Before deploying this feature, wire master selection after service selection, generate each master's slots, save the selected `master_id` in the session, and call `assertMasterCanTakeBooking` immediately before insert. Add owner-only Telegram commands or an admin UI for master creation, weekly schedule changes and absence management. Do not claim master selection is live until this wiring and end-to-end Telegram tests are complete.

The current base migration also needs correction: `services.ame` is a typo and should be `services.name`. For a fresh database, fix `0001_init.sql` before applying migrations. For an existing database, inspect its actual schema before applying any repair; never blindly rerun a CREATE TABLE migration.
