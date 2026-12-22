import { ObjectId, type Filter } from 'mongodb';
import type { Role } from '../../lib/auth.ts';
import { HttpError } from '../../lib/http-error.ts';
import { addDays, dhakaNow } from '../../lib/time.ts';
import type { AuthUser } from '../../middlewares/auth.ts';
import departmentService from '../department/department.service.ts';
import type { Doctor, DoctorStatus } from '../doctor/doctor.model.ts';
import { toPaymentView } from '../payment/payment.service.ts';
import type { Payment } from '../payment/payment.model.ts';
import adminRepository, { type UserRecord } from './admin.repository.ts';

export const PERIODS = ['6m', 'month', 'year'] as const;
export type Period = (typeof PERIODS)[number];
export const PAYMENT_FILTERS = ['all', 'paid', 'unpaid', 'refunded'] as const;
export type PaymentFilter = (typeof PAYMENT_FILTERS)[number];

const notFound = (what: string) => new HttpError(404, 'NOT_FOUND', `This ${what} could not be found.`);
const toId = (id: string, what: string) => {
  if (!ObjectId.isValid(id)) throw notFound(what);
  return new ObjectId(id);
};
const page = (p: number, limit: number, total: number) => ({ page: p, limit, total, totalPages: Math.ceil(total / limit) });

// ---------- overview

/** Midnight in Dhaka (UTC+6, no daylight saving) on the first day of a "YYYY-MM" month. */
const monthStart = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, 1) - 6 * 3_600_000);
};
const shiftMonth = (month: string, n: number) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1 + n, 1)).toISOString().slice(0, 7);
};
const monthsIn: Record<Period, (thisMonth: string) => number> = {
  '6m': () => 6,
  month: () => 1,
  year: (thisMonth) => Number(thisMonth.slice(5, 7)),
};

const overview = async (period: Period) => {
  const today = dhakaNow().date;
  const thisMonth = today.slice(0, 7);
  const span = monthsIn[period](thisMonth);
  const firstMonth = shiftMonth(thisMonth, 1 - span);
  const from = monthStart(firstMonth);
  const to = monthStart(shiftMonth(thisMonth, 1));
  const previousFrom = monthStart(shiftMonth(firstMonth, -span));
  const chartMonths = Math.max(6, span);
  const chartFrom = shiftMonth(thisMonth, 1 - chartMonths);

  const [current, previous, monthly, roles, active, departments, byDepartment] = await Promise.all([
    adminRepository.revenueBetween(from, to),
    adminRepository.revenueBetween(previousFrom, from),
    adminRepository.monthlyRevenue(monthStart(chartFrom)),
    adminRepository.usersByRole(),
    adminRepository.activeAppointments(),
    departmentService.listWithCounts(),
    adminRepository.bookingsByDepartment(`${firstMonth}-01`, addDays(`${shiftMonth(thisMonth, 1)}-01`, -1)),
  ]);

  const role = (r: string) => roles.find((x) => x.role === r)?.count ?? 0;
  const totalBookings = byDepartment.reduce((sum, d) => sum + d.count, 0);
  const name = (slug: string) => departments.find((d) => d.slug === slug)?.name ?? slug;
  const byMonth = new Map(monthly.map((m) => [m.month, m.revenue]));

  return {
    period,
    revenue: current.revenue,
    payments: current.count,
    platformFees: current.count * 50,
    growth: previous.revenue ? Math.round(((current.revenue - previous.revenue) / previous.revenue) * 100) : null,
    users: { total: roles.reduce((s, r) => s + r.count, 0), patients: role('user'), doctors: role('operator'), admins: role('admin') },
    activeAppointments: active,
    specialties: byDepartment.slice(0, 5).map((d) => ({
      slug: d.department,
      name: name(d.department),
      bookings: d.count,
      share: totalBookings ? Math.round((d.count / totalBookings) * 100) : 0,
    })),
    monthly: Array.from({ length: chartMonths }, (_, i) => {
      const month = shiftMonth(chartFrom, i);
      return { month, revenue: byMonth.get(month) ?? 0 };
    }),
  };
};

