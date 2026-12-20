import '../../global.css';

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';

import { ShareIntentListener } from '../components/ShareIntentListener';
import { AppProviders } from '../providers/AppProviders';
import { colors } from '../theme/tokens';

export default function RootLayout() {
  return (
    <AppProviders>
      <ShareIntentListener />
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'fade',
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Consent' }} />
        <Stack.Screen name="home" options={{ title: 'Home' }} />
        <Stack.Screen name="add-evidence" options={{ title: 'Add evidence' }} />
        <Stack.Screen name="timeline" options={{ title: 'Timeline' }} />
        <Stack.Screen name="case" options={{ title: 'Complaint statement' }} />
        <Stack.Screen name="export" options={{ title: 'Export bundle' }} />
        <Stack.Screen name="privacy" options={{ title: 'Privacy and safety' }} />
      </Stack>
    </AppProviders>
  );
}
