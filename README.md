# CareSync (Server)

REST API for CareSync, a telehealth booking platform for Bangladesh. It handles auth, doctor search, slots and bookings, SSLCommerz sandbox payments, the doctor queue and prescriptions, analytics, admin tools, the Gemini-powered AI Health Assistant, support tickets, profiles and saved doctors.

The front end lives in [caresync_client](https://github.com/Mohaiminul69/caresync_client).

- **Live API:** https://caresyncserver.vercel.app (health check: `/api/health`)
- **Live site:** https://caresyncclient.vercel.app

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@caresync.com | Admin@1234 |
| Doctor (operator) | nusrat.jahan@caresync.com | Doctor@1234 |
| Patient | patient@caresync.com | Patient@1234 |

## Tech

Express 5, TypeScript (ESM), the MongoDB Node driver, Better Auth (MongoDB adapter, email + Google, JWT plugin), zod 4 and the Google Gen AI SDK (`@google/genai`).

Each feature is a module under `src/modules/<name>/` with model, repository, service, controller and routes files. Every route is mounted under `/api`.

## Key behaviour

- **Auth and roles (C3).** `requireAuth(...roles)` verifies the Better Auth JWT (`Authorization: Bearer …`) and re-reads the user on every request, so role changes and suspensions apply at once. It returns 401 without a valid token and 403 for the wrong role or a suspended account. Protected areas include `/api/appointments`, `/api/slots`, `/api/admin/*`, `/api/analytics/*`, `/api/profile` and `/api/saved-doctors`. Role `admin` is never accepted from sign-up or profile updates.
- **No double booking (C2).** A partial unique index (`one_active_booking_per_slot`) allows only one active booking per doctor, date and start time, and a clash returns 409. Doctors cannot create overlapping slots.
- **Doctor search (C4).** `GET /api/doctors` filters by `department`, `minFee`/`maxFee`, `location`/`city`, `mode` and a `search` text query, sorts by rating, fee or experience, and pages with `.skip().limit()`.
- **Doctor analytics (C1).** `GET /api/analytics/operator` uses `$match`/`$group`/`$project` pipelines to return revenue, monthly volume, average rating and growth.
- **Payments.** SSLCommerz sandbox with success, fail, cancel and IPN handlers. Each payment stores the transaction id, booking ref, Paid/Unpaid status and a timestamp. Bookings are held as Pending until payment confirms them.
- **AI assistant.** `POST /api/ai/chat` (signed-in users) calls Google Gemini with structured JSON output: urgency, department (limited to real departments), red flags and self-care. It returns top verified doctors with their next open slot. Emergencies are directed to 999. Answers are grounded in approved CareSync policy answers (`ai.faq.ts`, matched by keyword) and, when a patient asks about their own appointments, payments or prescriptions, in their records, which the server looks up and scopes to them (`ai.context.ts`). `POST /api/ai/chat/stream` streams the reply as it is written. Limits: 20 messages an hour per user and 12 turns per chat. Without `GEMINI_API_KEY` it answers 503 and the rest of the API keeps working.
- **Serverless-friendly.** Nothing is kept in memory between requests. Rate limits and chats are stored in MongoDB.

## Endpoints (summary)

| Area | Routes |
| --- | --- |
| Auth | `/api/auth/*` (Better Auth), `GET /api/me` |
| Doctors | `GET /api/doctors`, `GET /api/doctors/:slug`, `GET/POST /api/doctors/me`, `PATCH /api/doctors/me/documents` |
| Departments | `GET /api/departments` |
| Slots | `GET/POST /api/slots`, `DELETE /api/slots/:id` (doctors); patients see open slots on `GET /api/doctors/:slug/slots` |
| Appointments | create, list, `stats`, `cancel`, doctor `status`/`attendance`/`prescription`/`history` |
| Payments | `POST /api/payments/init`, SSLCommerz `success`/`fail`/`cancel`/`ipn`, `GET /api/payments`, `GET /api/payments/:tranId` |
| Analytics | `GET /api/analytics/operator` |
| Admin | `overview`, `doctors` (status, badge), `users` (role, suspension), `departments`, `payments` (+ CSV export) |
| AI | `GET /api/ai/status`, `POST /api/ai/chat`, `POST /api/ai/chat/stream` (NDJSON stream), `GET/DELETE /api/ai/chats/:id` |
| Tickets | `POST /api/tickets` (public), admin `GET /api/tickets`, `PATCH /api/tickets/:id/status` |
| Profile | `GET/PATCH /api/profile`, `POST /api/profile/avatar` (ImgBB) |
| Saved doctors | `GET /api/saved-doctors`, `GET /ids`, `PUT/DELETE /:doctorId` (patients) |

## Local setup

```bash
npm install
cp .env.example .env    # fill in the values below
npm run db:indexes
npm run seed:admin
npm run seed:doctors
npm run seed:slots
npm run seed:appointments
npm run dev             # http://localhost:5000
```

| Variable | Required | Purpose |
| --- | --- | --- |
| `MONGODB_URI`, `DB_NAME` | yes | MongoDB Atlas connection |
| `BETTER_AUTH_SECRET` | yes | 32+ character random string |
| `BETTER_AUTH_URL` | yes | Site users sign in on (the client URL) |
| `CLIENT_URL` | yes | Client origin for CORS and payment redirects |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | optional | Google sign-in |
| `SSLCZ_STORE_ID`, `SSLCZ_STORE_PASSWORD` | for payments | SSLCommerz **sandbox** store |
| `GEMINI_API_KEY` | for AI | Google AI Studio key (free tier); `GEMINI_MODEL` defaults to `gemini-2.5-flash`, with `GEMINI_FALLBACK_MODELS` tried when it is busy |
| `IMGBB_API_KEY` | optional | Profile photo uploads; without it users paste an image link |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Watch mode with tsx |
| `npm run build` / `npm start` | Compile to `dist` and run |
| `npm run typecheck` | TypeScript check |
| `npm run db:indexes` | Create all MongoDB indexes |
| `npm run seed:admin` | Admin account |
| `npm run seed:doctors` | Departments, 26 doctors and reviews |
| `npm run seed:slots` | Two weeks of slots from today |
| `npm run seed:appointments` | Six months of demo bookings and payments (re-runnable) |

## Deployment

Deployed on Vercel (Express preset) from `main`. `vercel.json` builds into `dist`, and Vercel serves the default export of `dist/app.js`. Set the environment variables above in the Vercel project. Atlas network access must allow Vercel (`0.0.0.0/0`).
