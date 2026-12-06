import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import PacketRow from '../../components/PacketRow';
import { FadeIn, GradientHeader, ProgressBar, styleFor } from '../../components/ui';
import { lessons } from '../../data/lessons';
import { LEVEL_COLOR, MODULE_META, packets, packetsOf } from '../../data/packets';
import { useAuth } from '../../lib/auth';
import { isModuleUnlocked, isPacketDone, packetRoute } from '../../lib/learning';
import { useProgress } from '../../lib/progress';
import { useStats } from '../../lib/stats';
import { useTheme } from '../../theme';

export default function PacketsTab() {
  useTheme();
  const { user } = useAuth();
  const { data } = useProgress();
  const { stats } = useStats();
  const [note, setNote] = useState('');
  const admin = user?.role === 'admin';

  const done = packets.filter((p) => isPacketDone(data, p.id)).length;
  const pct = Math.round((done / packets.length) * 100);
  const flowDone = !!stats.awarded?.activity_packetflow;

  return (
    <ScrollView className="flex-1 bg-page dark:bg-page-dk" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 28 }}>
      <GradientHeader eyebrow="Bite-sized learning" title="Packets" subtitle="Short lessons with a quick check. Finish them to earn XP and badges." />

      <View className="-mt-7 px-4">
        <FadeIn>
          <View className="mb-4 rounded-3xl border border-line bg-card p-5 dark:border-line-dk dark:bg-card-dk">
            <View className="mb-2 flex-row items-end justify-between">
              <View>
                <Text className="text-xs font-bold uppercase tracking-[2px] text-muted">Packets completed</Text>
                <Text className="mt-1 text-[32px] font-extrabold leading-9 text-[#ea580c]">
                  {done}<Text className="text-lg text-muted">/{packets.length}</Text>
                </Text>
              </View>
              <Text className="mb-1 text-sm text-muted">{done * 10} XP earned</Text>
            </View>
            <ProgressBar value={pct} color="#ea580c" height={10} />
          </View>
        </FadeIn>

        {/* Interactive activity */}
        <FadeIn delay={60}>
          <Pressable
            onPress={() => router.push('/packetflow')}
            className="mb-5 flex-row items-center gap-4 rounded-3xl border border-line bg-card p-4 active:scale-[0.98] dark:border-line-dk dark:bg-card-dk"
          >
            <View className="h-14 w-14 items-center justify-center rounded-2xl bg-[#14b8a6]/20">
              <Ionicons name="paper-plane" size={26} color="#14b8a6" />
            </View>
            <View className="flex-1">
              <Text className="text-[11px] font-bold uppercase tracking-[1.5px] text-[#14b8a6]">Interactive activity</Text>
              <Text className="text-[16px] font-bold text-ink dark:text-ink-dk">Packet Flow demo</Text>
              <Text className="text-xs text-muted">Watch a request travel from PC to server</Text>
            </View>
            {flowDone ? (
              <Ionicons name="checkmark-circle" size={24} color="#10b981" />
            ) : (
              <View className="rounded-full bg-amber-500/15 px-2.5 py-1">
                <Text className="text-[11px] font-bold text-amber-600">+15 XP</Text>
              </View>
            )}
          </Pressable>
        </FadeIn>

        {!!note && (
          <View className="mb-3 flex-row items-center gap-2 rounded-2xl bg-red-500/10 p-3">
            <Ionicons name="lock-closed" size={16} color="#ef4444" />
            <Text className="flex-1 text-[13px] text-danger dark:text-danger-dk">{note}</Text>
          </View>
        )}

        {lessons.map((l) => {
          const list = packetsOf(l.id);
          const unlocked = isModuleUnlocked(data, l.id, admin);
          const doneHere = list.filter((p) => isPacketDone(data, p.id)).length;
          const s = styleFor(l.id);
          const meta = MODULE_META[l.id];
          return (
            <View key={l.id} className="mb-3">
              <View className="mb-2.5 mt-1 flex-row items-center justify-between">
                <View className="flex-row items-center gap-2">
                  <Text className="text-xs font-bold uppercase tracking-[2px]" style={{ color: s.color }}>Module {l.id}</Text>
                  <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: `${LEVEL_COLOR[meta.level]}22` }}>
                    <Text className="text-[10px] font-bold" style={{ color: LEVEL_COLOR[meta.level] }}>{meta.level}</Text>
                  </View>
                </View>
                <Text className="text-xs text-muted">{doneHere}/{list.length}</Text>
              </View>
              {list.map((p) => (
                <PacketRow
                  key={p.id}
                  packet={p}
                  done={isPacketDone(data, p.id)}
                  locked={!unlocked}
                  started={(data.packets?.[p.id]?.opens ?? 0) > 0}
                  onPress={() => (unlocked ? (setNote(''), router.push(packetRoute(p.id))) : setNote(`Module ${l.id} is locked. Finish Module ${Number(l.id) - 1} first.`))}
                />
              ))}
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}
