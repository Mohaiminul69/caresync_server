// Creates the demo accounts if they do not exist. Safe to re-run.
//   Admin:   admin@caresync.com / Admin@1234
//   Patient: patient@caresync.com / Patient@1234
// Run: npm run seed:admin
import { client, db } from '../config/db.ts';
import { auth } from '../lib/auth.ts';

const users = db.collection('user');

async function ensureUser(name: string, email: string, password: string, role: 'admin' | 'user') {
  if (!(await users.findOne({ email }))) {
    // Sign-up only allows patient or doctor; admin is set directly below.
    await auth.api.signUpEmail({ body: { name, email, password, role: 'user' } });
  }
  await users.updateOne({ email }, { $set: { role, emailVerified: true } });
  console.log(`${role === 'admin' ? 'Admin' : 'Patient'} ready: ${email}`);
}

try {
  await ensureUser('CareSync Admin', 'admin@caresync.com', 'Admin@1234', 'admin');
  await ensureUser('Rakib Hasan', 'patient@caresync.com', 'Patient@1234', 'user');
} finally {
  await client.close();
}
