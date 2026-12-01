'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { trackPageView } from '@/lib/analytics';

export default function AnalyticsTracker() {
  const pathname = usePathname();
  const trackedPathRef = useRef<string | null>(null);

  useEffect(() => {
    // Only track if the path has changed and it's not the same as the last tracked path
    if (pathname && pathname !== trackedPathRef.current) {
      trackedPathRef.current = pathname;
      
      // Track page view with a small delay to ensure the page is fully loaded
      const timer = setTimeout(() => {
        trackPageView(pathname);
      }, 100);
      
      return () => clearTimeout(timer);
    }
  }, [pathname]);

  // This component doesn't render anything
  return null;
}
