// Creates the admin account (admin@caresync.com / Admin@1234) if it does not exist.
// Run: npm run seed:admin
import { client, db } from '../config/db.ts';
import { auth } from '../lib/auth.ts';

const email = 'admin@caresync.com';
const users = db.collection('user');

try {
  if (!(await users.findOne({ email }))) {
    await auth.api.signUpEmail({
      body: { name: 'CareSync Admin', email, password: 'Admin@1234', role: 'user' },
    });
  }
  await users.updateOne({ email }, { $set: { role: 'admin', emailVerified: true } });
  console.log(`Admin ready: ${email}`);
} finally {
  await client.close();
}
