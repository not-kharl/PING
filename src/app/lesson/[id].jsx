import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import PacketRow from '../../components/PacketRow';
import Reference from '../../components/Reference';
import { FadeIn, GradientButton, GradientHeader, ProgressBar, styleFor } from '../../components/ui';
import { lessons } from '../../data/lessons';
import { LEVEL_COLOR, MODULE_META, moduleMinutes, packetsOf } from '../../data/packets';
import { quizzes } from '../../data/quizzes';
import { useAuth } from '../../lib/auth';
import { isModuleDone, isModuleUnlocked, isPacketDone, moduleProgress, packetRoute } from '../../lib/learning';
import { useProgress } from '../../lib/progress';
import { useTheme } from '../../theme';

const Card = ({ children }) => (
  <View className="mb-3 rounded-3xl border border-line bg-card p-5 dark:border-line-dk dark:bg-card-dk">{children}</View>
);

export default function ModuleScreen() {
  useTheme();
  const { id } = useLocalSearchParams();
  const lesson = lessons.find((l) => l.id === id);
  const { user } = useAuth();
  const { data, ready } = useProgress();
  const [note, setNote] = useState('');

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!lesson)
    return (
      <View className="flex-1 items-center justify-center bg-page p-6 dark:bg-page-dk">
        <Text className="mb-4 text-ink dark:text-ink-dk">Module not found.</Text>
        <GradientButton label="GO BACK" onPress={back} />
      </View>
    );

  const admin = user?.role === 'admin';
  const meta = MODULE_META[lesson.id];
  const s = styleFor(lesson.id);
  const title = lesson.title.replace(/^Module \d+\s*-\s*/, '');
  const list = packetsOf(lesson.id);
  const prog = moduleProgress(data, lesson.id);
  const locked = ready && !isModuleUnlocked(data, lesson.id, admin);
  const finished = isModuleDone(data, lesson.id);
  const quiz = quizzes.find((q) => q.lessonId === lesson.id);
  const nextUp = list.find((p) => !isPacketDone(data, p.id));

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
          <Card>
            <View className="mb-3 flex-row flex-wrap items-center gap-2">
              <View className="rounded-full px-3 py-1" style={{ backgroundColor: `${LEVEL_COLOR[meta.level]}22` }}>
                <Text className="text-[11px] font-bold" style={{ color: LEVEL_COLOR[meta.level] }}>{meta.level}</Text>
              </View>
              <View className="flex-row items-center gap-1 rounded-full bg-line px-3 py-1 dark:bg-line-dk">
                <Ionicons name="time-outline" size={12} color="#8a96a3" />
                <Text className="text-[11px] font-semibold text-muted">{moduleMinutes(lesson.id)} min</Text>
              </View>
              <View className="flex-row items-center gap-1 rounded-full bg-line px-3 py-1 dark:bg-line-dk">
                <Ionicons name="cube-outline" size={12} color="#8a96a3" />
                <Text className="text-[11px] font-semibold text-muted">{list.length} packets</Text>
              </View>
            </View>
            <View className="mb-1.5 flex-row justify-between">
              <Text className="text-xs font-bold uppercase tracking-[1.5px] text-muted">Progress</Text>
              <Text className="text-xs font-bold text-ink dark:text-ink-dk">{prog.done}/{prog.total} packets</Text>
            </View>
            <ProgressBar value={prog.pct} color={s.color} height={10} />
            {locked ? (
              <View className="mt-4 flex-row items-center gap-2 rounded-2xl bg-red-500/10 p-3">
                <Ionicons name="lock-closed" size={16} color="#ef4444" />
                <Text className="flex-1 text-[13px] text-danger dark:text-danger-dk">Finish Module {Number(lesson.id) - 1} first to unlock this module.</Text>
              </View>
            ) : (
              <View className="mt-4">
                {nextUp ? (
                  <GradientButton label={prog.done ? `CONTINUE: PACKET ${nextUp.id}` : `START PACKET ${nextUp.id}`} icon="play" onPress={() => router.push(packetRoute(nextUp.id))} />
                ) : quiz ? (
                  <GradientButton label={`TAKE QUIZ ${quiz.id}`} icon="help-circle" onPress={() => router.push({ pathname: '/quiz/[id]', params: { id: quiz.id } })} />
                ) : null}
              </View>
            )}
          </Card>
        </FadeIn>

        <FadeIn delay={60}>
          <Card>
            <Text className="mb-3 text-xs font-bold uppercase tracking-[2px]" style={{ color: s.color }}>Learning objectives</Text>
            {meta.objectives.map((o) => (
              <View key={o} className="mb-2 flex-row gap-2.5">
                <Ionicons name="radio-button-on" size={16} color={s.color} style={{ marginTop: 2 }} />
                <Text className="flex-1 text-[14px] leading-5 text-ink dark:text-ink-dk">{o}</Text>
              </View>
            ))}
            <Text className="mb-2 mt-3 text-xs font-bold uppercase tracking-[2px] text-muted">After this module</Text>
            {meta.outcomes.map((o) => (
              <View key={o} className="mb-1.5 flex-row gap-2.5">
                <Ionicons name="checkmark-circle-outline" size={16} color="#10b981" style={{ marginTop: 2 }} />
                <Text className="flex-1 text-[14px] leading-5 text-ink dark:text-ink-dk">{o}</Text>
              </View>
            ))}
            {lesson.interactive && (
              <View className="mt-3">
                <GradientButton label="OPEN THE LAB" icon="construct" onPress={() => router.navigate('/playground')} />
              </View>
            )}
          </Card>
        </FadeIn>

        <Text className="mb-3 mt-1 text-xs font-bold uppercase tracking-[2px] text-muted">Packets</Text>
        {!!note && <Text className="mb-2 text-[13px] text-danger dark:text-danger-dk">{note}</Text>}
        {list.map((p, i) => (
          <FadeIn key={p.id} delay={100 + i * 50}>
            <PacketRow
              packet={p}
              done={isPacketDone(data, p.id)}
              locked={locked}
              started={(data.packets?.[p.id]?.opens ?? 0) > 0}
              onPress={() => (locked ? setNote(`Finish Module ${Number(lesson.id) - 1} first.`) : router.push(packetRoute(p.id)))}
            />
          </FadeIn>
        ))}

        {finished && lesson.fromReference && (
          <View className="mt-3">
            <Text className="mb-3 text-xs font-bold uppercase tracking-[2px] text-muted">Quick reference</Text>
            <Reference />
          </View>
        )}
      </View>
    </ScrollView>
  );
}
