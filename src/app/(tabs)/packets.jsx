import { ScrollView, View } from 'react-native';
import PacketFlow from '../../components/PacketFlow';
import { GradientHeader } from '../../components/ui';
import { useTheme } from '../../theme';

export default function PacketsScreen() {
  useTheme();
  return (
    <ScrollView className="flex-1 bg-page dark:bg-page-dk" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 28 }}>
      <GradientHeader eyebrow="Interactive" title="Packet Flow" subtitle="Follow one request from your PC to a server, step by step." />
      <View className="-mt-7 px-4">
        <PacketFlow />
      </View>
    </ScrollView>
  );
}
