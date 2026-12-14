import { describe, expect, it } from 'vitest';
import { validateOrderTransition } from '@/lib/order-state';
import { checkLoginLockout, checkRateLimit, clearFailedLogins, recordFailedLogin } from '@/lib/rate-limit';

describe('Order Lifecycle State Machine (SDD Appendix A)', () => {
  it('allows valid forward transitions', () => {
    expect(validateOrderTransition('pending', 'processing').valid).toBe(true);
    expect(validateOrderTransition('processing', 'shipped').valid).toBe(true);
    expect(validateOrderTransition('shipped', 'delivered').valid).toBe(true);
    expect(validateOrderTransition('pending', 'cancelled').valid).toBe(true);
  });

  it('rejects illegal backward or terminal transitions', () => {
    expect(validateOrderTransition('delivered', 'pending').valid).toBe(false);
    expect(validateOrderTransition('cancelled', 'processing').valid).toBe(false);
    expect(validateOrderTransition('pending', 'delivered').valid).toBe(false);
  });
});

describe('Sliding-Window Rate Limiter (SRS 3.2.7)', () => {
  it('allows up to limit requests and blocks overflow within window', () => {
    const base = 1_700_000_000_000;
    for (let i = 0; i < 20; i++) {
      expect(checkRateLimit('test-user-1', 20, 60_000, base + i * 100).allowed).toBe(true);
    }
    const blocked = checkRateLimit('test-user-1', 20, 60_000, base + 2500);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Allowed again after window expires
    expect(checkRateLimit('test-user-1', 20, 60_000, base + 61_000).allowed).toBe(true);
  });
});

describe('Failed Login Lockout (SRS 3.5.4)', () => {
  it('locks after 5 consecutive failures for 15 minutes and clears on success', () => {
    const email = 'lockout-test@example.com';
    const base = 1_700_000_000_000;
    clearFailedLogins(email);

    for (let i = 0; i < 4; i++) {
      const res = recordFailedLogin(email, 5, 15 * 60_000, base + i * 1000);
      expect(res.locked).toBe(false);
    }

    const fifth = recordFailedLogin(email, 5, 15 * 60_000, base + 5000);
    expect(fifth.locked).toBe(true);
    expect(checkLoginLockout(email, base + 60_000).locked).toBe(true);
    expect(checkLoginLockout(email, base + 16 * 60_000).locked).toBe(false);

    clearFailedLogins(email);
    expect(checkLoginLockout(email, base + 60_000).locked).toBe(false);
  });
});
