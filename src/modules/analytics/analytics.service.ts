import { dhakaNow } from '../../lib/time.ts';
import type { AuthUser } from '../../middlewares/auth.ts';
import { getOwnDoctor } from '../slot/slot.service.ts';
import analyticsRepository from './analytics.repository.ts';

const MONTHS_SHOWN = 6;

/** "2026-12" minus n months. */
function shiftMonth(month: string, n: number) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y!, m! - 1 - n, 1));
  return d.toISOString().slice(0, 7);
}

const operator = async (user: AuthUser) => {
  const doctor = await getOwnDoctor(user.id);
  const today = dhakaNow().date;
  const thisMonth = today.slice(0, 7);
  const [months, rating, day] = await Promise.all([
    analyticsRepository.monthlyEarnings(doctor._id!),
    analyticsRepository.rating(doctor._id!),
    analyticsRepository.dayCounts(doctor._id!, today),
  ]);

  const byMonth = new Map(months.map((m) => [m.month, m]));
  const pick = (month: string) => byMonth.get(month) ?? { month, appointments: 0, revenue: 0 };
  const current = pick(thisMonth);
  const previous = pick(shiftMonth(thisMonth, 1));
  const n = (status: string) => day.find((d) => d.status === status)?.count ?? 0;

  return {
    totalAppointments: months.reduce((sum, m) => sum + m.appointments, 0),
    totalRevenue: months.reduce((sum, m) => sum + m.revenue, 0),
    month: { label: thisMonth, appointments: current.appointments, revenue: current.revenue },
    // Percent change in bookings against last month; null when there is nothing to compare.
    growth: previous.appointments ? Math.round(((current.appointments - previous.appointments) / previous.appointments) * 100) : null,
    rating,
    today: { total: day.reduce((sum, d) => sum + d.count, 0), completed: n('completed'), inProgress: n('in-progress') },
    monthly: Array.from({ length: MONTHS_SHOWN }, (_, i) => pick(shiftMonth(thisMonth, MONTHS_SHOWN - 1 - i))),
  };
};

export default { operator };
