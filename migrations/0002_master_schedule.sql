-- Add master directory, weekly working hours, absences and per-master conflict protection.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS masters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS master_schedule (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  master_id INTEGER NOT NULL REFERENCES masters(id) ON DELETE CASCADE,
  weekday INTEGER NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  is_working INTEGER NOT NULL DEFAULT 1 CHECK (is_working IN (0,1)),
  start_time TEXT NOT NULL DEFAULT '09:00',
  end_time TEXT NOT NULL DEFAULT '19:00',
  UNIQUE(master_id, weekday),
  CHECK (start_time < end_time)
);

CREATE TABLE IF NOT EXISTS master_absences (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  master_id INTEGER NOT NULL REFERENCES masters(id) ON DELETE CASCADE,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('Выходной','Отпуск','Больничный','Другое')),
  note TEXT NOT NULL DEFAULT '',
  CHECK (start_date <= end_date)
);

ALTER TABLE bookings ADD COLUMN master_id INTEGER REFERENCES masters(id);
CREATE INDEX IF NOT EXISTS idx_bookings_master_time ON bookings(master_id, starts_at, ends_at, status);
CREATE INDEX IF NOT EXISTS idx_master_absences_dates ON master_absences(master_id, start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_master_schedule_master_weekday ON master_schedule(master_id, weekday);

CREATE TRIGGER IF NOT EXISTS prevent_master_booking_overlap_insert
BEFORE INSERT ON bookings
WHEN NEW.master_id IS NOT NULL AND NEW.status = 'confirmed'
BEGIN
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM bookings b
    WHERE b.master_id = NEW.master_id
      AND b.status = 'confirmed'
      AND NEW.starts_at < b.ends_at
      AND NEW.ends_at > b.starts_at
  ) THEN RAISE(ABORT, 'MASTER_BOOKING_OVERLAP') END;
END;

CREATE TRIGGER IF NOT EXISTS prevent_master_booking_overlap_update
BEFORE UPDATE OF master_id, starts_at, ends_at, status ON bookings
WHEN NEW.master_id IS NOT NULL AND NEW.status = 'confirmed'
BEGIN
  SELECT CASE WHEN EXISTS (
    SELECT 1 FROM bookings b
    WHERE b.id <> NEW.id
      AND b.master_id = NEW.master_id
      AND b.status = 'confirmed'
      AND NEW.starts_at < b.ends_at
      AND NEW.ends_at > b.starts_at
  ) THEN RAISE(ABORT, 'MASTER_BOOKING_OVERLAP') END;
END;
