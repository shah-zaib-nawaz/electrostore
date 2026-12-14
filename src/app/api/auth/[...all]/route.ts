import { auth } from '@/lib/auth';
import { toNextJsHandler } from 'better-auth/next-js';
import { checkLoginLockout, clearFailedLogins, recordFailedLogin } from '@/lib/rate-limit';

const handler = toNextJsHandler(auth);

export const GET = handler.GET;

export async function POST(req: Request) {
  const url = new URL(req.url);

  if (url.pathname.endsWith('/sign-in/email')) {
    let email = '';
    try {
      const cloned = req.clone();
      const body = (await cloned.json()) as { email?: string };
      email = body?.email?.trim().toLowerCase() || '';
    } catch {
      // Ignore malformed JSON; Better Auth will handle validation
    }

    if (email) {
      const lockStatus = checkLoginLockout(email);
      if (lockStatus.locked) {
        return new Response(
          JSON.stringify({
            message: `Too many failed login attempts. Account temporarily locked for ${lockStatus.retryAfterMinutes} minute(s).`,
          }),
          { status: 429, headers: { 'Content-Type': 'application/json' } }
        );
      }
    }

    const res = await handler.POST(req);
    if (email) {
      if (res.ok) {
        clearFailedLogins(email);
      } else if (res.status === 401 || res.status === 400 || res.status === 403) {
        recordFailedLogin(email);
      }
    }
    return res;
  }

  return handler.POST(req);
}
