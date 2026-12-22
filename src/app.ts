import cors from 'cors';
import { toNodeHandler } from 'better-auth/node';
import express, { type Express } from 'express';
import { env } from './config/env.ts';
import { auth } from './lib/auth.ts';
import { errorHandler, notFound } from './lib/http-error.ts';
import router from './routes/index.ts';

const app: Express = express();

app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
// Better Auth reads the raw body, so it goes before the JSON parser.
app.all('/api/auth/{*any}', toNodeHandler(auth));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/', (_req, res) => {
  res.json({ name: 'CareSync API' });
});

app.use('/api', router);

app.use(notFound);
app.use(errorHandler);

export default app;
