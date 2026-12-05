import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { TYPE_LABEL, correctText } from '../lib/exam';
import { questionById } from '../data/questionBank';

// items = [{ id, picked, ok }]. Shows the question, the student's answer and the explanation.
export default function ExamReview({ items }) {
  return (
    <View>
      {items.map((it, n) => {
        const q = questionById(it.id);
        if (!q) return null;
        return (
          <View key={it.id} className="mb-3 rounded-3xl border border-line bg-card p-4 dark:border-line-dk dark:bg-card-dk">
            <View className="mb-2 flex-row items-center justify-between">
              <Text className="text-[11px] font-bold uppercase tracking-[1.5px] text-muted">
                {n + 1}. {TYPE_LABEL[q.type]}
              </Text>
              <Ionicons name={it.ok ? 'checkmark-circle' : 'close-circle'} size={20} color={it.ok ? '#10b981' : '#ef4444'} />
            </View>
            <Text className="mb-3 text-[15px] font-bold leading-[22px] text-ink dark:text-ink-dk">{q.q}</Text>
            <Text className="text-[13px] text-muted">Your answer</Text>
            <Text className={`mb-2 text-[14px] font-semibold ${it.ok ? 'text-ok dark:text-ok-dk' : 'text-danger dark:text-danger-dk'}`}>
              {it.picked || 'No answer'}
            </Text>
            {!it.ok && (
              <>
                <Text className="text-[13px] text-muted">Correct answer</Text>
                <Text className="mb-2 text-[14px] font-semibold text-ok dark:text-ok-dk">{correctText(q)}</Text>
              </>
            )}
            <View className="rounded-xl bg-page p-3 dark:bg-page-dk">
              <Text className="text-[13px] leading-5 text-ink dark:text-ink-dk">{q.explain}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}
