import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, FlatList, Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FadeIn, MODULE_STYLE } from '../components/ui';
import { useTheme } from '../theme';

const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'Consolas, monospace' });
const MAX_W = 480; // keeps the layout phone-sized on wide web screens

// ---- Mini illustrations (kept visual, almost no text) ----
function LearnArt() {
  return (
    <View className="flex-row gap-2.5">
      {Object.values(MODULE_STYLE).map((m, i) => (
        <View
          key={i}
          className="h-14 w-14 items-center justify-center rounded-2xl"
          style={{ backgroundColor: `${m.color}2e`, marginTop: i % 2 ? 16 : 0 }}
        >
          <Ionicons name={m.icon} size={26} color={m.color} />
        </View>
      ))}
    </View>
  );
}

function Node({ icon, label }) {
  return (
    <View className="items-center">
      <View className="h-14 w-14 items-center justify-center rounded-2xl bg-white/10">
        <Ionicons name={icon} size={26} color="#fff" />
      </View>
      <Text className="mt-1.5 text-[11px] font-semibold text-white/70">{label}</Text>
    </View>
  );
}
const Wire = () => <View className="mb-5 h-[3px] flex-1 rounded-full bg-orange" />;

function BuildArt() {
  return (
    <View className="w-full flex-row items-center px-2">
      <Node icon="desktop-outline" label="PC1" />
      <Wire />
      <Node icon="git-network-outline" label="SW1" />
      <Wire />
      <Node icon="desktop-outline" label="PC2" />
    </View>
  );
}

function PracticeArt() {
  return (
    <View className="w-full rounded-2xl bg-black/40 p-4">
      <View className="mb-3 flex-row gap-1.5">
        <View className="h-2.5 w-2.5 rounded-full bg-red-400" />
        <View className="h-2.5 w-2.5 rounded-full bg-yellow-400" />
        <View className="h-2.5 w-2.5 rounded-full bg-green-400" />
      </View>
      <Text style={{ fontFamily: MONO }} className="text-[13px] text-white">
        PC1&gt; ping 192.168.1.3
      </Text>
      <Text style={{ fontFamily: MONO }} className="mt-1 text-[13px] text-emerald-400">
        Reply from 192.168.1.3
      </Text>
      <Text style={{ fontFamily: MONO }} className="mt-1 text-[13px] text-emerald-400">
        Ping Successful
      </Text>
    </View>
  );
}

const SLIDES = [
  { key: 'learn', title: 'Learn networking', text: '5 short modules, each with a quiz.', Art: LearnArt },
  { key: 'build', title: 'Build networks', text: 'Drag PCs, switches and routers.', Art: BuildArt },
  { key: 'practice', title: 'Practice commands', text: 'Type real Cisco-style commands.', Art: PracticeArt },
];

export default function Welcome() {
  const { dark, toggle } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const w = Math.min(width, MAX_W);

  const listRef = useRef(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const touched = useRef(false);
  const [index, setIndex] = useState(0);

  // auto-advance until the user swipes by themselves
  useEffect(() => {
    const t = setInterval(() => {
      if (touched.current) return;
      setIndex((i) => {
        const n = (i + 1) % SLIDES.length;
        listRef.current?.scrollToIndex({ index: n, animated: true });
        return n;
      });
    }, 4500);
    return () => clearInterval(t);
  }, []);

  return (
    <View
      className="flex-1 items-center bg-navy dark:bg-navy-dk"
      style={{ paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 16) }}
    >
      <View className="w-full flex-1" style={{ maxWidth: MAX_W }}>
        {/* Top bar: logo + theme switch (no sign-in links here) */}
        <View className="flex-row items-center justify-between px-5 py-2">
          <View className="flex-row items-center gap-2.5">
            <View className="h-10 w-10 items-center justify-center rounded-full bg-orange">
              <Ionicons name="wifi" size={20} color="#fff" />
            </View>
            <Text className="text-xl font-extrabold tracking-[4px] text-white">PING</Text>
          </View>
          <Pressable onPress={toggle} className="h-10 w-10 items-center justify-center rounded-full bg-white/10 active:scale-90">
            <Ionicons name={dark ? 'sunny' : 'moon'} size={18} color="#fff" />
          </Pressable>
        </View>

        {/* Swipeable slides */}
        <Animated.FlatList
          ref={listRef}
          data={SLIDES}
          keyExtractor={(s) => s.key}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          getItemLayout={(_, i) => ({ length: w, offset: w * i, index: i })}
          onScrollBeginDrag={() => (touched.current = true)}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: false })}
          scrollEventThrottle={16}
          onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / w))}
          renderItem={({ item }) => (
            <View style={{ width: w }} className="flex-1 justify-center px-7">
              <View className="mb-10 min-h-[170px] items-center justify-center">
                <item.Art />
              </View>
              <Text className="text-[34px] font-extrabold leading-[40px] text-white">{item.title}</Text>
              <Text className="mt-3 text-[17px] leading-6 text-white/70">{item.text}</Text>
            </View>
          )}
        />

        {/* Dots */}
        <View className="mb-6 flex-row justify-center gap-2">
          {SLIDES.map((s, i) => {
            const dotW = scrollX.interpolate({
              inputRange: [(i - 1) * w, i * w, (i + 1) * w],
              outputRange: [8, 24, 8],
              extrapolate: 'clamp',
            });
            return (
              <Animated.View
                key={s.key}
                style={{ width: dotW, height: 8, borderRadius: 4, backgroundColor: i === index ? '#f4511e' : 'rgba(255,255,255,0.3)' }}
              />
            );
          })}
        </View>

        {/* Actions pinned to the bottom, within thumb reach */}
        <FadeIn style={{ paddingHorizontal: 20 }}>
          <Pressable
            onPress={() => router.push({ pathname: '/login', params: { mode: 'register' } })}
            className="items-center rounded-2xl bg-orange py-4 active:scale-[0.97] active:opacity-90"
          >
            <Text className="text-base font-bold text-white">Get started</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/login')}
            className="mt-3 items-center rounded-2xl border border-white/25 py-4 active:scale-[0.97] active:bg-white/10"
          >
            <Text className="text-base font-semibold text-white">I already have an account</Text>
          </Pressable>
        </FadeIn>
      </View>
    </View>
  );
}
