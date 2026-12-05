import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { styleFor } from './ui';

const TYPE_LABEL = { mcq: 'Quick check', tf: 'True or false', scenario: 'Scenario check', identify: 'Type the answer' };

// One learning packet in a list (used by the module screen and the Packets tab)
export default function PacketRow({ packet, done, locked, started, onPress }) {
  const s = styleFor(packet.module);
  return (
    <Pressable
      onPress={onPress}
      className={`mb-2.5 flex-row items-center gap-3 rounded-2xl border border-line bg-card p-3.5 active:scale-[0.98] dark:border-line-dk dark:bg-card-dk ${locked ? 'opacity-55' : ''}`}
    >
      <View
        className="h-11 w-11 items-center justify-center rounded-xl"
        style={{ backgroundColor: done ? '#10b98126' : locked ? '#8a96a31f' : `${s.color}22` }}
      >
        <Ionicons
          name={done ? 'checkmark-circle' : locked ? 'lock-closed' : started ? 'play-circle' : 'cube-outline'}
          size={22}
          color={done ? '#10b981' : locked ? '#8a96a3' : s.color}
        />
      </View>
      <View className="flex-1">
        <Text className="text-[11px] font-bold tracking-[1px]" style={{ color: s.color }}>
          PACKET {packet.id}
        </Text>
        <Text className="text-[15px] font-bold text-ink dark:text-ink-dk" numberOfLines={2}>
          {packet.title}
        </Text>
        <Text className="mt-0.5 text-xs text-muted">
          {packet.minutes} min  -  {TYPE_LABEL[packet.check.type]}
        </Text>
      </View>
      {done ? (
        <View className="rounded-full bg-emerald-500/15 px-2.5 py-1">
          <Text className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">+10 XP</Text>
        </View>
      ) : (
        <Ionicons name="chevron-forward" size={18} color="#8a96a3" />
      )}
    </Pressable>
  );
}
