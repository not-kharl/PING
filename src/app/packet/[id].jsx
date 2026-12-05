import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { FadeIn, GradientButton, GradientHeader, ProgressBar, styleFor } from '../../components/ui';
import { packetById, packetCards, packetsOf } from '../../data/packets';
import { quizzes } from '../../data/quizzes';
import { useAuth } from '../../lib/auth';
import { isModuleUnlocked, packetRoute } from '../../lib/learning';
import { useProgress } from '../../lib/progress';
import { useStats } from '../../lib/stats';
import { useTheme } from '../../theme';

const LETTERS = ['A', 'B', 'C', 'D', 'E'];
const norm = (s) => s.trim().toLowerCase().replace(/[\s.]/g, '');

export default function PacketReader() {
  useTheme();
  const { id } = useLocalSearchParams();
  const packet = packetById(id);
  const { user } = useAuth();
  const { data, ready, touchPacket, recordMiss, completePacket } = useProgress();
  const stats = useStats();

  const [step, setStep] = useState(0); // 0..n-1 cards, n = check, n+1 = finished
  const [wrong, setWrong] = useState([]); // option numbers already tried
  const [typed, setTyped] = useState('');
  const [status, setStatus] = useState('idle'); // idle | wrong | correct
  const [misses, setMisses] = useState(0);
  const [result, setResult] = useState(null);
  const touched = useRef(false);

  // remember where the student is (for "continue where you left off")
  useEffect(() => {
    if (ready && packet && !touched.current) {
      touched.current = true;
      touchPacket(packet.module, packet.id);
      stats.log('packet_open', { packet: packet.id });
    }
  }, [ready, packet?.id]);

  const exit = () => (router.canGoBack() ? router.back() : router.replace('/packets'));

  const Message = ({ icon, title, text, button }) => (
    <View className="flex-1 items-center justify-center bg-page p-8 dark:bg-page-dk">
      <View className="mb-4 h-20 w-20 items-center justify-center rounded-full bg-[#6a5ae0]/15">
        <Ionicons name={icon} size={38} color="#6a5ae0" />
      </View>
      <Text className="text-xl font-extrabold text-ink dark:text-ink-dk">{title}</Text>
      {!!text && <Text className="mb-6 mt-2 text-center text-sm leading-5 text-muted">{text}</Text>}
      {button}
    </View>
  );

  if (!packet) return <Message icon="help-circle" title="Packet not found" button={<GradientButton label="GO BACK" onPress={exit} />} />;
  if (!ready) return <Message icon="hourglass" title="Loading..." />;
  if (!isModuleUnlocked(data, packet.module, user?.role === 'admin'))
    return (
      <Message
        icon="lock-closed"
        title="Module locked"
        text={`Finish Module ${Number(packet.module) - 1} first to open this packet.`}
        button={<GradientButton label="BACK" onPress={exit} />}
      />
    );

  const accent = styleFor(packet.module).color;
  const cards = packetCards(packet);
  const n = cards.length;
  const check = packet.check;
  const total = n + 1;
  const wasDone = !!data.packets?.[packet.id]?.done;

  const siblings = packetsOf(packet.module);
  const nextInModule = siblings[siblings.findIndex((p) => p.id === packet.id) + 1];
  const quiz = quizzes.find((q) => q.lessonId === packet.module);

  const retryReading = () => {
    setStep(0);
    setWrong([]);
    setTyped('');
    setStatus('idle');
  };

  const answerWrong = () => {
    setStatus('wrong');
    setMisses((m) => m + 1);
    recordMiss(packet.id);
  };

  const pick = (i) => {
    if (status === 'correct' || wrong.includes(i)) return;
    if (i === check.answer) setStatus('correct');
    else {
      setWrong((w) => [...w, i]);
      answerWrong();
    }
  };

  const submitTyped = () => {
    if (status === 'correct' || !typed.trim()) return;
    if (check.accept.some((a) => norm(a) === norm(typed))) setStatus('correct');
    else answerWrong();
  };

  const finish = () => {
    const res = completePacket(packet.module, packet.id);
    const keys = [`packet_done:${packet.id}`];
    if (res.moduleDone) keys.push(`module_read:${packet.module}`);
    stats.award(keys, { packet: packet.id });
    stats.log('packet_complete', { packet: packet.id, misses });
    setResult({ first: !wasDone, moduleDone: res.moduleDone });
    setStep(total);
  };

  // ---------- header ----------
  const Header = (
    <GradientHeader eyebrow={`Module ${packet.module}  -  Packet ${packet.id}`} title={packet.title}>
      <View className="mt-4">
        <ProgressBar value={(Math.min(step, total) / total) * 100} color="#ffffff" height={8} trackClass="bg-white/25" />
      </View>
      <Pressable onPress={exit} hitSlop={10} className="mt-4 flex-row items-center gap-1.5 self-start rounded-full bg-white/20 px-3.5 py-2 active:scale-95">
        <Ionicons name="close" size={16} color="#fff" />
        <Text className="text-[13px] font-semibold text-white">Close</Text>
      </Pressable>
    </GradientHeader>
  );

  // ---------- finished ----------
  if (step > n)
    return (
      <ScrollView className="flex-1 bg-page dark:bg-page-dk" contentContainerStyle={{ paddingBottom: 32 }}>
        {Header}
        <View className="-mt-7 px-4">
          <FadeIn>
            <View className="items-center rounded-3xl border border-line bg-card p-6 dark:border-line-dk dark:bg-card-dk">
              <View className="h-24 w-24 items-center justify-center rounded-full bg-emerald-500/15">
                <Ionicons name="checkmark-circle" size={60} color="#10b981" />
              </View>
              <Text className="mt-4 text-[22px] font-extrabold text-ink dark:text-ink-dk">Packet complete!</Text>
              <Text className="mt-1 text-center text-sm text-muted">
                {result?.first ? 'You earned +10 XP.' : 'You already finished this one, nice review.'}
                {misses > 0 ? `  You needed ${misses + 1} tries on the check.` : '  First try!'}
              </Text>
              {result?.moduleDone && (
                <View className="mt-4 flex-row items-center gap-2 rounded-2xl bg-[#6a5ae0]/12 px-4 py-3">
                  <Ionicons name="ribbon" size={20} color="#6a5ae0" />
                  <Text className="flex-1 text-[13px] font-bold text-[#6a5ae0]">Module {packet.module} completed! Its quiz and the next module are unlocked.</Text>
                </View>
              )}
              <View className="mt-5 w-full gap-3">
                {nextInModule && <GradientButton label="NEXT PACKET" icon="arrow-forward" onPress={() => router.replace(packetRoute(nextInModule.id))} />}
                {!nextInModule && quiz && (
                  <GradientButton label={`TAKE QUIZ ${quiz.id}`} icon="help-circle" onPress={() => router.replace({ pathname: '/quiz/[id]', params: { id: quiz.id } })} />
                )}
                <Pressable onPress={() => router.replace({ pathname: '/lesson/[id]', params: { id: packet.module } })} className="items-center py-2">
                  <Text className="text-sm font-bold text-[#6a5ae0]">Back to Module {packet.module}</Text>
                </Pressable>
              </View>
            </View>
          </FadeIn>
        </View>
      </ScrollView>
    );

  // ---------- lesson cards ----------
  if (step < n) {
    const card = cards[step];
    return (
      <ScrollView className="flex-1 bg-page dark:bg-page-dk" contentContainerStyle={{ paddingBottom: 32 }}>
        {Header}
        <View className="-mt-7 px-4">
          <FadeIn key={step}>
            <View className="mb-4 rounded-3xl border border-line bg-card p-5 dark:border-line-dk dark:bg-card-dk">
              <Text className="mb-2 text-xs font-bold uppercase tracking-[2px]" style={{ color: accent }}>
                Card {step + 1} of {n}
              </Text>
              <Text className="mb-3 text-[20px] font-extrabold text-ink dark:text-ink-dk">{card.heading}</Text>
              {card.body.split('\n').map((line, i) => (
                <Text key={i} className="mb-2 text-[16px] leading-[25px] text-ink/90 dark:text-ink-dk/90">
                  {line}
                </Text>
              ))}
            </View>
          </FadeIn>
          <View className="flex-row gap-3">
            {step > 0 && (
              <Pressable onPress={() => setStep(step - 1)} className="items-center justify-center rounded-full border border-line px-6 active:scale-95 dark:border-line-dk">
                <Ionicons name="arrow-back" size={20} color="#8a96a3" />
              </Pressable>
            )}
            <View className="flex-1">
              <GradientButton label={step + 1 < n ? 'NEXT' : 'KNOWLEDGE CHECK'} icon={step + 1 < n ? 'arrow-forward' : 'bulb'} onPress={() => setStep(step + 1)} />
            </View>
          </View>
        </View>
      </ScrollView>
    );
  }

  // ---------- knowledge check ----------
  const isTyped = check.type === 'identify';
  return (
    <ScrollView className="flex-1 bg-page dark:bg-page-dk" keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 32 }}>
      {Header}
      <View className="-mt-7 px-4">
        <FadeIn>
          <View className="mb-4 rounded-3xl border border-line bg-card p-5 dark:border-line-dk dark:bg-card-dk">
            <View className="mb-2 flex-row items-center gap-2">
              <Ionicons name="bulb" size={16} color="#f59e0b" />
              <Text className="text-xs font-bold uppercase tracking-[2px] text-muted">Knowledge check</Text>
            </View>
            <Text className="text-[18px] font-bold leading-[26px] text-ink dark:text-ink-dk">{check.q}</Text>
          </View>

          {isTyped ? (
            <View className="mb-3">
              <TextInput
                value={typed}
                onChangeText={(t) => {
                  setTyped(t);
                  if (status === 'wrong') setStatus('idle');
                }}
                editable={status !== 'correct'}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="Type your answer"
                placeholderTextColor="#9aa4b2"
                onSubmitEditing={submitTyped}
                className={`mb-3 rounded-2xl border-2 bg-card px-4 py-3.5 text-[16px] text-ink dark:bg-card-dk dark:text-ink-dk ${
                  status === 'correct' ? 'border-emerald-500' : status === 'wrong' ? 'border-red-500' : 'border-line dark:border-line-dk'
                }`}
              />
              {status !== 'correct' && <GradientButton label="CHECK ANSWER" icon="checkmark" onPress={submitTyped} />}
            </View>
          ) : (
            check.options.map((opt, i) => {
              const right = status === 'correct' && i === check.answer;
              const bad = wrong.includes(i);
              return (
                <Pressable
                  key={i}
                  disabled={status === 'correct' || bad}
                  onPress={() => pick(i)}
                  className={`mb-3 flex-row items-center gap-3 rounded-2xl border-2 p-4 active:scale-[0.98] ${
                    right ? 'border-emerald-500 bg-emerald-500/10' : bad ? 'border-red-500 bg-red-500/10' : 'border-line bg-card dark:border-line-dk dark:bg-card-dk'
                  }`}
                >
                  <View className="h-8 w-8 items-center justify-center rounded-full" style={{ backgroundColor: right ? '#10b981' : bad ? '#ef4444' : `${accent}22` }}>
                    {right || bad ? (
                      <Ionicons name={right ? 'checkmark' : 'close'} size={18} color="#fff" />
                    ) : (
                      <Text className="text-[13px] font-extrabold" style={{ color: accent }}>
                        {check.type === 'tf' ? (i === 0 ? 'T' : 'F') : LETTERS[i]}
                      </Text>
                    )}
                  </View>
                  <Text className="flex-1 text-[15px] leading-[22px] text-ink dark:text-ink-dk">{opt}</Text>
                </Pressable>
              );
            })
          )}

          {status === 'wrong' && (
            <FadeIn key={`w${misses}`}>
              <View className="mb-3 rounded-2xl bg-red-500/10 p-4">
                <Text className="mb-1 text-[14px] font-extrabold text-danger dark:text-danger-dk">Not quite. Try again!</Text>
                <Text className="text-[14px] leading-5 text-ink dark:text-ink-dk">Hint: {check.hint}</Text>
              </View>
            </FadeIn>
          )}

          {misses >= 2 && status !== 'correct' && (
            <FadeIn>
              <View className="mb-3 rounded-2xl border border-line bg-card p-4 dark:border-line-dk dark:bg-card-dk">
                <View className="mb-1 flex-row items-center gap-2">
                  <Ionicons name="school" size={16} color="#6a5ae0" />
                  <Text className="text-[13px] font-extrabold text-[#6a5ae0]">Extra help</Text>
                </View>
                <Text className="mb-3 text-[14px] leading-5 text-ink dark:text-ink-dk">{check.extra}</Text>
                <Pressable onPress={retryReading} className="self-start rounded-full bg-[#6a5ae0]/12 px-4 py-2 active:scale-95">
                  <Text className="text-[13px] font-bold text-[#6a5ae0]">Read the cards again</Text>
                </Pressable>
              </View>
            </FadeIn>
          )}

          {status === 'correct' && (
            <FadeIn>
              <View className="rounded-3xl border border-line bg-card p-5 dark:border-line-dk dark:bg-card-dk">
                <Text className="mb-1 text-[15px] font-extrabold text-ok dark:text-ok-dk">Correct!</Text>
                <Text className="mb-4 text-[14px] leading-[21px] text-ink dark:text-ink-dk">{check.explain}</Text>
                <GradientButton label="FINISH PACKET" icon="checkmark-circle" onPress={finish} />
              </View>
            </FadeIn>
          )}
        </FadeIn>
      </View>
    </ScrollView>
  );
}
