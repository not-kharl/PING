import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import LabChallenge from '../../components/LabChallenge';
import { FadeIn, GradientButton, GradientHeader, ProgressBar, styleFor } from '../../components/ui';
import { quizzes } from '../../data/quizzes';
import { useProgress } from '../../lib/progress';
import { useStats } from '../../lib/stats';
import { useTheme } from '../../theme';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export default function QuizScreen() {
  useTheme();
  const { id } = useLocalSearchParams();
  const quiz = quizzes.find((q) => q.id === id);
  const { data, ready, isUnlocked, mark, saveScore } = useProgress();
  const stats = useStats();

  const [stage, setStage] = useState('questions'); // questions | result | lab
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState([]);

  const exit = () => (router.canGoBack() ? router.back() : router.replace('/quizzes'));

  const BackPill = () => (
    <Pressable onPress={exit} hitSlop={10} className="mt-4 flex-row items-center gap-1.5 self-start rounded-full bg-white/20 px-3.5 py-2 active:scale-95">
      <Ionicons name="close" size={16} color="#fff" />
      <Text className="text-[13px] font-semibold text-white">Exit quiz</Text>
    </Pressable>
  );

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

  if (!quiz) return <Message icon="help-circle" title="Quiz not found" button={<GradientButton label="GO BACK" onPress={exit} />} />;
  if (!ready) return <Message icon="hourglass" title="Loading..." />;

  // Security gate: the module must have been viewed first
  if (!isUnlocked(quiz.id))
    return (
      <Message
        icon="lock-closed"
        title="This quiz is locked"
        text={`Finish all packets of Module ${quiz.lessonId} first, then come back to take the quiz.`}
        button={<GradientButton label={`GO TO MODULE ${quiz.lessonId}`} icon="book" onPress={() => router.replace({ pathname: '/lesson/[id]', params: { id: quiz.lessonId } })} />}
      />
    );

  const total = quiz.questions.length;
  const passed = (score / total) * 100 >= quiz.passPercent;
  const doneKey = `quiz${quiz.id}`;
  const accent = styleFor(quiz.lessonId).color;

  const choose = (i) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === quiz.questions[index].answer) setScore((s) => s + 1);
    else setMissed((m) => [...m, index]);
  };

  const next = () => {
    if (index + 1 < total) {
      setIndex(index + 1);
      setPicked(null);
      return;
    }
    saveScore(quiz.id, score, total, missed);
    stats.log('quiz_attempt', { quiz: quiz.id, score, total });
    if ((score / total) * 100 >= quiz.passPercent) stats.award(`quiz_pass:${quiz.id}`);
    if (score === total) stats.award(`quiz_perfect:${quiz.id}`);
    if ((score / total) * 100 >= quiz.passPercent && !quiz.lab) mark(doneKey);
    setStage('result');
  };

  const retry = () => {
    setIndex(0);
    setPicked(null);
    setScore(0);
    setMissed([]);
    setStage('questions');
  };

  // ---- Questions ----
  if (stage === 'questions') {
    const q = quiz.questions[index];
    const answered = index + (picked !== null ? 1 : 0);
    return (
      <ScrollView className="flex-1 bg-page dark:bg-page-dk" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
        <GradientHeader eyebrow={quiz.title.replace(/^Quiz \d+\s*-\s*/, '')} title={`Question ${index + 1} of ${total}`}>
          <View className="mt-4">
            <ProgressBar value={(answered / total) * 100} color="#ffffff" height={8} trackClass="bg-white/25" />
          </View>
          <BackPill />
        </GradientHeader>

        <View className="-mt-7 px-4">
          <FadeIn key={index}>
            <View className="mb-4 rounded-3xl border border-line bg-card p-5 dark:border-line-dk dark:bg-card-dk">
              <Text className="text-[18px] font-bold leading-[26px] text-ink dark:text-ink-dk">{q.q}</Text>
            </View>

            {q.options.map((opt, i) => {
              const right = picked !== null && i === q.answer;
              const wrong = picked === i && i !== q.answer;
              return (
                <Pressable
                  key={i}
                  disabled={picked !== null}
                  onPress={() => choose(i)}
                  className={`mb-3 flex-row items-center gap-3 rounded-2xl border-2 p-4 active:scale-[0.98] ${
                    right
                      ? 'border-emerald-500 bg-emerald-500/10'
                      : wrong
                      ? 'border-red-500 bg-red-500/10'
                      : 'border-line bg-card dark:border-line-dk dark:bg-card-dk'
                  }`}
                >
                  <View
                    className="h-8 w-8 items-center justify-center rounded-full"
                    style={{ backgroundColor: right ? '#10b981' : wrong ? '#ef4444' : `${accent}22` }}
                  >
                    {right || wrong ? (
                      <Ionicons name={right ? 'checkmark' : 'close'} size={18} color="#fff" />
                    ) : (
                      <Text className="text-[13px] font-extrabold" style={{ color: accent }}>{LETTERS[i]}</Text>
                    )}
                  </View>
                  <Text className="flex-1 text-[15px] leading-[22px] text-ink dark:text-ink-dk">{opt}</Text>
                </Pressable>
              );
            })}

            {picked !== null && (
              <FadeIn>
                <View className="mt-1 rounded-3xl border border-line bg-card p-5 dark:border-line-dk dark:bg-card-dk">
                  <Text className={`mb-1 text-[15px] font-extrabold ${picked === q.answer ? 'text-ok dark:text-ok-dk' : 'text-danger dark:text-danger-dk'}`}>
                    {picked === q.answer ? 'Correct!' : 'Not quite.'}
                  </Text>
                  <Text className="mb-4 text-[14px] leading-[21px] text-ink dark:text-ink-dk">{q.explain}</Text>
                  <GradientButton label={index + 1 < total ? 'NEXT' : 'SEE RESULT'} icon="arrow-forward" onPress={next} />
                </View>
              </FadeIn>
            )}
          </FadeIn>
        </View>
      </ScrollView>
    );
  }

  // ---- Result ----
  if (stage === 'result') {
    const pct = Math.round((score / total) * 100);
    return (
      <ScrollView className="flex-1 bg-page dark:bg-page-dk" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
        <GradientHeader eyebrow="Result" title={passed ? 'Great job!' : 'Almost there'}>
          <BackPill />
        </GradientHeader>
        <View className="-mt-7 px-4">
          <FadeIn>
            <View className="items-center rounded-3xl border border-line bg-card p-6 dark:border-line-dk dark:bg-card-dk">
              <View
                className="h-36 w-36 items-center justify-center rounded-full border-[10px]"
                style={{ borderColor: passed ? '#10b981' : '#ef4444' }}
              >
                <Text className="text-[34px] font-extrabold text-ink dark:text-ink-dk">{pct}%</Text>
                <Text className="text-xs text-muted">{score} of {total}</Text>
              </View>
              <Text className={`mt-4 text-center text-[16px] font-bold ${passed ? 'text-ok dark:text-ok-dk' : 'text-danger dark:text-danger-dk'}`}>
                {passed ? 'You passed!' : `You need ${quiz.passPercent}% to pass. Try again.`}
              </Text>
              <View className="mt-5 w-full">
                {passed && quiz.lab && <GradientButton label="CONTINUE TO THE LAB" icon="construct" onPress={() => setStage('lab')} />}
                {passed && !quiz.lab && <GradientButton label="BACK TO QUIZZES" icon="checkmark-circle" onPress={() => router.replace('/quizzes')} />}
                {!passed && <GradientButton label="TRY AGAIN" icon="refresh" onPress={retry} />}
              </View>
            </View>
          </FadeIn>
        </View>
      </ScrollView>
    );
  }

  // ---- Lab ----
  return (
    <ScrollView className="flex-1 bg-page dark:bg-page-dk" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
      <GradientHeader eyebrow="Part 2" title="Hands-on lab" subtitle="Build the network step by step. Each step unlocks after the one before it.">
        <BackPill />
      </GradientHeader>
      <View className="-mt-7 px-4">
        <LabChallenge onComplete={() => mark(doneKey)} />
        {data[doneKey] && (
          <View className="mt-4 rounded-3xl border border-line bg-card p-5 dark:border-line-dk dark:bg-card-dk">
            <Text className="mb-4 text-center text-[15px] font-bold text-ok dark:text-ok-dk">Quiz complete! Your progress has been updated.</Text>
            <GradientButton label="BACK TO QUIZZES" icon="checkmark-circle" onPress={() => router.replace('/quizzes')} />
          </View>
        )}
      </View>
    </ScrollView>
  );
}
