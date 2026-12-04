import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../lib/auth';
import { colors, useTheme } from '../../theme';

export const unstable_settings = {
  anchor: 'index',
};

// Icon with a soft pill behind it when its tab is active
const TabIcon = ({ name, focused }) => (
  <View
    style={{
      paddingHorizontal: 16,
      paddingVertical: 4,
      borderRadius: 16,
      backgroundColor: focused ? 'rgba(244,81,30,0.16)' : 'transparent',
    }}
  >
    <Ionicons name={focused ? name : `${name}-outline`} size={22} color={focused ? colors.orange : colors.muted} />
  </View>
);

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { ui } = useTheme();
  const isAdmin = user?.role === 'admin';

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: ui.header },
        headerTintColor: colors.white,
        headerTitleStyle: { fontWeight: '700' },
        tabBarStyle: {
          backgroundColor: ui.bar,
          borderTopWidth: 0,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          height: 64 + insets.bottom,
          paddingTop: 8,
          paddingBottom: Math.max(insets.bottom, 8),
          elevation: 12,
        },
        tabBarActiveTintColor: colors.orange,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
        sceneStyle: { backgroundColor: ui.bg },
      }}
    >
      <Tabs.Screen
        name="playground"
        options={{
          headerShown: false,
          title: 'Playground',
          tabBarIcon: ({ focused }) => <TabIcon name="construct" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="index"
        options={{
          headerShown: false,
          title: 'Modules',
          tabBarIcon: ({ focused }) => <TabIcon name="book" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="quizzes"
        options={{
          headerShown: false,
          title: 'Quiz',
          tabBarIcon: ({ focused }) => <TabIcon name="help-circle" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="packets"
        options={{
          headerShown: false,
          title: 'Packets',
          tabBarIcon: ({ focused }) => <TabIcon name="paper-plane" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ focused }) => <TabIcon name="person" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="admin"
        options={{
          title: 'Admin',
          href: isAdmin ? undefined : null,
          tabBarIcon: ({ focused }) => <TabIcon name="shield-checkmark" focused={focused} />,
        }}
      />
    </Tabs>
  );
}