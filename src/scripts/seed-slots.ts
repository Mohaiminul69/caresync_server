// Adds 30-minute slots for every verified doctor over the next 14 days, following
// each doctor's schedule (e.g. "Sat–Thu, 4:00–8:30 PM"). Existing slots are kept,
// so re-running only tops up new days. Run: npm run seed:slots
import type { AnyBulkWriteOperation } from 'mongodb';
import { client } from '../config/db.ts';
import { createIndexes } from '../config/indexes.ts';
import { addDays, dhakaNow, fromMinutes, isPast, toMinutes } from '../lib/time.ts';
import { doctorsCollection } from '../modules/doctor/doctor.model.ts';
import { slotsCollection, type Slot } from '../modules/slot/slot.model.ts';

const DAYS_AHEAD = 14;
const SLOT_MINUTES = 30;
// Week as written in schedules, starting Saturday like the Bangladeshi work week.
const WEEK = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const JS_DAY: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function parseSchedule(schedule: string) {
  const m = schedule.match(/^(\w{3})–(\w{3}), (\d{1,2}):(\d{2})–(\d{1,2}):(\d{2}) (AM|PM)$/);
  if (!m) throw new Error(`Unreadable schedule: ${schedule}`);
  const [, fromDay, toDay, h1, m1, h2, m2, ampm] = m;
  const days = WEEK.slice(WEEK.indexOf(fromDay!), WEEK.indexOf(toDay!) + 1).map((d) => JS_DAY[d]!);
  const to24 = (h: string) => (Number(h) % 12) + (ampm === 'PM' ? 12 : 0);
  return {
    days: new Set(days),
    start: to24(h1!) * 60 + Number(m1),
    end: to24(h2!) * 60 + Number(m2),
  };
}

try {
  await createIndexes();
  const doctors = await doctorsCollection.find({ status: 'verified' }).toArray();
  const today = dhakaNow().date;
  let added = 0;

  for (const doctor of doctors) {
    const { days, start, end } = parseSchedule(doctor.schedule);
    const ops: AnyBulkWriteOperation<Slot>[] = [];
    for (let i = 0; i < DAYS_AHEAD; i++) {
      const date = addDays(today, i);
      if (!days.has(new Date(`${date}T00:00:00Z`).getUTCDay())) continue;

      for (let t = start, n = 0; t + SLOT_MINUTES <= end; t += SLOT_MINUTES, n++) {
        const startTime = fromMinutes(t);
        if (isPast(date, startTime)) continue;
        // Doctors who offer both modes alternate them through the evening.
        const mode = doctor.modes.length === 2 ? doctor.modes[n % 2]! : doctor.modes[0]!;
        ops.push({
          updateOne: {
            filter: { doctorId: doctor._id, date, startTime },
            update: {
              $setOnInsert: {
                doctorId: doctor._id,
                date,
                startTime,
                endTime: fromMinutes(t + SLOT_MINUTES),
                fee: doctor.fee,
                mode,
                createdAt: new Date(),
              },
            },
            upsert: true,
          },
        });
      }
    }
    if (ops.length > 0) added += (await slotsCollection.bulkWrite(ops, { ordered: false })).upsertedCount;
  }
  console.log(`Added ${added} slots for ${doctors.length} doctors (${today} + ${DAYS_AHEAD} days).`);
} finally {
  await client.close();
}
