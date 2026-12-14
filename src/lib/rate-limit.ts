const buckets = new Map<string, number[]>();
const loginFailures = new Map<string, { count: number; lockedUntil: number }>();

/**
 * In-memory sliding-window rate limiter (e.g., 20 requests/min for ElectroBot per SRS 3.2.7).
 */
export function checkRateLimit(
  key: string,
  limit = 20,
  windowMs = 60_000,
  now = Date.now()
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const timestamps = buckets.get(key) || [];
  const cutoff = now - windowMs;
  const recent = timestamps.filter((t) => t > cutoff);

  if (recent.length >= limit) {
    const oldest = recent[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, recent);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  recent.push(now);
  buckets.set(key, recent);
  return {
    allowed: true,
    remaining: Math.max(0, limit - recent.length),
    retryAfterSeconds: 0,
  };
}

/**
 * Failed login lockout tracker (SRS 3.5.4: 5 consecutive failures -> 15-minute lock).
 */
export function checkLoginLockout(
  identifier: string,
  now = Date.now()
): { locked: boolean; retryAfterMinutes: number } {
  const key = identifier.trim().toLowerCase();
  const record = loginFailures.get(key);
  if (!record || record.lockedUntil <= now) {
    return { locked: false, retryAfterMinutes: 0 };
  }
  return {
    locked: true,
    retryAfterMinutes: Math.max(1, Math.ceil((record.lockedUntil - now) / 60_000)),
  };
}

export function recordFailedLogin(
  identifier: string,
  maxAttempts = 5,
  lockDurationMs = 15 * 60_000,
  now = Date.now()
): { locked: boolean; attemptsRemaining: number } {
  const key = identifier.trim().toLowerCase();
  const prev = loginFailures.get(key);
  const currentCount = prev && prev.lockedUntil <= now ? prev.count + 1 : prev ? prev.count + 1 : 1;

  if (currentCount >= maxAttempts) {
    loginFailures.set(key, { count: currentCount, lockedUntil: now + lockDurationMs });
    return { locked: true, attemptsRemaining: 0 };
  }

  loginFailures.set(key, { count: currentCount, lockedUntil: 0 });
  return { locked: false, attemptsRemaining: maxAttempts - currentCount };
}

export function clearFailedLogins(identifier: string): void {
  loginFailures.delete(identifier.trim().toLowerCase());
}
