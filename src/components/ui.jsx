import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Small shared pieces for the redesigned screens (NativeWind classes).

// Fades + slides its children in. Use `delay` to stagger a list.
export function FadeIn({ delay = 0, children, style }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 420, delay, useNativeDriver: true }).start();
  }, []);
  return (
    <Animated.View
      style={[
        { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] },
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
}

// Animated progress bar. value = 0..100
export function ProgressBar({ value = 0, color = '#f4511e', height = 8, trackClass = 'bg-line dark:bg-line-dk' }) {
  const w = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(w, { toValue: value, duration: 700, useNativeDriver: false }).start();
  }, [value]);
  return (
    <View className={`overflow-hidden rounded-full ${trackClass}`} style={{ height }}>
      <Animated.View
        style={{
          height,
          borderRadius: 999,
          backgroundColor: color,
          width: w.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }),
        }}
      />
    </View>
  );
}

// Rounded status chip. tone: 'ok' | 'todo' | 'locked'
export function Chip({ icon, label, tone = 'todo' }) {
  const look = {
    ok: 'bg-emerald-500/15',
    todo: 'bg-line dark:bg-line-dk',
    locked: 'bg-line/70 dark:bg-line-dk/70',
  }[tone];
  const text = {
    ok: 'text-emerald-600 dark:text-emerald-400',
    todo: 'text-muted',
    locked: 'text-muted',
  }[tone];
  return (
    <View className={`flex-row items-center gap-1 rounded-full px-2.5 py-1 ${look}`}>
      {icon}
      <Text className={`text-[11px] font-semibold ${text}`}>{label}</Text>
    </View>
  );
}

// Screen title block used at the top of the redesigned tabs
export function ScreenTitle({ eyebrow, title, subtitle }) {
  return (
    <View className="mb-5">
      {!!eyebrow && (
        <Text className="text-xs font-bold uppercase tracking-[2px] text-orange">{eyebrow}</Text>
      )}
      <Text className="mt-1 text-[28px] font-extrabold text-ink dark:text-ink-dk">{title}</Text>
      {!!subtitle && <Text className="mt-1 text-sm leading-5 text-muted">{subtitle}</Text>}
    </View>
  );
}

// Accent color + icon for each module
export const MODULE_STYLE = {
  '1': { color: '#f4511e', icon: 'globe-outline' },
  '2': { color: '#3b82f6', icon: 'swap-horizontal' },
  '3': { color: '#8b5cf6', icon: 'layers-outline' },
  '4': { color: '#14b8a6', icon: 'cloud-outline' },
  '5': { color: '#ec4899', icon: 'construct-outline' },
};
export const styleFor = (id) => MODULE_STYLE[id] ?? MODULE_STYLE['1'];

// Same blue-purple look as the sign in / sign up screens
export const BRAND = '#ea580c';
export const GRAD = ['#ea580c', '#f59e0b'];

// Gradient top area for every main screen. Put a card with `-mt-7` right after it
// so it overlaps the bottom edge (like the login form).
export function GradientHeader({ eyebrow, title, subtitle, right, children }) {
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient
      colors={GRAD}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ paddingTop: insets.top + 14, paddingBottom: 48, paddingHorizontal: 20, overflow: 'hidden' }}
    >
      <View className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
      <View className="absolute -bottom-14 -left-12 h-44 w-44 rounded-full bg-white/10" />
      <View className="flex-row items-center justify-between">
        <View className="flex-1 pr-3">
          {!!eyebrow && <Text className="text-xs font-bold uppercase tracking-[2px] text-white/75">{eyebrow}</Text>}
          <Text className="mt-0.5 text-[28px] font-extrabold text-white" numberOfLines={2}>{title}</Text>
          {!!subtitle && <Text className="mt-1 text-sm leading-5 text-white/80">{subtitle}</Text>}
        </View>
        {right}
      </View>
      {children}
    </LinearGradient>
  );
}

// Gradient pill button used for the main action on a screen
export function GradientButton({ label, icon, onPress, disabled }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} className="active:scale-[0.97] active:opacity-90" style={{ opacity: disabled ? 0.5 : 1 }}>
      <LinearGradient
        colors={GRAD}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{
          borderRadius: 999,
          paddingVertical: 14,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          shadowColor: BRAND,
          shadowOpacity: 0.35,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 6 },
          elevation: 6,
        }}
      >
        {!!icon && <Ionicons name={icon} size={18} color="#fff" />}
        <Text className="text-[14px] font-bold tracking-[1.5px] text-white">{label}</Text>
      </LinearGradient>
    </Pressable>
  );
}
