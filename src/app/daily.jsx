import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { FadeIn, GradientButton, GradientHeader, ProgressBar } from '../components/ui';
import { lessons } from '../data/lessons';
import { TYPE_LABEL, correctText, dailyQuestions, isCorrect } from '../lib/exam';
import { dayKey } from '../lib/gamification';
import { useProgress } from '../lib/progress';
import { useStats } from '../lib/stats';
import { useTheme } from '../theme';

const LETTERS = ['A', 'B', 'C', 'D', 'E'];

export default function DailyChallenge() {
  useTheme();
  const { data, ready } = useProgress();
  const stats = useStats();
  const [round, setRound] = useState(0);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState(null); // option index or typed text
  const [checked, setChecked] = useState(false);
  const [right, setRight] = useState(0);
  const [reward, setReward] = useState(null); // true if XP was given
  const doneToday = stats.stats.challengeDay === dayKey();

  const completed = lessons.filter((l) => data[`lesson${l.id}`]).map((l) => l.id);
  const questions = useMemo(() => (completed.length ? dailyQuestions(completed) : []), [ready, completed.join(','), round]);
  const exit = () => (router.canGoBack() ? router.back() : router.replace('/quizzes'));

  const Back = (
    <Pressable onPress={exit} hitSlop={10} className="mt-4 flex-row items-center gap-1.5 self-start rounded-full bg-white/20 px-3.5 py-2 active:scale-95">
      <Ionicons name="arrow-back" size={16} color="#fff" />
      <Text className="text-[13px] font-semibold text-white">Back</Text>
    </Pressable>
  );

  if (!ready) return null;

  if (!completed.length)
    return (
      <ScrollView className="flex-1 bg-page dark:bg-page-dk">
        <GradientHeader eyebrow="Daily challenge" title="Locked" subtitle="Finish Module 1 first. The challenge uses questions from modules you completed.">{Back}</GradientHeader>
      </ScrollView>
    );

  const finished = idx >= questions.length;
  const q = questions[idx];

  const check = () => {
    if (checked || picked === null || picked === '') return;
    setChecked(true);
    if (isCorrect(q, picked)) setRight((r) => r + 1);
  };
  const next = () => {
    if (idx + 1 >= questions.length) {
      const total = right;
      if (total >= 2) setReward(stats.completeChallenge());
      setIdx(idx + 1);
    } else {
      setIdx(idx + 1);
      setPicked(null);
      setChecked(false);
    }
  };
  const again = () => {
    setRound((r) => r + 1);
    setIdx(0);
    setPicked(null);
    setChecked(false);
    setRight(0);
    setReward(null);
  };

  return (
    <ScrollView className="flex-1 bg-page dark:bg-page-dk" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
      <GradientHeader eyebrow="Daily challenge" title={finished ? 'Done!' : `Question ${idx + 1} of ${questions.length}`} subtitle={doneToday && !finished ? 'You already earned today\'s XP. Practice as much as you like.' : 'Get 2 of 3 right to earn +15 XP (once a day).'}>
        <View className="mt-4">
          <ProgressBar value={(Math.min(idx, questions.length) / questions.length) * 100} color="#ffffff" height={8} trackClass="bg-white/25" />
        </View>
        {Back}
      </GradientHeader>

      <View className="-mt-7 px-4">
        {finished ? (
          <FadeIn>
            <View className="items-center rounded-3xl border border-line bg-card p-6 dark:border-line-dk dark:bg-card-dk">
              <View className="h-24 w-24 items-center justify-center rounded-full" style={{ backgroundColor: right >= 2 ? '#10b98126' : '#f59e0b26' }}>
                <Ionicons name={right >= 2 ? 'trophy' : 'refresh-circle'} size={52} color={right >= 2 ? '#10b981' : '#f59e0b'} />
              </View>
              <Text className="mt-4 text-[22px] font-extrabold text-ink dark:text-ink-dk">{right} of {questions.length} correct</Text>
              <Text className="mb-5 mt-1 text-center text-sm text-muted">
                {right >= 2 ? (reward ? 'You earned +15 XP for today!' : 'Nice! Today\'s XP was already earned.') : 'You need 2 correct answers. Try a new set!'}
              </Text>
              <View className="w-full gap-3">
                <GradientButton label="NEW SET" icon="refresh" onPress={again} />
                <Pressable onPress={exit} className="items-center py-2">
                  <Text className="text-sm font-bold text-[#ea580c]">Back to quizzes</Text>
                </Pressable>
              </View>
            </View>
          </FadeIn>
        ) : (
          <FadeIn key={`${round}-${idx}`}>
            <View className="mb-3 rounded-3xl border border-line bg-card p-5 dark:border-line-dk dark:bg-card-dk">
              <Text className="mb-2 text-[11px] font-bold uppercase tracking-[1.5px] text-[#f59e0b]">{TYPE_LABEL[q.type]}</Text>
              <Text className="text-[18px] font-bold leading-[26px] text-ink dark:text-ink-dk">{q.q}</Text>
            </View>

            {q.type === 'identify' ? (
              <TextInput
                value={picked ?? ''}
                onChangeText={setPicked}
                editable={!checked}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="Type your answer"
                placeholderTextColor="#9aa4b2"
                onSubmitEditing={check}
                className={`mb-3 rounded-2xl border-2 bg-card px-4 py-3.5 text-[16px] text-ink dark:bg-card-dk dark:text-ink-dk ${checked ? (isCorrect(q, picked) ? 'border-emerald-500' : 'border-red-500') : 'border-line dark:border-line-dk'}`}
              />
            ) : (
              q.options.map((opt, i) => {
                const on = picked === i;
                const ok = checked && i === q.answer;
                const bad = checked && on && i !== q.answer;
                return (
                  <Pressable
                    key={i}
                    disabled={checked}
                    onPress={() => setPicked(i)}
                    className={`mb-3 flex-row items-center gap-3 rounded-2xl border-2 p-4 active:scale-[0.98] ${ok ? 'border-emerald-500 bg-emerald-500/10' : bad ? 'border-red-500 bg-red-500/10' : on ? 'border-[#6a5#ea580cae0] bg-[#6a#ea580c5ae0]/10' : 'border-line bg-card dark:border-line-dk dark:bg-card-dk'}`}
                  >
                    <View className="h-8 w-8 items-center justify-center rounded-full" style={{ backgroundColor: ok ? '#10b981' : bad ? '#ef4444' : on ? '#ea580c' : '#f59e0b22' }}>
                      {ok || bad ? <Ionicons name={ok ? 'checkmark' : 'close'} size={18} color="#fff" /> : <Text className="text-[13px] font-extrabold" style={{ color: on ? '#fff' : '#f59e0b' }}>{q.type === 'tf' ? (i === 0 ? 'T' : 'F') : LETTERS[i]}</Text>}
                    </View>
                    <Text className="flex-1 text-[15px] leading-[22px] text-ink dark:text-ink-dk">{opt}</Text>
                  </Pressable>
                );
              })
            )}

            {!checked ? (
              <GradientButton label="CHECK" icon="checkmark" onPress={check} disabled={picked === null || picked === ''} />
            ) : (
              <View className="rounded-3xl border border-line bg-card p-5 dark:border-line-dk dark:bg-card-dk">
                <Text className={`mb-1 text-[15px] font-extrabold ${isCorrect(q, picked) ? 'text-ok dark:text-ok-dk' : 'text-danger dark:text-danger-dk'}`}>
                  {isCorrect(q, picked) ? 'Correct!' : `Not quite. Answer: ${correctText(q)}`}
                </Text>
                <Text className="mb-4 text-[14px] leading-[21px] text-ink dark:text-ink-dk">{q.explain}</Text>
                <GradientButton label={idx + 1 < questions.length ? 'NEXT' : 'SEE RESULT'} icon="arrow-forward" onPress={next} />
              </View>
            )}
          </FadeIn>
        )}
      </View>
    </ScrollView>
  );
}
