import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { StyleSheet } from 'react-native';

import { useRepositories } from '@/data/RepositoriesContext';
import { useOnboardingStatus } from '@/ui/onboarding/useOnboardingStatus';
import { useThemeColors } from '@/ui/useThemeColors';

type IconName = ComponentProps<typeof Ionicons>['name'];

const TABS: { name: string; title: string; icon: IconName; iconFilled: IconName }[] = [
  { name: 'index', title: '오늘', icon: 'home-outline', iconFilled: 'home' },
  { name: 'history', title: '기록', icon: 'list-outline', iconFilled: 'list' },
  { name: 'character', title: '캐릭터', icon: 'egg-outline', iconFilled: 'egg' },
  { name: 'plan', title: '계획', icon: 'trending-down-outline', iconFilled: 'trending-down' },
  { name: 'settings', title: '설정', icon: 'settings-outline', iconFilled: 'settings' },
];

export default function TabsLayout() {
  const colors = useThemeColors();
  const { settings } = useRepositories();
  const onboarding = useOnboardingStatus(settings);
  if (onboarding === 'loading') return null;
  if (onboarding === 'needed') return <Redirect href="/onboarding" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bg },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.bg,
          borderTopColor: colors.line,
          borderTopWidth: StyleSheet.hairlineWidth,
        },
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? tab.iconFilled : tab.icon}
                color={color as string}
                size={size}
              />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
