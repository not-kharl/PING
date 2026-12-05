import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { LevelStrip } from '../../components/LevelCard';
import { FadeIn, GradientButton, GradientHeader, ProgressBar, styleFor } from '../../components/ui';
import { lessons } from '../../data/lessons';
import { LEVEL_COLOR, MODULE_META, moduleMinutes } from '../../data/packets';
import { quizzes } from '../../data/quizzes';
import { useAuth } from '../../lib/auth';
import { continueTarget, isModuleDone, isModuleUnlocked, moduleProgress, nextPacket, packetRoute, recommendations } from '../../lib/learning';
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
  const [note, setNote] = useState('');
  const admin = user?.role === 'admin';

  const first = (user?.firstName || user?.name || 'Guest').split(' ')[0];

  // main action: continue where the student left off, or the next thing to do
  const cont = continueTarget(data, admin);
  const np = nextPacket(data, admin);
  let next = null;
  if (cont) next = { label: `CONTINUE PACKET ${cont.id}`, hint: cont.title, go: () => router.push(packetRoute(cont.id)) };
  else if (np) next = { label: `${(data.packets?.[np.id]?.opens ?? 0) > 0 ? 'CONTINUE' : 'START'} PACKET ${np.id}`, hint: np.title, go: () => router.push(packetRoute(np.id)) };
  else {
    const q = quizzes.find((x) => !data[`quiz${x.id}`]);
    if (q) next = { label: `TAKE QUIZ ${q.id}`, hint: q.title, go: () => router.push({ pathname: '/quiz/[id]', params: { id: q.id } }) };
  }
  const recs = recommendations(data, admin);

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
        <FadeIn>
          <View className="mb-5 rounded-3xl border border-line bg-card p-5 dark:border-line-dk dark:bg-card-dk">
            <View className="flex-row items-end justify-between">
              <View>
                <Text className="text-xs font-bold uppercase tracking-[2px] text-muted">Your progress</Text>
                <Text className="mt-1 text-[40px] font-extrabold leading-[44px] text-ink dark:text-ink-dk">{percent}%</Text>
              </View>
              <Text className="mb-1.5 text-sm text-muted">modules and quizzes</Text>
            </View>
            <View className="mb-4 mt-3">
              <ProgressBar value={percent} color="#6a5ae0" height={10} />
            </View>
            <LevelStrip />
            {next ? (
              <>
                <GradientButton label={next.label} icon="arrow-forward" onPress={next.go} />
                <Text className="mt-2 text-center text-xs text-muted" numberOfLines={1}>{next.hint}</Text>
              </>
            ) : (
              <View className="flex-row items-center justify-center gap-2 rounded-full bg-emerald-500/15 py-3.5">
                <Ionicons name="trophy" size={18} color="#10b981" />
                <Text className="text-sm font-bold text-emerald-600 dark:text-emerald-400">Everything completed!</Text>
              </View>
            )}
          </View>
        </FadeIn>

        {recs.length > 0 && (
          <FadeIn delay={60}>
            <Text className="mb-3 text-xs font-bold uppercase tracking-[2px] text-muted">Recommended for you</Text>
            {recs.map((r) => (
              <Pressable
                key={r.key}
                onPress={() => router.push(r.route)}
                className="mb-2.5 flex-row items-center gap-3 rounded-2xl border border-line bg-card p-3.5 active:scale-[0.98] dark:border-line-dk dark:bg-card-dk"
              >
                <View className="h-10 w-10 items-center justify-center rounded-xl" style={{ backgroundColor: `${r.color}22` }}>
                  <Ionicons name={r.icon} size={20} color={r.color} />
                </View>
                <View className="flex-1">
                  <Text className="text-[14px] font-bold text-ink dark:text-ink-dk" numberOfLines={1}>{r.title}</Text>
                  <Text className="text-xs leading-4 text-muted" numberOfLines={2}>{r.reason}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#8a96a3" />
              </Pressable>
            ))}
            <View className="h-3" />
          </FadeIn>
        )}

        <Text className="mb-3 text-xs font-bold uppercase tracking-[2px] text-muted">Modules</Text>
        {!!note && (
          <View className="mb-3 flex-row items-center gap-2 rounded-2xl bg-red-500/10 p-3">
            <Ionicons name="lock-closed" size={16} color="#ef4444" />
            <Text className="flex-1 text-[13px] text-danger dark:text-danger-dk">{note}</Text>
          </View>
        )}

        {lessons.map((l, i) => {
          const s = styleFor(l.id);
          const meta = MODULE_META[l.id];
          const unlocked = isModuleUnlocked(data, l.id, admin);
          const prog = moduleProgress(data, l.id);
          const finished = isModuleDone(data, l.id);
          const q = !!data[`quiz${l.id}`];
          const title = l.title.replace(/^Module \d+\s*-\s*/, '');
          return (
            <FadeIn key={l.id} delay={100 + i * 60}>
              <Pressable
                onPress={() => {
                  if (!unlocked) return setNote(`Module ${l.id} is locked. Finish Module ${Number(l.id) - 1} first.`);
                  setNote('');
                  router.push({ pathname: '/lesson/[id]', params: { id: l.id } });
                }}
                className={`mb-3 rounded-3xl border border-line bg-card p-4 active:scale-[0.98] active:opacity-90 dark:border-line-dk dark:bg-card-dk ${unlocked ? '' : 'opacity-60'}`}
              >
                <View className="flex-row items-center gap-4">
                  <View className="h-14 w-14 items-center justify-center rounded-2xl" style={{ backgroundColor: unlocked ? `${s.color}22` : '#8a96a322' }}>
                    <Ionicons name={unlocked ? s.icon : 'lock-closed'} size={28} color={unlocked ? s.color : '#8a96a3'} />
                  </View>
                  <View className="flex-1">
                    <View className="flex-row items-center gap-2">
                      <Text className="text-[11px] font-bold uppercase tracking-[1.5px]" style={{ color: s.color }}>Module {l.id}</Text>
                      <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: `${LEVEL_COLOR[meta.level]}22` }}>
                        <Text className="text-[10px] font-bold" style={{ color: LEVEL_COLOR[meta.level] }}>{meta.level}</Text>
                      </View>
                    </View>
                    <Text className="mt-0.5 text-[17px] font-bold text-ink dark:text-ink-dk" numberOfLines={2}>{title}</Text>
                    <Text className="mt-0.5 text-[13px] leading-[18px] text-muted" numberOfLines={2}>{l.subtitle}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color="#8a96a3" />
                </View>

                <View className="mt-3">
                  <View className="mb-1.5 flex-row items-center justify-between">
                    <Text className="text-xs text-muted">
                      {unlocked ? `${prog.done}/${prog.total} packets  -  ${moduleMinutes(l.id)} min` : `Finish Module ${Number(l.id) - 1} to unlock`}
                    </Text>
                    {finished && (
                      <View className="flex-row items-center gap-1">
                        <Ionicons name={q ? 'checkmark-circle' : 'help-circle-outline'} size={13} color={q ? '#10b981' : '#8a96a3'} />
                        <Text className="text-[11px] font-semibold text-muted">{q ? 'Quiz passed' : 'Quiz ready'}</Text>
                      </View>
                    )}
                  </View>
                  <ProgressBar value={prog.pct} color={finished ? '#10b981' : s.color} height={6} />
                </View>
              </Pressable>
            </FadeIn>
          );
        })}
      </View>
    </ScrollView>
  );
}
