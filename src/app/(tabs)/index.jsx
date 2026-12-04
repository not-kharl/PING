import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { LevelStrip } from '../../components/LevelCard';
import { Chip, FadeIn, GradientButton, GradientHeader, ProgressBar, styleFor } from '../../components/ui';
import { lessons } from '../../data/lessons';
import { useAuth } from '../../lib/auth';
import { useProgress } from '../../lib/progress';
import { useTheme } from '../../theme';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

export default function Home() {
  useTheme();
  const { user } = useAuth();
  const { data, percent } = useProgress();

  const first = (user?.firstName || user?.name || 'Guest').split(' ')[0];
  const viewed = (id) => !!data[`lesson${id}`];
  const quizDone = (id) => !!data[`quiz${id}`];

  // What should the learner do next?
  let next = null;
  for (const l of lessons) {
    if (!viewed(l.id)) {
      next = { label: `START MODULE ${l.id}`, go: () => router.push({ pathname: '/lesson/[id]', params: { id: l.id } }) };
      break;
    }
    if (!quizDone(l.id)) {
      next = { label: `TAKE QUIZ ${l.id}`, go: () => router.push({ pathname: '/quiz/[id]', params: { id: l.id } }) };
      break;
    }
  }
  const stepsDone = lessons.reduce((n, l) => n + (viewed(l.id) ? 1 : 0) + (quizDone(l.id) ? 1 : 0), 0);

  return (
    <ScrollView className="flex-1 bg-page dark:bg-page-dk" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 28 }}>
      <GradientHeader
        eyebrow={greeting()}
        title={first}
        subtitle="Ready to learn networking today?"
        right={
          <Pressable onPress={() => router.push('/profile')} className="h-12 w-12 items-center justify-center rounded-full bg-white active:scale-90">
            <Text className="text-xl font-extrabold text-[#6a5ae0]">{first.charAt(0).toUpperCase()}</Text>
          </Pressable>
        }
      />

      <View className="-mt-7 px-4">
        {/* Progress card */}
        <FadeIn>
          <View className="mb-6 rounded-3xl border border-line bg-card p-5 dark:border-line-dk dark:bg-card-dk">
            <View className="flex-row items-end justify-between">
              <View>
                <Text className="text-xs font-bold uppercase tracking-[2px] text-muted">Your progress</Text>
                <Text className="mt-1 text-[40px] font-extrabold leading-[44px] text-ink dark:text-ink-dk">{percent}%</Text>
              </View>
              <Text className="mb-1.5 text-sm text-muted">
                {stepsDone} of {lessons.length * 2} steps
              </Text>
            </View>
            <View className="mb-4 mt-3">
              <ProgressBar value={percent} color="#6a5ae0" height={10} />
            </View>
            <LevelStrip />
            {next ? (
              <GradientButton label={next.label} icon="arrow-forward" onPress={next.go} />
            ) : (
              <View className="flex-row items-center justify-center gap-2 rounded-full bg-emerald-500/15 py-3.5">
                <Ionicons name="trophy" size={18} color="#10b981" />
                <Text className="text-sm font-bold text-emerald-600 dark:text-emerald-400">All modules completed!</Text>
              </View>
            )}
          </View>
        </FadeIn>

        <Text className="mb-3 text-xs font-bold uppercase tracking-[2px] text-muted">Modules</Text>

        {lessons.map((l, i) => {
          const s = styleFor(l.id);
          const v = viewed(l.id);
          const q = quizDone(l.id);
          const title = l.title.replace(/^Module \d+\s*-\s*/, '');
          return (
            <FadeIn key={l.id} delay={100 + i * 60}>
              <Pressable
                onPress={() => router.push({ pathname: '/lesson/[id]', params: { id: l.id } })}
                className="mb-3 rounded-3xl border border-line bg-card p-4 active:scale-[0.98] active:opacity-90 dark:border-line-dk dark:bg-card-dk"
              >
                <View className="flex-row items-center gap-4">
                  <View className="h-14 w-14 items-center justify-center rounded-2xl" style={{ backgroundColor: `${s.color}22` }}>
                    <Ionicons name={s.icon} size={28} color={s.color} />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] font-bold uppercase tracking-[1.5px]" style={{ color: s.color }}>
                      Module {l.id}
                    </Text>
                    <Text className="mt-0.5 text-[17px] font-bold text-ink dark:text-ink-dk" numberOfLines={2}>
                      {title}
                    </Text>
                    <Text className="mt-0.5 text-[13px] leading-[18px] text-muted" numberOfLines={2}>
                      {l.subtitle}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color="#8a96a3" />
                </View>
                <View className="mt-3 flex-row gap-2">
                  <Chip
                    tone={v ? 'ok' : 'todo'}
                    label={v ? 'Lesson read' : 'Lesson'}
                    icon={<Ionicons name={v ? 'checkmark-circle' : 'book-outline'} size={13} color={v ? '#10b981' : '#8a96a3'} />}
                  />
                  <Chip
                    tone={q ? 'ok' : v ? 'todo' : 'locked'}
                    label={q ? 'Quiz passed' : v ? 'Quiz ready' : 'Quiz locked'}
                    icon={<Ionicons name={q ? 'checkmark-circle' : v ? 'help-circle-outline' : 'lock-closed'} size={13} color={q ? '#10b981' : '#8a96a3'} />}
                  />
                </View>
              </Pressable>
            </FadeIn>
          );
        })}
      </View>
    </ScrollView>
  );
}
