import { MongoClient } from 'mongodb';
import { env } from './env.ts';

export const client = new MongoClient(env.MONGODB_URI, {
  serverSelectionTimeoutMS: 8000,
});

export const db = client.db(env.DB_NAME);

export async function connectToMongoDB() {
  await client.connect();
  await db.command({ ping: 1 });
  console.log(`Connected to MongoDB database "${env.DB_NAME}"`);
}
