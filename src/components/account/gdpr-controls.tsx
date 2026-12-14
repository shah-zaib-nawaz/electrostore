'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { exportMyDataAction, deleteMyAccountAction } from '@/actions/gdpr-actions';
import { signOut } from '@/lib/auth-client';
import { Download, Loader2, ShieldAlert, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

export function GdprControls() {
  const router = useRouter();
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      const data = await exportMyDataAction();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `electrostore-my-data-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Your personal data export has been downloaded.');
    } catch {
      toast.error('Failed to export data.');
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async () => {
    if (
      !confirm(
        'Permanently delete your account and erase all personal data (reviews, chat history, cart)? Order records will be anonymized. This cannot be undone.'
      )
    ) {
      return;
    }

    setDeleting(true);
    try {
      const res = await deleteMyAccountAction();
      if (res.success) {
        await signOut();
        toast.success('Account deleted and personal data erased.');
        router.push('/');
        router.refresh();
      }
    } catch {
      toast.error('Failed to delete account.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-border/60 bg-card p-6 space-y-4">
      <div className="flex items-start gap-3">
        <ShieldAlert className="h-5 w-5 text-primary shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-foreground">Privacy &amp; GDPR Data Controls</h3>
          <p className="text-xs text-muted-foreground">
            Download a copy of your profile, orders, reviews, and ElectroBot chat history, or permanently erase your account.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button variant="outline" size="sm" onClick={handleExport} disabled={exporting} className="gap-1.5 text-xs">
          {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
          <span>Export My Data (JSON)</span>
        </Button>

        <Button variant="destructive" size="sm" onClick={handleDelete} disabled={deleting} className="gap-1.5 text-xs">
          {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
          <span>Delete My Account</span>
        </Button>
      </div>
    </div>
  );
}
