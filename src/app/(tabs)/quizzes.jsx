import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { FadeIn, GradientHeader, styleFor } from '../../components/ui';
import { quizzes } from '../../data/quizzes';
import { LEVEL_INFO, LEVEL_ORDER } from '../../lib/exam';
import { dayKey } from '../../lib/gamification';
import { useProgress } from '../../lib/progress';
import { useStats } from '../../lib/stats';
import { useTheme } from '../../theme';

export default function QuizzesTab() {
  useTheme();
  const { data, ready, isUnlocked } = useProgress();
  const { stats } = useStats();
  const [note, setNote] = useState('');

  const passed = quizzes.filter((q) => data[`quiz${q.id}`]).length;
  const allPcts = quizzes.flatMap((q) => Object.values(data.levels?.[q.id] ?? {}));
  const avg = allPcts.length ? Math.round(allPcts.reduce((n, x) => n + x, 0) / allPcts.length) : null;
  const doneToday = stats.challengeDay === dayKey();

  return (
    <ScrollView className="flex-1 bg-page dark:bg-page-dk" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 28 }}>
      <GradientHeader eyebrow="Test yourself" title="Quizzes" subtitle="10-question exams in three difficulties." />

      <View className="-mt-7 px-4">
        <FadeIn>
          <View className="mb-4 flex-row rounded-3xl border border-line bg-card p-4 dark:border-line-dk dark:bg-card-dk">
            <View className="flex-1 items-center">
              <Text className="text-[28px] font-extrabold text-[#ea580c]">{passed}/{quizzes.length}</Text>
              <Text className="text-xs text-muted">Quizzes passed</Text>
            </View>
            <View className="w-px bg-line dark:bg-line-dk" />
            <View className="flex-1 items-center">
              <Text className="text-[28px] font-extrabold text-[#ea580c]">{avg === null ? '--' : `${avg}%`}</Text>
              <Text className="text-xs text-muted">Average best score</Text>
            </View>
          </View>
        </FadeIn>

        <FadeIn delay={50}>
          <Pressable onPress={() => router.push('/daily')} className="mb-5 flex-row items-center gap-4 rounded-3xl border border-line bg-card p-4 active:scale-[0.98] dark:border-line-dk dark:bg-card-dk">
            <View className="h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20">
              <Ionicons name="calendar" size={26} color="#f59e0b" />
            </View>
            <View className="flex-1">
              <Text className="text-[11px] font-bold uppercase tracking-[1.5px] text-amber-600">Daily challenge</Text>
              <Text className="text-[16px] font-bold text-ink dark:text-ink-dk">3 quick questions</Text>
              <Text className="text-xs text-muted">Get 2 right to earn XP once a day</Text>
            </View>
            {doneToday ? <Ionicons name="checkmark-circle" size={24} color="#10b981" /> : (
              <View className="rounded-full bg-amber-500/15 px-2.5 py-1"><Text className="text-[11px] font-bold text-amber-600">+15 XP</Text></View>
            )}
          </Pressable>
        </FadeIn>

        {!!note && (
          <View className="mb-3 flex-row items-center gap-2 rounded-2xl bg-red-500/10 p-3">
            <Ionicons name="lock-closed" size={16} color="#ef4444" />
            <Text className="flex-1 text-[13px] text-danger dark:text-danger-dk">{note}</Text>
          </View>
        )}

        {quizzes.map((item, i) => {
          const open = ready && isUnlocked(item.id);
          const done = !!data[`quiz${item.id}`];
          const s = styleFor(item.lessonId);
          const title = item.title.replace(/^Quiz \d+\s*-\s*/, '');
          return (
            <FadeIn key={item.id} delay={80 + i * 60}>
              <Pressable
                onPress={() => {
                  if (!open) return setNote(`Quiz ${item.id} is locked. Finish all packets of Module ${item.lessonId} first.`);
                  setNote('');
                  router.push({ pathname: '/quiz/[id]', params: { id: item.id } });
                }}
                className={`mb-3 rounded-3xl border border-line bg-card p-4 active:scale-[0.98] dark:border-line-dk dark:bg-card-dk ${open ? '' : 'opacity-60'}`}
              >
                <View className="flex-row items-center gap-4">
                  <View className="h-14 w-14 items-center justify-center rounded-2xl" style={{ backgroundColor: open ? `${s.color}22` : '#8a96a322' }}>
                    <Ionicons name={!open ? 'lock-closed' : done ? 'checkmark-circle' : 'help-circle'} size={28} color={!open ? '#8a96a3' : done ? '#10b981' : s.color} />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] font-bold uppercase tracking-[1.5px]" style={{ color: s.color }}>Quiz {item.id}</Text>
                    <Text className="mt-0.5 text-[17px] font-bold text-ink dark:text-ink-dk" numberOfLines={2}>{title}</Text>
                    <Text className="mt-0.5 text-[13px] text-muted" numberOfLines={1}>{open ? item.subtitle : `Finish Module ${item.lessonId} first`}</Text>
                  </View>
                </View>
                <View className="mt-3 flex-row gap-2">
                  {LEVEL_ORDER.map((lv) => {
                    const best = data.levels?.[item.id]?.[lv];
                    const info = LEVEL_INFO[lv];
                    return (
                      <View key={lv} className="flex-1 items-center rounded-xl py-2" style={{ backgroundColor: best !== undefined && best >= item.passPercent ? `${info.color}26` : '#8a96a31a' }}>
                        <Text className="text-[10px] font-bold" style={{ color: info.color }}>{info.label}</Text>
                        <Text className="text-[13px] font-extrabold text-ink dark:text-ink-dk">{best === undefined ? '--' : `${best}%`}</Text>
                      </View>
                    );
                  })}
                </View>
              </Pressable>
            </FadeIn>
          );
        })}
      </View>
    </ScrollView>
  );
}
