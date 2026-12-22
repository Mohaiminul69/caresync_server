// Creates every MongoDB index the API relies on. Safe to re-run.
// Run: npm run db:indexes
import { client } from '../config/db.ts';
import { createIndexes } from '../config/indexes.ts';

try {
  await createIndexes();
  console.log('Indexes ready.');
} finally {
  await client.close();
}
