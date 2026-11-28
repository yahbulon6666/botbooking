const minutes = (value) => {
  if (!/^([01]\\d|2[0-3]):[0-5]\\d$/.test(value || "")) throw new Error("INVALID_TIME");
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
};
const hhmm = (n) => String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0");

export function isoWeekday(date) {
  const d = new Date(date + "T12:00:00Z").getUTCDay();
  return d === 0 ? 7 : d;
}

export async function listMasters(db) {
  const { results = [] } = await db.prepare(
    "SELECT id,name,description FROM masters WHERE active=1 ORDER BY name"
  ).all();
  return results;
}

export async function getMasterAvailability(db, masterId, date) {
  const weekday = isoWeekday(date);
  const schedule = await db.prepare(
    "SELECT is_working,start_time,end_time FROM master_schedule WHERE master_id=? AND weekday=?"
  ).bind(masterId, weekday).first();
  if (!schedule || !schedule.is_working) return null;
  const absence = await db.prepare(
    "SELECT id,reason,note FROM master_absences WHERE master_id=? AND start_date<=? AND end_date>=? LIMIT 1"
  ).bind(masterId, date, date).first();
  if (absence) return null;
  return { start_time: schedule.start_time, end_time: schedule.end_time };
}

export async function setMasterDay(db, masterId, weekday, isWorking, startTime, endTime) {
  if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) throw new Error("INVALID_WEEKDAY");
  if (isWorking && minutes(startTime) >= minutes(endTime)) throw new Error("INVALID_WORKING_RANGE");
  await db.prepare(`
    INSERT INTO master_schedule(master_id,weekday,is_working,start_time,end_time)
    VALUES(?,?,?,?,?)
    ON CONFLICT(master_id,weekday) DO UPDATE SET
      is_working=excluded.is_working,start_time=excluded.start_time,end_time=excluded.end_time
  `).bind(masterId, weekday, isWorking ? 1 : 0, startTime, endTime).run();
}

export async function addMasterAbsence(db, masterId, startDate, endDate, reason, note = "") {
  if (startDate > endDate) throw new Error("INVALID_DATE_RANGE");
  const allowed = ["Выходной", "Отпуск", "Больничный", "Другое"];
  if (!allowed.includes(reason)) throw new Error("INVALID_ABSENCE_REASON");
  return db.prepare(
    "INSERT INTO master_absences(master_id,start_date,end_date,reason,note) VALUES(?,?,?,?,?)"
  ).bind(masterId, startDate, endDate, reason, note).run();
}

export async function removeMasterAbsence(db, absenceId) {
  return db.prepare("DELETE FROM master_absences WHERE id=?").bind(absenceId).run();
}

export async function getMasterSlots(db, masterId, date, durationMinutes, stepMinutes = 30) {
  if (!Number.isInteger(durationMinutes) || durationMinutes < 1) throw new Error("INVALID_DURATION");
  if (!Number.isInteger(stepMinutes) || stepMinutes < 5 || stepMinutes > 240) throw new Error("INVALID_STEP");
  const work = await getMasterAvailability(db, masterId, date);
  if (!work) return [];
  const { results = [] } = await db.prepare(
    "SELECT starts_at,ends_at FROM bookings WHERE master_id=? AND status='confirmed' AND substr(starts_at,1,10)=?"
  ).bind(masterId, date).all();
  const busy = results;
  const start = minutes(work.start_time), finish = minutes(work.end_time), slots = [];
  for (let t = start; t + durationMinutes <= finish; t += stepMinutes) {
    const from = date + "T" + hhmm(t) + ":00";
    const to = date + "T" + hhmm(t + durationMinutes) + ":00";
    if (!busy.some((b) => from < b.ends_at && to > b.starts_at)) slots.push(hhmm(t));
  }
  return slots;
}

export async function assertMasterCanTakeBooking(db, masterId, startsAt, endsAt) {
  if (!masterId || !(startsAt < endsAt)) throw new Error("INVALID_BOOKING_RANGE");
  const date = startsAt.slice(0, 10);
  if (endsAt.slice(0, 10) !== date) throw new Error("CROSS_DAY_BOOKING_UNSUPPORTED");
  const work = await getMasterAvailability(db, masterId, date);
  if (!work || startsAt.slice(11, 16) < work.start_time || endsAt.slice(11, 16) > work.end_time) {
    throw new Error("MASTER_NOT_WORKING");
  }
  const conflict = await db.prepare(
    "SELECT id FROM bookings WHERE master_id=? AND status='confirmed' AND starts_at<? AND ends_at>? LIMIT 1"
  ).bind(masterId, endsAt, startsAt).first();
  if (conflict) throw new Error("MASTER_BOOKING_OVERLAP");
  return true;
}
