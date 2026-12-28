'use client';

import React, { useEffect } from 'react';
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

  return <PortalShell>{children}</PortalShell>;
}
