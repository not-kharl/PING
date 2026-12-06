import { Ionicons } from '@expo/vector-icons';
import { Tabs, router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BRAND } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { useTheme } from '../../theme';

export const unstable_settings = {
  anchor: 'index',
};

// [icon when active, icon when not active, label]
const TAB = {
  playground: ['construct', 'construct-outline', 'Lab'],
  index: ['book', 'book-outline', 'Modules'],
  quizzes: ['help-circle', 'help-circle-outline', 'Quiz'],
  packets: ['cube', 'cube-outline', 'Packets'],
  profile: ['person', 'person-outline', 'Profile'],
  admin: ['shield-checkmark', 'shield-checkmark-outline', 'Admin'],
};

const STUDENT_ONLY = ['playground', 'index', 'quizzes', 'packets'];

// Our own tab bar: icons are drawn directly, so they can never come out empty
function TabBar({ state, descriptors, navigation }) {
  const insets = useSafeAreaInsets();
  const { dark } = useTheme();
  const { user } = useAuth();
  const isAdmin = user?.role?.trim().toLowerCase() === 'admin';
  const idle = dark ? '#8a96a3' : '#7b8794';

  return (
    <View
      className="flex-row border-t border-line bg-card dark:border-line-dk dark:bg-card-dk"
      style={{ paddingBottom: Math.max(insets.bottom, 8), paddingTop: 8 }}
    >
      {state.routes.map((route, i) => {
        if (isAdmin && STUDENT_ONLY.includes(route.name)) return null;
        if (!isAdmin && route.name === 'admin') return null;
        const focused = state.index === i;
        const [on, off, label] = TAB[route.name] ?? ['ellipse', 'ellipse-outline', route.name];
        return (
          <Pressable
            key={route.key}
            accessibilityRole="button"
            accessibilityState={focused ? { selected: true } : {}}
            onPress={() => {
              const nav = navigation ?? descriptors[route.key]?.navigation;
              const e = nav?.emit?.({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (focused || e?.defaultPrevented) return;
              if (nav?.navigate) nav.navigate(route.name, route.params);
              else router.navigate(route.name === 'index' ? '/' : `/${route.name}`);
            }}
            className="flex-1 items-center active:opacity-70"
          >
            <View
              className="items-center justify-center rounded-2xl"
              style={{ width: 54, height: 30, backgroundColor: focused ? `${BRAND}26` : 'transparent' }}
            >
              <Ionicons name={focused ? on : off} size={22} color={focused ? BRAND : idle} />
            </View>
            <Text className="mt-0.5 text-[10px] font-semibold" style={{ color: focused ? BRAND : idle }}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const { user } = useAuth();
  const isAdmin = user?.role?.trim().toLowerCase() === 'admin';

  return (
    <Tabs
      key={isAdmin ? 'admin' : 'student'}
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      {/* learning tabs are for students only */}
      <Tabs.Screen name="playground" options={{ title: 'Lab', href: isAdmin ? null : undefined }} />
      <Tabs.Screen name="index" options={{ title: 'Modules', href: isAdmin ? null : undefined }} />
      <Tabs.Screen name="quizzes" options={{ title: 'Quiz', href: isAdmin ? null : undefined }} />
      <Tabs.Screen name="packets" options={{ title: 'Packets', href: isAdmin ? null : undefined }} />
      {/* admin tab is for admins only */}
      <Tabs.Screen name="admin" options={{ title: 'Admin', href: isAdmin ? undefined : null }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}