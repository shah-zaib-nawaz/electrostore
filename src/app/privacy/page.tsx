import React from 'react';
import Link from 'next/link';
import { StorefrontShell } from '@/components/layout/storefront-shell';
import { ShieldAlert } from 'lucide-react';

export const metadata = {
  title: 'Privacy Policy | ElectroStore AI',
};

export default function PrivacyPage() {
  return (
    <StorefrontShell>
      <div className="container mx-auto max-w-3xl py-10 space-y-6">
        <div className="flex items-center gap-3">
          <ShieldAlert className="h-7 w-7 text-primary" />
          <h1 className="text-3xl font-extrabold tracking-tight">Privacy Policy</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          ElectroStore AI respects your privacy and complies with GDPR principles. We collect only the information required to process orders, personalize hardware recommendations, and secure your account.
        </p>
        <div className="rounded-2xl border border-border/60 bg-card p-6 space-y-4 text-sm text-muted-foreground leading-relaxed">
          <h2 className="text-base font-bold text-foreground">1. Data We Collect</h2>
          <p>Account profile details (name, email), shipping addresses, order history, product reviews, and ElectroBot chat sessions.</p>
          <h2 className="text-base font-bold text-foreground">2. Payment Security</h2>
          <p>We never store raw credit card numbers. All payments are processed directly by Stripe under PCI-DSS Level 1 compliance.</p>
          <h2 className="text-base font-bold text-foreground">3. Your GDPR Rights</h2>
          <p>
            You can export a complete JSON copy of your personal data or permanently delete your account at any time from your{' '}
            <Link href="/account" className="text-primary font-semibold underline">Account Privacy Controls</Link>.
          </p>
        </div>
      </div>
    </StorefrontShell>
  );
}
