import '@/ui/global.css';

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { DataProvider } from '@/data/DataProvider';

export default function RootLayout() {
  return (
    <DataProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
        <Stack.Screen name="record/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="record/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="settings/habit" options={{ presentation: 'modal' }} />
        <Stack.Screen name="settings/day" options={{ presentation: 'modal' }} />
      </Stack>
      <StatusBar style="auto" />
    </DataProvider>
  );
}
