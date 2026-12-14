import React from 'react';
import { StorefrontShell } from '@/components/layout/storefront-shell';
import { FileText } from 'lucide-react';

export const metadata = {
  title: 'Terms of Service | ElectroStore AI',
};

export default function TermsPage() {
  return (
    <StorefrontShell>
      <div className="container mx-auto max-w-3xl py-10 space-y-6">
        <div className="flex items-center gap-3">
          <FileText className="h-7 w-7 text-primary" />
          <h1 className="text-3xl font-extrabold tracking-tight">Terms of Service</h1>
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-6 space-y-4 text-sm text-muted-foreground leading-relaxed">
          <h2 className="text-base font-bold text-foreground">1. Orders &amp; Availability</h2>
          <p>All product prices and inventory counts are validated against our live database at checkout. Free express shipping applies automatically on orders over $150.</p>
          <h2 className="text-base font-bold text-foreground">2. Cancellations &amp; Returns</h2>
          <p>Orders in pending or processing status may be cancelled directly from your Order History. Eligible hardware returns are accepted within 30 days of delivery.</p>
          <h2 className="text-base font-bold text-foreground">3. AI Assistant Disclaimer</h2>
          <p>ElectroBot AI recommendations are generated from live catalog specifications and availability. Always verify physical chassis clearance and PSU wattage before installation.</p>
        </div>
      </div>
    </StorefrontShell>
  );
}
