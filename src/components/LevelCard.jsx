import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { BADGES } from '../lib/gamification';
import { useStats } from '../lib/stats';
import { BRAND, ProgressBar } from './ui';

// Small row for the Home screen: level, XP and streak
export function LevelStrip() {
  const { summary: s } = useStats();
  return (
    <View className="mb-4 flex-row items-center gap-2">
      <View className="flex-row items-center gap-1.5 rounded-full bg-[#ea580c]/15 px-3 py-1.5">
        <Ionicons name="flash" size={14} color={BRAND} />
        <Text className="text-[12px] font-bold text-[#ea580c]">Level {s.level}</Text>
      </View>
      <View className="rounded-full bg-line px-3 py-1.5 dark:bg-line-dk">
        <Text className="text-[12px] font-semibold text-muted">{s.xp} XP</Text>
      </View>
      <View className="flex-row items-center gap-1 rounded-full bg-orange/15 px-3 py-1.5">
        <Ionicons name="flame" size={14} color="#f4511e" />
        <Text className="text-[12px] font-bold text-orange">{s.streak} day{s.streak === 1 ? '' : 's'}</Text>
      </View>
    </View>
  );
}

// Full card for the Profile: level ring, XP bar, streak and badge grid
export default function LevelCard() {
  const { stats, summary: s } = useStats();
  const earned = BADGES.filter((b) => stats.badges?.[b.id]);

  return (
    <View className="mb-4 rounded-3xl border border-line bg-card p-5 dark:border-line-dk dark:bg-card-dk">
      <Text className="mb-3 text-xs font-bold uppercase tracking-[2px] text-muted">Level and rewards</Text>

      <View className="flex-row items-center gap-4">
        <View className="h-[68px] w-[68px] items-center justify-center rounded-full border-[6px] border-[#ea580c]">
          <Text className="text-[24px] font-extrabold text-ink dark:text-ink-dk">{s.level}</Text>
        </View>
        <View className="flex-1">
          <Text className="text-[16px] font-extrabold text-ink dark:text-ink-dk">Level {s.level}</Text>
          <Text className="mb-2 text-xs text-muted">
            {s.xp} XP  -  {Math.max(s.levelTo - s.xp, 0)} XP to level {s.level + 1}
          </Text>
          <ProgressBar value={s.levelPct} color={BRAND} height={8} />
        </View>
      </View>

      <View className="my-4 flex-row">
        <View className="flex-1 items-center">
          <View className="flex-row items-center gap-1">
            <Ionicons name="flame" size={18} color="#f4511e" />
            <Text className="text-[22px] font-extrabold text-ink dark:text-ink-dk">{s.streak}</Text>
          </View>
          <Text className="text-[11px] text-muted">Day streak</Text>
        </View>
        <View className="flex-1 items-center">
          <Text className="text-[22px] font-extrabold text-ink dark:text-ink-dk">{s.bestStreak}</Text>
          <Text className="text-[11px] text-muted">Best streak</Text>
        </View>
        <View className="flex-1 items-center">
          <Text className="text-[22px] font-extrabold text-ink dark:text-ink-dk">
            {earned.length}/{BADGES.length}
          </Text>
          <Text className="text-[11px] text-muted">Badges</Text>
        </View>
      </View>

      <View className="flex-row flex-wrap gap-3">
        {BADGES.map((b) => {
          const on = !!stats.badges?.[b.id];
          return (
            <View key={b.id} className="w-[22%] items-center" style={{ opacity: on ? 1 : 0.4 }}>
              <View className="h-12 w-12 items-center justify-center rounded-2xl" style={{ backgroundColor: on ? `${b.color}26` : '#8a96a31f' }}>
                <Ionicons name={on ? b.icon : 'lock-closed'} size={22} color={on ? b.color : '#8a96a3'} />
              </View>
              <Text className="mt-1 text-center text-[10px] font-semibold text-ink dark:text-ink-dk" numberOfLines={2}>
                {b.title}
              </Text>
            </View>
          );
        })}
      </View>
      <Text className="mt-3 text-xs text-muted">Earn XP by reading modules, passing quizzes, using the lab and learning every day.</Text>
    </View>
  );
}
