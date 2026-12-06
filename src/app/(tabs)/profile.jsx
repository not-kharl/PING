import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, Text, View } from 'react-native';
import LevelCard from '../../components/LevelCard';
import ProfileEditor from '../../components/ProfileEditor';
import { BRAND, FadeIn, GradientHeader, ProgressBar } from '../../components/ui';
import { lessons } from '../../data/lessons';
import { quizzes } from '../../data/quizzes';
import { useAuth } from '../../lib/auth';
import { useProgress } from '../../lib/progress';
import { useTheme } from '../../theme';

const MODES = [
  { key: 'system', label: 'System', icon: 'phone-portrait-outline' },
  { key: 'light', label: 'Light', icon: 'sunny-outline' },
  { key: 'dark', label: 'Dark', icon: 'moon-outline' },
];

const Card = ({ children }) => (
  <View className="mb-4 rounded-3xl border border-line bg-card p-5 dark:border-line-dk dark:bg-card-dk">{children}</View>
);
const Heading = ({ children }) => (
  <Text className="mb-3 text-xs font-bold uppercase tracking-[2px] text-muted">{children}</Text>
);

function Stat({ value, label }) {
  return (
    <View className="flex-1 items-center">
      <Text className="text-[24px] font-extrabold text-[#ea580c]">{value}</Text>
      <Text className="text-[11px] text-muted">{label}</Text>
    </View>
  );
}

export default function ProfileScreen() {
  const { pref, setPref } = useTheme();
  const { user, signOut } = useAuth();
  const { data, percent } = useProgress();
  if (!user) return null;
  const isAdmin = user.role === 'admin';

  const lessonsRead = lessons.filter((l) => data[`lesson${l.id}`]).length;
  const quizzesPassed = quizzes.filter((q) => data[`quiz${q.id}`]).length;
  const details = [user.section, user.studentNumber && `ID ${user.studentNumber}`].filter(Boolean).join('  -  ');

  return (
    <ScrollView className="flex-1 bg-page dark:bg-page-dk" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 28 }}>
      <GradientHeader eyebrow="Account" title="Profile">
        <View className="mt-5 flex-row items-center gap-4">
          <View className="h-[72px] w-[72px] items-center justify-center rounded-3xl bg-white">
            <Text className="text-[30px] font-extrabold text-[#ea580c]">{user.name.charAt(0).toUpperCase()}</Text>
          </View>
          <View className="flex-1">
            <Text className="text-xl font-extrabold text-white" numberOfLines={2}>{user.name}</Text>
            {!!details && <Text className="mt-0.5 text-[13px] text-white/85">{details}</Text>}
            {!!user.email && <Text className="text-xs text-white/70" numberOfLines={1}>{user.email}</Text>}
            <View className="mt-2 self-start rounded-full bg-white/20 px-3 py-1">
              <Text className="text-[10px] font-bold tracking-[1.5px] text-white">{user.role.toUpperCase()}</Text>
            </View>
          </View>
        </View>
      </GradientHeader>

      <View className="-mt-7 px-4">
        <FadeIn>
          {isAdmin ? (
            <Card>
              <View className="flex-row items-center gap-3">
                <Ionicons name="shield-checkmark" size={22} color={BRAND} />
                <Text className="flex-1 text-sm leading-5 text-ink dark:text-ink-dk">
                  You are signed in as an admin. Manage students and see class analytics in the Admin tab.
                </Text>
              </View>
            </Card>
          ) : (
            <Card>
              <Heading>My progress</Heading>
              <View className="mb-3 flex-row">
                <Stat value={`${percent}%`} label="Overall" />
                <Stat value={`${lessonsRead}/${lessons.length}`} label="Modules read" />
                <Stat value={`${quizzesPassed}/${quizzes.length}`} label="Quizzes passed" />
              </View>
              <ProgressBar value={percent} color={BRAND} height={8} />
            </Card>
          )}
        </FadeIn>

        {!isAdmin && (
          <FadeIn delay={40}>
            <LevelCard />
          </FadeIn>
        )}

        <FadeIn delay={80}>
          <Card>
            <Heading>Appearance</Heading>
            <View className="flex-row rounded-2xl bg-line p-1 dark:bg-line-dk">
              {MODES.map((m) => {
                const on = pref === m.key;
                return (
                  <Pressable
                    key={m.key}
                    onPress={() => setPref(m.key)}
                    className={`flex-1 flex-row items-center justify-center gap-1.5 rounded-xl py-2.5 ${on ? 'bg-card dark:bg-card-dk' : ''}`}
                  >
                    <Ionicons name={m.icon} size={16} color={on ? BRAND : '#8a96a3'} />
                    <Text className="text-[13px] font-bold" style={{ color: on ? BRAND : '#8a96a3' }}>{m.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text className="mt-2 text-xs text-muted">System follows your phone's light or dark setting.</Text>
          </Card>
        </FadeIn>

        <FadeIn delay={140}>
          <View className="mb-4">
            <ProfileEditor />
          </View>
        </FadeIn>

        <Pressable
          onPress={signOut}
          className="flex-row items-center justify-center gap-2 rounded-full border border-red-500/40 bg-red-500/10 py-3.5 active:scale-[0.97]"
        >
          <Ionicons name="log-out-outline" size={18} color="#ef4444" />
          <Text className="text-sm font-bold tracking-[1.5px] text-danger dark:text-danger-dk">LOG OUT</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
