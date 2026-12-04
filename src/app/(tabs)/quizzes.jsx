import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chip, FadeIn, ProgressBar, ScreenTitle, styleFor } from '../../components/ui';
import { quizzes } from '../../data/quizzes';
import { useProgress } from '../../lib/progress';
import { useTheme } from '../../theme';

export default function QuizzesTab() {
  useTheme();
  const insets = useSafeAreaInsets();
  const { data, ready, isUnlocked } = useProgress();
  const [note, setNote] = useState('');

  const passed = quizzes.filter((q) => data[`quiz${q.id}`]).length;
  const scores = quizzes.map((q) => data.scores?.[q.id]).filter(Boolean);
  const avg = scores.length
    ? Math.round(scores.reduce((n, s) => n + (s.score / s.total) * 100, 0) / scores.length)
    : null;

  return (
    <ScrollView
      className="flex-1 bg-page dark:bg-page-dk"
      contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: 32, paddingHorizontal: 16 }}
      showsVerticalScrollIndicator={false}
    >
      <FadeIn>
        <ScreenTitle eyebrow="Test yourself" title="Quizzes" subtitle="Each quiz unlocks after you read its module." />
        <View className="mb-5 flex-row gap-3">
          <View className="flex-1 rounded-2xl border border-line bg-card p-4 dark:border-line-dk dark:bg-card-dk">
            <Text className="text-[26px] font-extrabold text-orange">
              {passed}/{quizzes.length}
            </Text>
            <Text className="text-xs text-muted">Quizzes passed</Text>
          </View>
          <View className="flex-1 rounded-2xl border border-line bg-card p-4 dark:border-line-dk dark:bg-card-dk">
            <Text className="text-[26px] font-extrabold text-orange">{avg === null ? '--' : `${avg}%`}</Text>
            <Text className="text-xs text-muted">Average score</Text>
          </View>
        </View>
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
        const best = data.scores?.[item.id];
        const pct = best ? Math.round((best.score / best.total) * 100) : 0;
        const s = styleFor(item.lessonId);
        const title = item.title.replace(/^Quiz \d+\s*-\s*/, '');
        return (
          <FadeIn key={item.id} delay={100 + i * 70}>
            <Pressable
              onPress={() => {
                if (!open) {
                  setNote(`Quiz ${item.id} is locked. Open Module ${item.lessonId} in the Modules tab first.`);
                  return;
                }
                setNote('');
                router.push({ pathname: '/quiz/[id]', params: { id: item.id } });
              }}
              className={`mb-3 rounded-3xl border border-line bg-card p-4 active:scale-[0.98] dark:border-line-dk dark:bg-card-dk ${
                open ? '' : 'opacity-60'
              }`}
            >
              <View className="flex-row items-center gap-4">
                <View
                  className="h-14 w-14 items-center justify-center rounded-2xl"
                  style={{ backgroundColor: open ? `${s.color}22` : '#8a96a322' }}
                >
                  <Ionicons
                    name={!open ? 'lock-closed' : done ? 'checkmark-circle' : 'help-circle'}
                    size={28}
                    color={!open ? '#8a96a3' : done ? '#10b981' : s.color}
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-[11px] font-bold uppercase tracking-[1.5px]" style={{ color: s.color }}>
                    Quiz {item.id}
                  </Text>
                  <Text className="mt-0.5 text-[17px] font-bold text-ink dark:text-ink-dk" numberOfLines={2}>
                    {title}
                  </Text>
                  <Text className="mt-0.5 text-[13px] text-muted" numberOfLines={2}>
                    {item.subtitle}
                  </Text>
                </View>
              </View>

              <View className="mt-3 flex-row items-center justify-between">
                <Chip
                  tone={!open ? 'locked' : done ? 'ok' : 'todo'}
                  label={!open ? `Read Module ${item.lessonId} first` : done ? 'Passed' : best ? 'Try again' : 'Ready to start'}
                />
                {!!best && (
                  <Text className="text-[13px] font-bold text-ink dark:text-ink-dk">
                    {best.score}/{best.total}
                  </Text>
                )}
              </View>
              {!!best && (
                <View className="mt-2">
                  <ProgressBar value={pct} color={done ? '#10b981' : s.color} height={6} />
                </View>
              )}
            </Pressable>
          </FadeIn>
        );
      })}
    </ScrollView>
  );
}
