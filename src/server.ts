import app from './app.ts';
import { connectToMongoDB } from './config/db.ts';
import { env } from './config/env.ts';

await connectToMongoDB();

app.listen(env.PORT, () => {
  console.log(`API listening on http://localhost:${env.PORT}`);
});
