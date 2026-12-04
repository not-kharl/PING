import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Reference from '../../components/Reference';
import { FadeIn, GradientButton, GradientHeader, styleFor } from '../../components/ui';
import { lessons } from '../../data/lessons';
import { useProgress } from '../../lib/progress';
import { useStats } from '../../lib/stats';
import { useTheme } from '../../theme';

export default function LessonDetail() {
  useTheme();
  const { id } = useLocalSearchParams();
  const lesson = lessons.find((l) => l.id === id);
  const { ready, mark } = useProgress();
  const stats = useStats();

  // Count the module as viewed (this unlocks its quiz)
  useEffect(() => {
    if (ready && lesson) mark(`lesson${lesson.id}`);
  }, [ready, lesson?.id]);

  // XP for reading the module (given once per module)
  useEffect(() => {
    if (stats.ready && lesson) stats.award(`module_read:${lesson.id}`);
  }, [stats.ready, lesson?.id]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!lesson)
    return (
      <View className="flex-1 items-center justify-center bg-page p-6 dark:bg-page-dk">
        <Text className="mb-4 text-ink dark:text-ink-dk">Module not found.</Text>
        <GradientButton label="GO BACK" onPress={back} />
      </View>
    );

  const s = styleFor(lesson.id);
  const title = lesson.title.replace(/^Module \d+\s*-\s*/, '');

  return (
    <ScrollView className="flex-1 bg-page dark:bg-page-dk" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
      <GradientHeader
        eyebrow={`Module ${lesson.id}`}
        title={title}
        subtitle={lesson.subtitle}
        right={
          <View className="h-14 w-14 items-center justify-center rounded-2xl bg-white/20">
            <Ionicons name={s.icon} size={28} color="#fff" />
          </View>
        }
      >
        <Pressable onPress={back} hitSlop={10} className="mt-4 flex-row items-center gap-1.5 self-start rounded-full bg-white/20 px-3.5 py-2 active:scale-95">
          <Ionicons name="arrow-back" size={16} color="#fff" />
          <Text className="text-[13px] font-semibold text-white">Back</Text>
        </Pressable>
      </GradientHeader>

      <View className="-mt-7 px-4">
        <FadeIn>
          <View className="mb-4 rounded-3xl border border-line bg-card p-5 dark:border-line-dk dark:bg-card-dk">
            <Text className="mb-1 text-xs font-bold uppercase tracking-[2px]" style={{ color: s.color }}>
              What you will learn
            </Text>
            <Text className="text-[15px] leading-6 text-ink dark:text-ink-dk">{lesson.topic}</Text>
            {lesson.interactive && (
              <View className="mt-4">
                <GradientButton label="OPEN THE LAB" icon="construct" onPress={() => router.navigate('/playground')} />
              </View>
            )}
          </View>
        </FadeIn>

        {lesson.sections.map((sec, i) => (
          <FadeIn key={sec.heading} delay={80 + i * 60}>
            <View className="mb-3 rounded-3xl border border-line bg-card p-5 dark:border-line-dk dark:bg-card-dk">
              <View className="mb-2 flex-row items-center gap-3">
                <View className="h-8 w-8 items-center justify-center rounded-full" style={{ backgroundColor: `${s.color}22` }}>
                  <Text className="text-[13px] font-extrabold" style={{ color: s.color }}>{i + 1}</Text>
                </View>
                <Text className="flex-1 text-[16px] font-bold text-ink dark:text-ink-dk">{sec.heading}</Text>
              </View>
              <Text className="text-[15px] leading-6 text-ink/90 dark:text-ink-dk/90">{sec.body}</Text>
            </View>
          </FadeIn>
        ))}

        {lesson.fromReference && (
          <View className="mb-3">
            <Reference />
          </View>
        )}

        <View className="mt-2">
          <GradientButton label="DONE - BACK TO MODULES" icon="checkmark-circle" onPress={back} />
        </View>
      </View>
    </ScrollView>
  );
}