// ---------- doctor verification

const toAdminDoctor = (d: Doctor) => ({
  id: d._id!.toHexString(),
  slug: d.slug,
  name: d.name,
  email: d.email,
  image: d.image,
  department: d.department,
  specialty: d.specialty,
  degrees: d.degrees,
  bmdcReg: d.bmdcReg,
  city: d.city,
  area: d.area,
  clinic: d.clinic,
  documents: d.documents ?? [],
  status: d.status,
  statusNote: d.statusNote ?? '',
  topRated: d.topRated,
  appliedAt: d.createdAt,
  reviewedAt: d.reviewedAt ?? null,
});

const doctors = async (q: { status: DoctorStatus; page: number; limit: number }) => {
  const [items, counts] = await Promise.all([
    adminRepository.doctorPage(q.status, (q.page - 1) * q.limit, q.limit),
    adminRepository.doctorStatusCounts(),
  ]);
  const count = (s: DoctorStatus) => counts.find((c) => c.status === s)?.count ?? 0;
  return {
    data: items.map(toAdminDoctor),
    counts: { pending: count('pending'), verified: count('verified'), rejected: count('rejected'), suspended: count('suspended') },
    meta: page(q.page, q.limit, count(q.status)),
  };
};

const setDoctorStatus = async (id: string, status: DoctorStatus, note: string) => {
  const doctor = await adminRepository.findDoctor(toId(id, 'doctor'));
  if (!doctor) throw notFound('doctor');
  if (doctor.status === status) throw new HttpError(409, 'NO_CHANGE', `This doctor is already ${status}.`);
  if (status === 'pending') throw new HttpError(400, 'VALIDATION_ERROR', 'Choose verify, reject or suspend.');
  if ((status === 'rejected' || status === 'suspended') && !note) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Give the doctor a reason.');
  }
  const fields: Partial<Doctor> = { status, statusNote: status === 'verified' ? '' : note, reviewedAt: new Date() };
  // Only verified doctors can carry the top-rated badge.
  if (status !== 'verified') fields.topRated = false;
  await adminRepository.updateDoctor(doctor._id!, fields);
  return toAdminDoctor({ ...doctor, ...fields });
};

const setBadge = async (id: string, topRated: boolean) => {
  const doctor = await adminRepository.findDoctor(toId(id, 'doctor'));
  if (!doctor) throw notFound('doctor');
  if (topRated && doctor.status !== 'verified') {
    throw new HttpError(409, 'NOT_VERIFIED', 'Only verified doctors can get the top-rated badge.');
  }
  await adminRepository.updateDoctor(doctor._id!, { topRated });
  return toAdminDoctor({ ...doctor, topRated });
};

// ---------- users & roles

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const users = async (q: { search?: string; role?: Role; page: number; limit: number }) => {
  const filter: Filter<UserRecord> = {};
  if (q.role) filter.role = q.role;
  if (q.search) {
    const re = new RegExp(escapeRegex(q.search), 'i');
    filter.$or = [{ name: re }, { email: re }];
  }
  const [items, total] = await Promise.all([
    adminRepository.userPage(filter, (q.page - 1) * q.limit, q.limit),
    adminRepository.countUsers(filter),
  ]);
  const doctors = await adminRepository.doctorsByUserIds(items.map((u) => u._id.toHexString()));
  return {
    data: items.map((u) => {
      const doctor = doctors.find((d) => d.userId === u._id.toHexString());
      return {
        id: u._id.toHexString(),
        name: u.name,
        email: u.email,
        image: u.image ?? null,
        role: u.role,
        suspended: u.suspended ?? false,
        createdAt: u.createdAt,
        doctor: doctor ? { id: doctor._id!.toHexString(), slug: doctor.slug, status: doctor.status, topRated: doctor.topRated } : null,
      };
    }),
    meta: page(q.page, q.limit, total),
  };
};

