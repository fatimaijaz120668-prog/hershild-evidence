import { ShareIntentProvider } from 'expo-share-intent';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { GluestackUIProvider } from '../components/ui/gluestack-ui-provider';

interface AppProvidersProps {
  children: React.ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <SafeAreaProvider>
      <ShareIntentProvider options={{ resetOnBackground: false }}>
        <GluestackUIProvider mode="light">{children}</GluestackUIProvider>
      </ShareIntentProvider>
    </SafeAreaProvider>
  );
}
