import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PacketFlow from '../../components/PacketFlow';
import { ScreenTitle } from '../../components/ui';
import { useTheme } from '../../theme';

export default function PacketsScreen() {
  useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      className="flex-1 bg-page dark:bg-page-dk"
      contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: 32, paddingHorizontal: 16 }}
      showsVerticalScrollIndicator={false}
    >
      <ScreenTitle eyebrow="Interactive" title="Packet Flow" subtitle="Follow one request from your PC to a server, one step at a time." />
      <PacketFlow />
    </ScrollView>
  );
}
