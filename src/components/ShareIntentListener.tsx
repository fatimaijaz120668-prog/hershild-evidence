import { useRouter, usePathname } from 'expo-router';
import { useShareIntentContext } from 'expo-share-intent';
import { useEffect } from 'react';

import { useConsentStore } from '../store/consentStore';

/**
 * Routes an incoming Android share to the Add evidence screen once consent is
 * recorded. Before consent, the share intent stays pending in memory so the
 * onboarding gate is never bypassed.
 */
export function ShareIntentListener() {
  const router = useRouter();
  const pathname = usePathname();
  const consent = useConsentStore((state) => state.consent);
  const { hasShareIntent } = useShareIntentContext();

  useEffect(() => {
    if (!hasShareIntent || !consent || pathname === '/add-evidence') {
      return;
    }
    router.push('/add-evidence');
  }, [hasShareIntent, consent, pathname, router]);

  return null;
}
