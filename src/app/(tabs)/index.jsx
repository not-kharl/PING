import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chip, FadeIn, ProgressBar, styleFor } from '../../components/ui';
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
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { data, percent } = useProgress();

  const first = (user?.name ?? 'Guest').split(' ')[0];
  const viewed = (id) => !!data[`lesson${id}`];
  const quizDone = (id) => !!data[`quiz${id}`];

  // What should the learner do next?
  let next = null;
  for (const l of lessons) {
    if (!viewed(l.id)) {
      next = { label: `Start Module ${l.id}`, go: () => router.push({ pathname: '/lesson/[id]', params: { id: l.id } }) };
      break;
    }
    if (!quizDone(l.id)) {
      next = { label: `Take Quiz ${l.id}`, go: () => router.push({ pathname: '/quiz/[id]', params: { id: l.id } }) };
      break;
    }
  }
  const stepsDone = lessons.reduce((n, l) => n + (viewed(l.id) ? 1 : 0) + (quizDone(l.id) ? 1 : 0), 0);

  return (
    <ScrollView
      className="flex-1 bg-page dark:bg-page-dk"
      contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: 32, paddingHorizontal: 16 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <FadeIn>
        <View className="mb-5 flex-row items-center justify-between">
          <View>
            <Text className="text-sm text-muted">{greeting()},</Text>
            <Text className="text-[26px] font-extrabold text-ink dark:text-ink-dk">{first}</Text>
          </View>
          <Pressable
            onPress={() => router.push('/profile')}
            className="h-11 w-11 items-center justify-center rounded-full bg-orange active:scale-90"
          >
            <Text className="text-lg font-bold text-white">{first.charAt(0).toUpperCase()}</Text>
          </Pressable>
        </View>
      </FadeIn>

      {/* Progress hero */}
      <FadeIn delay={80}>
        <View className="mb-6 rounded-3xl bg-navy p-5 dark:bg-navy-dk">
          <Text className="text-xs font-bold uppercase tracking-[2px] text-white/60">Your progress</Text>
          <View className="mt-2 flex-row items-end gap-2">
            <Text className="text-[44px] font-extrabold leading-[48px] text-white">{percent}%</Text>
            <Text className="mb-1.5 text-sm text-white/70">
              {stepsDone} of {lessons.length * 2} steps done
            </Text>
          </View>
          <View className="mt-3">
            <ProgressBar value={percent} trackClass="bg-white/20" height={10} />
          </View>
          {next ? (
            <Pressable
              onPress={next.go}
              className="mt-5 flex-row items-center justify-center gap-2 rounded-2xl bg-orange py-3.5 active:scale-[0.97] active:opacity-90"
            >
              <Text className="text-[15px] font-bold text-white">{next.label}</Text>
              <Ionicons name="arrow-forward" size={18} color="#fff" />
            </Pressable>
          ) : (
            <View className="mt-5 flex-row items-center justify-center gap-2 rounded-2xl bg-white/15 py-3.5">
              <Ionicons name="trophy" size={18} color="#fbbf24" />
              <Text className="text-[15px] font-bold text-white">All modules completed!</Text>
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
          <FadeIn key={l.id} delay={160 + i * 70}>
            <Pressable
              onPress={() => router.push({ pathname: '/lesson/[id]', params: { id: l.id } })}
              className="mb-3 rounded-3xl border border-line bg-card p-4 active:scale-[0.98] active:opacity-90 dark:border-line-dk dark:bg-card-dk"
            >
              <View className="flex-row items-center gap-4">
                <View
                  className="h-14 w-14 items-center justify-center rounded-2xl"
                  style={{ backgroundColor: `${s.color}22` }}
                >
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
    </ScrollView>
  );
}
