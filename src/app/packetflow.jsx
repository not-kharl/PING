import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import PacketFlow from '../components/PacketFlow';
import { GradientHeader } from '../components/ui';
import { useStats } from '../lib/stats';
import { useTheme } from '../theme';

export default function PacketFlowScreen() {
  useTheme();
  const stats = useStats();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/packets'));
  return (
    <ScrollView className="flex-1 bg-page dark:bg-page-dk" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 28 }}>
      <GradientHeader eyebrow="Interactive activity" title="Packet Flow" subtitle="Follow one web request from your PC to a server. Reach the last step to earn XP.">
        <Pressable onPress={back} hitSlop={10} className="mt-4 flex-row items-center gap-1.5 self-start rounded-full bg-white/20 px-3.5 py-2 active:scale-95">
          <Ionicons name="arrow-back" size={16} color="#fff" />
          <Text className="text-[13px] font-semibold text-white">Back</Text>
        </Pressable>
      </GradientHeader>
      <View className="-mt-7 px-4">
        <PacketFlow onFinish={() => stats.award('activity_packetflow')} />
      </View>
    </ScrollView>
  );
}
