import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { jwt } from 'better-auth/plugins';
import { ObjectId } from 'mongodb';
import { client, db } from '../config/db.ts';
import { env } from '../config/env.ts';

export const ROLES = ['admin', 'operator', 'user'] as const;
export type Role = (typeof ROLES)[number];

/** Roles a visitor may pick on sign-up. Admin is only ever set in the database. */
const SIGNUP_ROLES: readonly Role[] = ['user', 'operator'];

const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z]).{6,}$/;

const googleEnabled = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

export const auth = betterAuth({
  appName: 'CareSync',
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  basePath: '/api/auth',
  trustedOrigins: [env.CLIENT_URL],
  database: mongodbAdapter(db, { client }),
  emailAndPassword: { enabled: true, minPasswordLength: 6, autoSignIn: true },
  socialProviders: googleEnabled
    ? {
        google: {
          clientId: env.GOOGLE_CLIENT_ID,
          clientSecret: env.GOOGLE_CLIENT_SECRET,
          prompt: 'select_account',
        },
      }
    : {},
  user: {
    additionalFields: {
      role: { type: 'string', required: false, defaultValue: 'user', input: true },
      // Set by admins only (input: false keeps it out of sign-up and update-user).
      suspended: { type: 'boolean', required: false, defaultValue: false, input: false },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const role = (user as { role?: string }).role ?? 'user';
          if (!SIGNUP_ROLES.includes(role as Role)) {
            throw new APIError('BAD_REQUEST', { message: 'Choose patient or doctor as your role.' });
          }
          return { data: { ...user, role } };
        },
      },
    },
    session: {
      create: {
        // Covers email and Google sign-in alike.
        before: async (session) => {
          const user = ObjectId.isValid(session.userId)
            ? await db.collection('user').findOne({ _id: new ObjectId(session.userId) }, { projection: { suspended: 1 } })
            : null;
          if (user?.suspended) {
            throw new APIError('FORBIDDEN', { message: 'This account is suspended. Please contact CareSync support.' });
          }
        },
      },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      // Roles change only through the admin API, never through Better Auth's own endpoints.
      if (ctx.path === '/update-user' && ctx.body && 'role' in ctx.body) {
        throw new APIError('FORBIDDEN', { message: 'You cannot change your own role.' });
      }
      if (ctx.path !== '/sign-up/email') return;
      const password = String(ctx.body?.password ?? '');
      if (!PASSWORD_RULE.test(password)) {
        throw new APIError('BAD_REQUEST', {
          message: 'Password needs at least 6 characters, one uppercase and one lowercase letter.',
        });
      }
    }),
  },
  plugins: [
    jwt({
      jwt: {
        issuer: env.BETTER_AUTH_URL,
        audience: env.BETTER_AUTH_URL,
        expirationTime: '1h',
        definePayload: ({ user }) => ({
          id: user.id,
          email: user.email,
          name: user.name,
          role: (user as { role?: string }).role ?? 'user',
        }),
      },
    }),
  ],
});
