import { ShareIntentProvider } from 'expo-share-intent';
import React, { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { GluestackUIProvider } from '../components/ui/gluestack-ui-provider';
import { hydrateVaultIntoStores } from '../services/vaultService';

interface AppProvidersProps {
  children: React.ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  useEffect(() => {
    void hydrateVaultIntoStores();
  }, []);

  return (
    <SafeAreaProvider>
      <ShareIntentProvider options={{ resetOnBackground: false }}>
        <GluestackUIProvider mode="light">{children}</GluestackUIProvider>
      </ShareIntentProvider>
    </SafeAreaProvider>
  );
}
