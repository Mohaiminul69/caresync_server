import { MongoClient } from 'mongodb';
import { HttpError } from '../lib/http-error.ts';
import { env } from './env.ts';

export const client = new MongoClient(env.MONGODB_URI, {
  serverSelectionTimeoutMS: 8000,
});

export const db = client.db(env.DB_NAME);

/**
 * Connects, or reconnects after a failed attempt. A failed auto-connect leaves the
 * driver closed for good, so on serverless every request calls this first.
 * Returns at once when already connected.
 */
export async function ensureConnected() {
  try {
    await client.connect();
  } catch (err) {
    console.error('MongoDB connection failed:', err);
    throw new HttpError(503, 'DATABASE_UNAVAILABLE', 'The database is not reachable.');
  }
}

export async function connectToMongoDB() {
  await client.connect();
  await db.command({ ping: 1 });
  console.log(`Connected to MongoDB database "${env.DB_NAME}"`);
}
