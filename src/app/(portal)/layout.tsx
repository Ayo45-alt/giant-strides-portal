'use client';

import React, { Suspense, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { PortalShell } from '@/components/PortalShell';
import { useAuth } from '@/components/AuthProvider';

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, configured } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && configured && !user) {
      router.replace('/login');
    }
  }, [loading, configured, user, router]);

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-700 border-t-yellow-400" />
        </div>
      }
    >
      <PortalShell>{children}</PortalShell>
    </Suspense>
  );
}
