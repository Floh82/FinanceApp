import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';

import type { IconName } from '@/components/ui';
import { usePalette } from '@/constants/theme';

function icon(name: IconName, active: IconName) {
  return function TabIcon({ color, focused, size }: { color: ColorValue; focused: boolean; size: number }) {
    return <Ionicons name={focused ? active : name} color={color as string} size={size} />;
  };
}

export default function TabLayout() {
  const { c } = usePalette();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.textMuted,
        tabBarStyle: { backgroundColor: c.tabBar, borderTopColor: c.border },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Watchlist', tabBarIcon: icon('star-outline', 'star') }} />
      <Tabs.Screen name="screener" options={{ title: 'Screener', tabBarIcon: icon('funnel-outline', 'funnel') }} />
      <Tabs.Screen name="search" options={{ title: 'Suche', tabBarIcon: icon('search-outline', 'search') }} />
      <Tabs.Screen name="settings" options={{ title: 'Mehr', tabBarIcon: icon('settings-outline', 'settings') }} />
    </Tabs>
  );
}
