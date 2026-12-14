import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { admin, twoFactor } from 'better-auth/plugins';
import { passkey } from '@better-auth/passkey';
import { stripe } from '@better-auth/stripe';
import Stripe from 'stripe';
import { env } from '@/lib/env';
import { MongoClient } from 'mongodb';
import { sendPasswordResetEmail, sendVerificationEmail, sendWelcomeEmail } from '@/lib/email';

// Initialize dedicated MongoDB client for Better Auth
const mongoClient = new MongoClient(env.MONGODB_URI);
const db = mongoClient.db();

const stripeClient = new Stripe(env.STRIPE_SECRET_KEY, {
  apiVersion: '2025-02-24.acacia' as any,
});

const appHostname = (() => {
  try {
    return new URL(env.NEXT_PUBLIC_APP_URL).hostname;
  } catch {
    return 'ai-electrostore.vercel.app';
  }
})();

export const auth = betterAuth({
  database: mongodbAdapter(db),
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.NEXT_PUBLIC_APP_URL,
  trustedOrigins: [
    env.NEXT_PUBLIC_APP_URL,
    'https://ai-electrostore.vercel.app',
    'http://localhost:3000',
  ],
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    requireEmailVerification: false,
    async sendResetPassword({ user, url }) {
      await sendPasswordResetEmail({
        to: user.email,
        name: user.name || 'Shopper',
        url,
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    async sendVerificationEmail({ user, url }) {
      await sendVerificationEmail({
        to: user.email,
        name: user.name || 'Shopper',
        url,
      });
    },
  },
  ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
    ? {
        socialProviders: {
          google: {
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET,
          },
        },
      }
    : {}),
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ['google'],
      requireLocalEmailVerified: false,
    },
  },
  user: {
    additionalFields: {
      role: {
        type: 'string',
        defaultValue: 'customer',
        required: true,
      },
      phone: {
        type: 'string',
        required: false,
      },
      stripeCustomerId: {
        type: 'string',
        required: false,
      },
    },
  },
  plugins: [
    admin({
      defaultRole: 'customer',
      adminRoles: ['admin', 'superadmin'],
      roles: {
        customer: {},
        admin: {},
        superadmin: {},
      } as any,
    }),
    twoFactor({
      issuer: 'ElectroStore AI',
    }),
    passkey({
      rpName: 'ElectroStore AI',
      rpID: appHostname,
      origin: env.NEXT_PUBLIC_APP_URL,
    }),
    stripe({
      stripeClient,
      stripeWebhookSecret: env.STRIPE_WEBHOOK_SECRET,
      createCustomerOnSignUp: !env.STRIPE_SECRET_KEY.includes('mock'),
    }),
  ],
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          try {
            if (user?.email) {
              await sendWelcomeEmail({ to: user.email, name: user.name || 'Shopper' });
            }
          } catch (e) {
            console.error('[BetterAuth] Welcome email error:', e);
          }
        },
      },
    },
    session: {
      create: {
        after: async (session) => {
          // Hook to merge guest cart into user cart when session starts
          try {
            console.log(`[BetterAuth] Session created for user ${session.userId}. Cart merge hook triggered.`);
          } catch (e) {
            console.error('[BetterAuth] Cart merge error:', e);
          }
        },
      },
    },
  },
});
