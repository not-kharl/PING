import '../../global.css';
import { Ionicons } from '@expo/vector-icons';
import { useFonts } from 'expo-font';
import { Stack, router, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { AuthProvider, useAuth } from '../lib/auth';
import { ProgressProvider } from '../lib/progress';
import { StatsProvider } from '../lib/stats';
import { ThemeProvider, colors, useTheme } from '../theme';

export const unstable_settings = {
  anchor: 'welcome',
};

const PUBLIC_PATHS = ['/welcome', '/login'];

function RootNav() {
  const { user, loading } = useAuth();
  const { ui } = useTheme();
  const pathname = usePathname();

  // Signed out: always send visitors to the welcome page.
  // Signed in: leave welcome/login and go to the main content.
  // Admins only get the Admin and Profile screens. Learning screens are for students.
  const isAdmin = user?.role === 'admin';
  const adminAllowed = (path) => path.startsWith('/admin') || path === '/profile';

  useEffect(() => {
    if (loading) return;
    const onPublic = PUBLIC_PATHS.includes(pathname);
    if (!user && !onPublic) router.replace('/welcome');
    if (user && onPublic) router.replace(isAdmin ? '/admin' : '/');
    if (isAdmin && !onPublic && !adminAllowed(pathname)) router.replace('/admin');
  }, [loading, user, pathname, isAdmin]);

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: ui.header,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ActivityIndicator color={colors.orange} size="large" />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: ui.header },
        headerTintColor: colors.white,
        headerTitleStyle: { fontWeight: '300' },
        contentStyle: { backgroundColor: ui.bg },
      }}
    >
      <Stack.Protected guard={!!user}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="lesson/[id]"
          options={{ headerShown: false, animation: 'slide_from_right' }}
        />
        <Stack.Screen
          name="packet/[id]"
          options={{ headerShown: false, animation: 'slide_from_right' }}
        />
        <Stack.Screen
          name="admin-user/[id]"
          options={{ headerShown: false, animation: 'slide_from_right' }}
        />
        <Stack.Screen
          name="daily"
          options={{ headerShown: false, animation: 'slide_from_right' }}
        />
        <Stack.Screen
          name="packetflow"
          options={{ headerShown: false, animation: 'slide_from_right' }}
        />
        <Stack.Screen
          name="quiz/[id]"
          options={{ headerShown: false, animation: 'slide_from_right' }}
        />
      </Stack.Protected>
      <Stack.Protected guard={!user}>
        <Stack.Screen name="welcome" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  // Icons are drawn from a font. Wait for it so they never show up as empty boxes.
  const [fontsLoaded] = useFonts(Ionicons.font);
  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, backgroundColor: '#1c2b3d', alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.orange} size="large" />
      </View>
    );
  }
  return (
    <ThemeProvider>
      <AuthProvider>
        <ProgressProvider>
          <StatsProvider>
            <RootNav />
          </StatsProvider>
        </ProgressProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}