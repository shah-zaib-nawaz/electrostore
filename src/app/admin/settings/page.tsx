import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { env } from '@/lib/env';
import { Settings, CheckCircle2, AlertCircle } from 'lucide-react';

function StatusRow({ label, configured }: { label: string; configured: boolean }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-border/50 last:border-b-0 text-sm">
      <span className="font-medium text-foreground">{label}</span>
      {configured ? (
        <Badge variant="default" className="gap-1 text-xs">
          <CheckCircle2 className="h-3.5 w-3.5" /> Configured
        </Badge>
      ) : (
        <Badge variant="secondary" className="gap-1 text-xs">
          <AlertCircle className="h-3.5 w-3.5" /> Fallback / Mock
        </Badge>
      )}
    </div>
  );
}

export default function AdminSettingsPage() {
  const hasRealKey = (val?: string) =>
    Boolean(val && val.length > 10 && !val.includes('mock') && !val.includes('your_'));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Settings className="h-6 w-6 text-primary" />
          Platform Settings &amp; Integrations
        </h1>
        <p className="text-sm text-muted-foreground">
          Live runtime status of database, payments, media, email, and AI backup providers
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Core Infrastructure</CardTitle>
            <CardDescription>Database, auth, payments, and transactional email</CardDescription>
          </CardHeader>
          <CardContent>
            <StatusRow label="MongoDB Atlas Primary" configured={hasRealKey(env.MONGODB_URI)} />
            <StatusRow label="MongoDB Direct/SRV Backup" configured={hasRealKey(env.MONGODB_URI_BACKUP)} />
            <StatusRow label="Better Auth Secret" configured={hasRealKey(env.BETTER_AUTH_SECRET)} />
            <StatusRow label="Stripe Checkout & Webhooks" configured={hasRealKey(env.STRIPE_SECRET_KEY) && hasRealKey(env.STRIPE_WEBHOOK_SECRET)} />
            <StatusRow label="Cloudinary Media CDN" configured={hasRealKey(env.CLOUDINARY_API_SECRET)} />
            <StatusRow label="Resend Transactional Email" configured={hasRealKey(env.RESEND_API_KEY)} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">ElectroBot AI Provider Chain</CardTitle>
            <CardDescription>Cascading failover order with MongoDB catalog RAG</CardDescription>
          </CardHeader>
          <CardContent>
            <StatusRow label="1. OpenAI (Primary)" configured={hasRealKey(env.OPENAI_API_KEY)} />
            <StatusRow label="2. Vercel AI Gateway" configured={hasRealKey(env.AI_GATEWAY_API_KEY)} />
            <StatusRow label="3. Groq Free Tier" configured={hasRealKey(env.GROQ_API_KEY)} />
            <StatusRow label="4. Google Gemini Free Tier" configured={hasRealKey(env.GEMINI_API_KEY)} />
            <StatusRow label="5. OpenRouter Free Tier" configured={hasRealKey(env.OPENROUTER_API_KEY)} />
            <StatusRow label="6. MongoDB Catalog Fallback" configured={true} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
