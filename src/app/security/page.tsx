import React from 'react';
import Link from 'next/link';
import { StorefrontShell } from '@/components/layout/storefront-shell';
import { ShieldCheck } from 'lucide-react';

export const metadata = {
  title: 'Security & WebAuthn | ElectroStore AI',
};

export default function SecurityPage() {
  return (
    <StorefrontShell>
      <div className="container mx-auto max-w-3xl py-10 space-y-6">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-7 w-7 text-primary" />
          <h1 className="text-3xl font-extrabold tracking-tight">Security &amp; Passkey Standards</h1>
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-6 space-y-4 text-sm text-muted-foreground leading-relaxed">
          <h2 className="text-base font-bold text-foreground">1. Passwordless WebAuthn Passkeys &amp; 2FA</h2>
          <p>ElectroStore AI supports FIDO2/WebAuthn passkeys and TOTP Two-Factor Authentication via Better Auth, protecting accounts against credential stuffing and phishing.</p>
          <h2 className="text-base font-bold text-foreground">2. Brute-Force &amp; API Protection</h2>
          <p>Authentication endpoints enforce automatic 15-minute account lockouts after 5 consecutive failed login attempts, and AI chat endpoints are rate-limited.</p>
          <h2 className="text-base font-bold text-foreground">3. Manage Security</h2>
          <p>
            Configure Passkeys, 2FA, or Google Sign-In from your{' '}
            <Link href="/account" className="text-primary font-semibold underline">Account Dashboard</Link>.
          </p>
        </div>
      </div>
    </StorefrontShell>
  );
}
