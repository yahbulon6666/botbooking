import sqlite3
from pathlib import Path

db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys=ON")
db.executescript(Path("migrations/0001_init.sql").read_text())
db.execute("INSERT INTO services(name,duration_minutes) VALUES('Test',60)")
db.execute("INSERT INTO bookings(telegram_user_id,customer_name,phone,service_id,service_name,starts_at,ends_at,master_id) VALUES('u','A','+10000000',1,'Test','2026-12-01T10:00:00','2026-12-01T11:00:00',NULL)")
db.executescript(Path("migrations/0002_master_schedule.sql").read_text())
db.execute("INSERT INTO masters(name) VALUES('Мастер 1')")
db.execute("INSERT INTO masters(name) VALUES('Мастер 2')")
db.execute("INSERT INTO master_schedule(master_id,weekday,is_working,start_time,end_time) VALUES(1,2,1,'09:00','18:00')")
db.execute("INSERT INTO master_absences(master_id,start_date,end_date,reason) VALUES(1,'2026-12-08','2026-12-10','Отпуск')")
db.execute("INSERT INTO bookings(telegram_user_id,customer_name,phone,service_id,service_name,starts_at,ends_at,master_id) VALUES('u2','B','+10000001',1,'Test','2026-12-01T10:00:00','2026-12-01T11:00:00',1)")
try:
    db.execute("INSERT INTO bookings(telegram_user_id,customer_name,phone,service_id,service_name,starts_at,ends_at,master_id) VALUES('u3','C','+10000002',1,'Test','2026-12-01T10:30:00','2026-12-01T11:30:00',1)")
    raise AssertionError("same-master overlap was accepted")
except sqlite3.IntegrityError as e:
    assert "MASTER_BOOKING_OVERLAP" in str(e)
db.execute("INSERT INTO bookings(telegram_user_id,customer_name,phone,service_id,service_name,starts_at,ends_at,master_id) VALUES('u4','D','+10000003',1,'Test','2026-12-01T10:30:00','2026-12-01T11:30:00',2)")
db.execute("UPDATE bookings SET status='cancelled' WHERE master_id=1")
db.execute("INSERT INTO bookings(telegram_user_id,customer_name,phone,service_id,service_name,starts_at,ends_at,master_id) VALUES('u5','E','+10000004',1,'Test','2026-12-01T10:30:00','2026-12-01T11:30:00',1)")
print("PASS: base schema, schedule migration, absence, same-master overlap guard, different-master parallel booking, cancelled-slot reuse")