async function findOtherUser(admin: AuthUser, id: string) {
  const user = await adminRepository.findUser(toId(id, 'user'));
  if (!user) throw notFound('user');
  if (user._id.toHexString() === admin.id) {
    throw new HttpError(409, 'OWN_ACCOUNT', 'You cannot change your own account here.');
  }
  return user;
}

const setRole = async (admin: AuthUser, id: string, role: Role) => {
  const user = await findOtherUser(admin, id);
  if (user.role === role) throw new HttpError(409, 'NO_CHANGE', `This account is already ${role}.`);
  await adminRepository.updateUser(user._id, { role });
  return { id, role };
};

const setSuspended = async (admin: AuthUser, id: string, suspended: boolean) => {
  const user = await findOtherUser(admin, id);
  await adminRepository.updateUser(user._id, { suspended });
  if (suspended) await adminRepository.endSessions(user._id);
  return { id, suspended };
};

// ---------- departments

const slugify = (name: string) => name.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const createDepartment = async (input: { name: string; blurb: string }) => {
  const slug = slugify(input.name);
  if (!slug) throw new HttpError(400, 'VALIDATION_ERROR', 'Use letters in the department name.');
  if (await adminRepository.findDepartment(slug)) {
    throw new HttpError(409, 'DEPARTMENT_EXISTS', 'That department already exists.');
  }
  await adminRepository.insertDepartment({ slug, ...input });
  return { slug, ...input, doctorCount: 0 };
};

const updateDepartment = async (slug: string, input: { name: string; blurb: string }) => {
  if (!(await adminRepository.findDepartment(slug))) throw notFound('department');
  await adminRepository.updateDepartment(slug, input);
  return { slug, ...input };
};

const deleteDepartment = async (slug: string) => {
  if (!(await adminRepository.findDepartment(slug))) throw notFound('department');
  const doctors = await adminRepository.countDoctorsInDepartment(slug);
  if (doctors > 0) {
    throw new HttpError(409, 'DEPARTMENT_IN_USE', `${doctors} doctor profile(s) use this department. Move them first.`);
  }
  await adminRepository.deleteDepartment(slug);
};

// ---------- transactions

const PAYMENT_FILTER: Record<PaymentFilter, Filter<Payment>> = {
  all: {},
  paid: { status: 'paid', refundDue: { $ne: true } },
  unpaid: { status: { $in: ['initiated', 'failed', 'cancelled'] } },
  refunded: { refundDue: true },
};

const payments = async (q: { filter: PaymentFilter; page: number; limit: number }) => {
  const filter = PAYMENT_FILTER[q.filter];
  const [rows, total] = await Promise.all([
    adminRepository.paymentRows(filter, (q.page - 1) * q.limit, q.limit),
    adminRepository.countPayments(filter),
  ]);
  return {
    data: rows.map((p) => ({ ...toPaymentView(p), patientName: p.patientName ?? null })),
    meta: page(q.page, q.limit, total),
  };
};

const csvCell = (v: unknown) => {
  const s = v instanceof Date ? v.toISOString() : String(v ?? '');
  // Quote everything; neutralise spreadsheet formulas.
  return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

const paymentsCsv = async (filter: PaymentFilter) => {
  const rows = await adminRepository.paymentRows(PAYMENT_FILTER[filter], 0, 5000);
  const header = ['Transaction ID', 'Booking ref', 'Patient', 'Doctor', 'Amount (BDT)', 'Status', 'Refund due', 'Method', 'Paid at', 'Created at'];
  const lines = rows.map((p) =>
    [p.tranId, p.ref, p.patientName, p.doctorName, p.amount, p.status, p.refundDue ? 'yes' : 'no', p.method, p.paidAt, p.createdAt]
      .map(csvCell)
      .join(',')
  );
  return [header.map(csvCell).join(','), ...lines].join('\r\n');
};

export default {
  overview,
  doctors,
  setDoctorStatus,
  setBadge,
  users,
  setRole,
  setSuspended,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  payments,
  paymentsCsv,
};
