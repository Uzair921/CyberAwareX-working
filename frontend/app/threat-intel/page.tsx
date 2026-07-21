'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function ThreatIntelPage() {
  const router = useRouter();
  
  useEffect(() => {
    router.replace('/threat-intel/tabs');
  }, [router]);

  return null;
}
