// Seeds departments, doctors (each with an operator login) and reviews. Safe to re-run.
// Run: npm run seed:doctors   Doctor logins use the password Doctor@1234.
import { client, db } from '../config/db.ts';
import { createIndexes } from '../config/indexes.ts';
import { auth } from '../lib/auth.ts';
import { departmentsCollection } from '../modules/department/department.model.ts';
import { doctorsCollection, type Doctor } from '../modules/doctor/doctor.model.ts';
import { reviewsCollection, type Review } from '../modules/review/review.model.ts';
import { departments, doctors, patientNames, reviewComments, type SeedDoctor } from './seed-data.ts';

const DOCTOR_PASSWORD = 'Doctor@1234';
const users = db.collection<{ email: string; role: string }>('user');

// Small fixed-seed generator so every run produces the same reviews.
let state = 20261222;
const rand = () => ((state = (state * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const pick = <T>(list: T[]) => list[Math.floor(rand() * list.length)]!;

const slugify = (name: string) =>
  name.replace(/^Dr\.\s*/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

const emailFor = (slug: string) => `${slug.replace(/-/g, '.')}@caresync.com`;

function bioFor(d: SeedDoctor) {
  const [he, his] = d.she ? ['She', 'her'] : ['He', 'his'];
  const topics = d.expertise.slice(0, 3).join(', ').toLowerCase();
  return `${d.name} is a ${d.specialty.toLowerCase()} with ${d.years} years of experience in ${topics}. ${he} previously served at ${d.past.place} and now consults at ${d.clinic}, where ${he.toLowerCase()} sees patients in person${d.modes.includes('online') ? ' and by video' : ''}. ${he} speaks Bangla and English and shares ${his} prescription digitally after every visit.`;
}

async function ensureOperator(name: string, email: string) {
  const existing = await users.findOne({ email });
  if (!existing) {
    await auth.api.signUpEmail({ body: { name, email, password: DOCTOR_PASSWORD, role: 'operator' } });
  }
  await users.updateOne({ email }, { $set: { role: 'operator', emailVerified: true } });
  const user = await users.findOne({ email });
  return user!._id.toString();
}

function makeReviews(doctorId: Doctor['_id'], modes: Doctor['modes']): Review[] {
  const count = 4 + Math.floor(rand() * 6);
  return Array.from({ length: count }, () => {
    const r = rand();
    const rating = r < 0.7 ? 5 : r < 0.93 ? 4 : 3;
    const daysAgo = 2 + Math.floor(rand() * 120);
    return {
      doctorId: doctorId!,
      patientName: pick(patientNames),
      rating,
      comment: pick(reviewComments),
      mode: pick(modes),
      createdAt: new Date(Date.now() - daysAgo * 86_400_000),
    };
  });
}

try {
  await createIndexes();

  for (const dep of departments) {
    await departmentsCollection.updateOne({ slug: dep.slug }, { $set: dep }, { upsert: true });
  }

  for (const d of doctors) {
    const slug = slugify(d.name);
    const email = emailFor(slug);
    const userId = await ensureOperator(d.name, email);
    const now = new Date();

    const fields: Omit<Doctor, '_id' | 'rating' | 'reviewCount' | 'topRated' | 'createdAt'> = {
      userId,
      slug,
      name: d.name,
      email,
      image: null,
      department: d.department,
      specialty: d.specialty,
      focus: d.focus,
      degrees: d.degrees,
      bmdcReg: d.bmdcReg,
      experienceYears: d.years,
      patientsCount: d.patients,
      city: d.city,
      area: d.area,
      clinic: { name: d.clinic, address: d.address },
      schedule: d.schedule,
      fee: d.fee,
      followUpFee: Math.round(d.fee / 2 / 50) * 50,
      modes: d.modes,
      bio: bioFor(d),
      expertise: d.expertise,
      experience: [
        { role: `Consultant ${d.specialty}`, place: d.clinic, period: '2021 – present' },
        d.past,
      ],
      languages: ['Bangla', 'English'],
      status: d.status ?? 'verified',
      // Placeholder files in the client's public/sample-documents. The second pending
      // doctor is missing a degree certificate, so admins see an incomplete application.
      documents: [
        { label: 'BMDC registration', url: '/sample-documents/bmdc-registration.svg' },
        ...(d.name === 'Dr. Farzana Yasmin' ? [] : [{ label: 'Degree certificate', url: '/sample-documents/degree-certificate.svg' }]),
      ],
      updatedAt: now,
    };

    const doctor = await doctorsCollection.findOneAndUpdate(
      { slug },
      { $set: fields, $setOnInsert: { createdAt: now, rating: 0, reviewCount: 0, topRated: false } },
      { upsert: true, returnDocument: 'after' }
    );

    await reviewsCollection.deleteMany({ doctorId: doctor!._id });
    const reviews = d.status ? [] : makeReviews(doctor!._id, d.modes);
    if (reviews.length > 0) await reviewsCollection.insertMany(reviews);

    const reviewCount = reviews.length;
    const rating = reviewCount
      ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount) * 10) / 10
      : 0;
    await doctorsCollection.updateOne(
      { _id: doctor!._id },
      { $set: { rating, reviewCount, topRated: rating >= 4.8 && reviewCount >= 6 } }
    );
  }

  console.log(`Seeded ${departments.length} departments and ${doctors.length} doctors.`);
  console.log(`Doctor logins: <first>.<last>@caresync.com / ${DOCTOR_PASSWORD}`);
} finally {
  await client.close();
}
