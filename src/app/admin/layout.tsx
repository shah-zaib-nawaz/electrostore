import React from 'react';
import { redirect } from 'next/navigation';
import { getSession } from '@/server/auth-guard';
import { AdminShell } from '@/components/admin/admin-shell';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  // Protect admin layout: Redirect if not authenticated or not admin
  if (process.env.NODE_ENV === 'production' && (!session || (session.user.role !== 'admin' && session.user.role !== 'superadmin'))) {
    redirect('/sign-in?callbackUrl=/admin');
  }

  return (
    <AdminShell userName={session?.user?.name} userRole={session?.user?.role}>
      {children}
    </AdminShell>
  );
}
