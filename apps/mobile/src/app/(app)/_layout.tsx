import { DarkTheme, DefaultTheme, ThemeProvider, Tabs } from 'expo-router';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { StatusBar } from 'expo-status-bar';
import { useWindowDimensions } from 'react-native';
import {
  House,
  Layers,
  Activity,
  UserCircle,
} from 'lucide-react-native';

import { layout, useAppTheme } from '@/theme';

export default function RootLayout() {
  const reduced = useReducedMotion();
  const { colors, isDark } = useAppTheme();
  const { width } = useWindowDimensions();

  const isTablet = width >= layout.tabletBreakpoint;
  const baseTheme = isDark ? DarkTheme : DefaultTheme;

  const navigationTheme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      notification: colors.primary,
    },
  };

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <Tabs
        screenOptions={{
          headerShown: false,
          animation: reduced ? "none" : "fade",
          tabBarPosition: isTablet ? 'left' : 'bottom',
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textSecondary,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
          tabBarLabelStyle: {
            fontSize: 12,
            fontWeight: '600',
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            tabBarIcon: ({ color, size }) => (
              <House color={color} size={size} />
            ),
          }}
        />

        <Tabs.Screen
          name="workspaces"
          options={{
            title: 'Workspaces',
            tabBarIcon: ({ color, size }) => (
              <Layers color={color} size={size} />
            ),
          }}
        />

        <Tabs.Screen
          name="activity"
          options={{
            title: 'Activity',
            tabBarIcon: ({ color, size }) => (
              <Activity color={color} size={size} />
            ),
          }}
        />

        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            tabBarIcon: ({ color, size }) => (
              <UserCircle color={color} size={size} />
            ),
          }}
        />
      </Tabs>
    </ThemeProvider>
  );
}
