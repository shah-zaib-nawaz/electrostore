'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { signOut } from '@/lib/auth-client';
import { Loader2, LogOut } from 'lucide-react';
import { toast } from 'sonner';

export function SignOutButton({ variant = 'outline' }: { variant?: 'outline' | 'destructive' | 'ghost' }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleSignOut = async () => {
    setLoading(true);
    try {
      await signOut();
      toast.success('Signed out successfully.');
      router.push('/sign-in');
      router.refresh();
    } catch {
      toast.error('Failed to sign out.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button variant={variant} size="sm" onClick={handleSignOut} disabled={loading} className="gap-2">
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
      <span>Sign Out</span>
    </Button>
  );
}
