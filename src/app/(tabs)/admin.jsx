import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import { FadeIn, GradientButton, GradientHeader, ProgressBar } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import {
  ADMIN_ACTIONS,
  LEVEL_INFO,
  classCsv,
  describeLog,
  getSnapshot,
  loadSnapshot,
  nameOf,
  overview,
  studentRow,
  studentsOf,
  suspicious,
  timeAgo,
} from '../../lib/adminData';
import { dayKeyAgo } from '../../lib/adminData';
import { LEVEL_ORDER } from '../../lib/exam';
import { useTheme } from '../../theme';

const TABS = [
  ['overview', 'Overview'],
  ['users', 'Users'],
  ['activity', 'Activity'],
  ['audit', 'Audit'],
];
const FILTERS = [
  ['all', 'All'],
  ['active', 'Active'],
  ['idle', 'Idle 7d+'],
  ['off', 'Deactivated'],
];

const Card = ({ children, className = '' }) => (
  <View className={`mb-3 rounded-3xl border border-line bg-card p-5 dark:border-line-dk dark:bg-card-dk ${className}`}>{children}</View>
);
const Heading = ({ children }) => <Text className="mb-3 text-xs font-bold uppercase tracking-[2px] text-muted">{children}</Text>;
const Tile = ({ value, label, color = '#6a5ae0' }) => (
  <View className="mb-3 w-[48.5%] rounded-2xl border border-line bg-card p-4 dark:border-line-dk dark:bg-card-dk">
    <Text className="text-[26px] font-extrabold" style={{ color }}>{value}</Text>
    <Text className="text-xs text-muted">{label}</Text>
  </View>
);
const Empty = ({ text }) => <Text className="text-[13px] text-muted">{text}</Text>;

async function exportCsv(csv) {
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ping-class-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  } else {
    await Share.share({ title: 'Ping! class report', message: csv });
  }
}

export default function AdminScreen() {
  useTheme();
  const { user, isCloud } = useAuth();
  const [tab, setTab] = useState('overview');
  const [snap, setSnap] = useState(getSnapshot());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setSnap(await loadSnapshot());
    } catch (e) {
      const denied = String(e?.code ?? e?.message ?? '').includes('permission');
      setError(
        denied
          ? 'Access denied. Your account needs role "admin" and your email must be in the admin allowlist (see SETUP.md).'
          : 'Could not load the dashboard. Check your connection and try again.'
      );
    }
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (user?.role !== 'admin') return;
      const c = getSnapshot();
      if (!c || Date.now() - c.loadedAt > 60000) load();
      else setSnap(c);
    }, [user?.id, load])
  );

  if (user?.role !== 'admin')
    return (
      <View className="flex-1 items-center justify-center bg-page p-8 dark:bg-page-dk">
        <Ionicons name="lock-closed" size={40} color="#8a96a3" />
        <Text className="mt-3 text-base font-bold text-ink dark:text-ink-dk">Admins only</Text>
      </View>
    );

  const ov = snap ? overview(snap) : null;
  const flagged = snap ? suspicious(snap) : [];

  // ---------- users tab data ----------
  const rows = snap ? studentsOf(snap).map((u) => studentRow(snap, u)) : [];
  const week = dayKeyAgo(7);
  const shown = rows
    .filter((r) => {
      const t = q.trim().toLowerCase();
      if (t && ![r.user.name, r.user.email, r.user.studentNumber, r.user.section].some((x) => String(x ?? '').toLowerCase().includes(t))) return false;
      if (filter === 'active') return r.user.active;
      if (filter === 'off') return !r.user.active;
      if (filter === 'idle') return !r.lastDay || r.lastDay < week;
      return true;
    })
    .sort((a, b) => a.user.name.localeCompare(b.user.name));

  return (
    <ScrollView className="flex-1 bg-page dark:bg-page-dk" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 28 }} keyboardShouldPersistTaps="handled">
      <GradientHeader
        eyebrow="Instructor and developers"
        title="Admin"
        subtitle={snap ? `Updated ${timeAgo(snap.loadedAt)}` : 'Monitor learning and activity'}
        right={
          <Pressable onPress={load} disabled={loading} className="h-11 w-11 items-center justify-center rounded-full bg-white/20 active:scale-90">
            <Ionicons name={loading ? 'hourglass' : 'refresh'} size={20} color="#fff" />
          </Pressable>
        }
      >
        <View className="mt-4 flex-row rounded-2xl bg-white/15 p-1">
          {TABS.map(([k, label]) => (
            <Pressable key={k} onPress={() => setTab(k)} className={`flex-1 items-center rounded-xl py-2 ${tab === k ? 'bg-white' : ''}`}>
              <Text className={`text-[12px] font-bold ${tab === k ? 'text-[#6a5ae0]' : 'text-white'}`}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </GradientHeader>

      <View className="-mt-7 px-4">
        {!!error && (
          <Card>
            <View className="flex-row items-start gap-2">
              <Ionicons name="alert-circle" size={18} color="#ef4444" />
              <Text className="flex-1 text-[13px] leading-5 text-danger dark:text-danger-dk">{error}</Text>
            </View>
          </Card>
        )}
        {!snap && !error && <Card><Empty text={loading ? 'Loading the dashboard...' : 'No data yet.'} /></Card>}
        {!isCloud && snap && (
          <Card><Text className="text-xs leading-4 text-muted">Local mode: this only shows students who registered on this device. Turn on Firebase to see everyone.</Text></Card>
        )}

        {/* ================= OVERVIEW ================= */}
        {snap && ov && tab === 'overview' && (
          <FadeIn>
            <View className="flex-row flex-wrap justify-between">
              <Tile value={ov.total} label="Students" />
              <Tile value={ov.dau} label="Active today" color="#10b981" />
              <Tile value={ov.wau} label="Active this week" color="#10b981" />
              <Tile value={ov.mau} label="Active this month" color="#10b981" />
              <Tile value={ov.avgScore === null ? '--' : `${ov.avgScore}%`} label="Average exam score" color="#f59e0b" />
              <Tile value={ov.attempts} label="Exam attempts" color="#f59e0b" />
              <Tile value={ov.passRate === null ? '--' : `${ov.passRate}%`} label="Exam pass rate" color="#f59e0b" />
              <Tile value={`${ov.modulesCompleted}/${ov.modulesPossible}`} label="Modules completed" color="#3b82f6" />
              <Tile value={ov.packetsCompleted} label="Packets completed" color="#3b82f6" />
              <Tile value={ov.avgXp ?? '--'} label="Average XP" color="#ec4899" />
            </View>

            <Card>
              <Heading>Exam results by quiz</Heading>
              {ov.perQuiz.map(({ quiz, levels }) => (
                <View key={quiz.id} className="mb-3">
                  <Text className="mb-1.5 text-[13px] font-bold text-ink dark:text-ink-dk">Quiz {quiz.id}: {quiz.title.replace(/^Quiz \d+\s*-\s*/, '')}</Text>
                  {levels.map((l) => (
                    <View key={l.level} className="mb-1 flex-row items-center gap-2">
                      <Text className="w-[88px] text-[11px] text-muted">{LEVEL_INFO[l.level].label}</Text>
                      <View className="flex-1"><ProgressBar value={l.avg ?? 0} color={LEVEL_INFO[l.level].color} height={6} /></View>
                      <Text className="w-[78px] text-right text-[11px] text-muted">{l.avg === null ? 'no attempts' : `${l.avg}%  (${l.count})`}</Text>
                    </View>
                  ))}
                </View>
              ))}
            </Card>

            <Card>
              <Heading>Questions many students still miss</Heading>
              {ov.mostMissed.length === 0 && <Empty text="Nothing yet. This fills in as students take exams." />}
              {ov.mostMissed.map((m) => (
                <View key={m.id} className="mb-3">
                  <Text className="text-[14px] font-bold leading-5 text-ink dark:text-ink-dk">{m.q.q}</Text>
                  <Text className="text-xs text-muted">Module {m.id[0]}, {m.q.level}: {m.count} student{m.count === 1 ? '' : 's'} need practice</Text>
                </View>
              ))}
            </Card>

            <Card>
              <Heading>Laboratory</Heading>
              <View className="flex-row justify-between">
                {[
                  [ov.lab.projects, 'Projects saved'],
                  [ov.lab.completed, 'Completed'],
                  [ov.lab.ping, 'Sent a ping'],
                ].map(([v, l]) => (
                  <View key={l} className="flex-1 items-center">
                    <Text className="text-[22px] font-extrabold text-[#0ea5e9]">{v}</Text>
                    <Text className="text-[11px] text-muted">{l}</Text>
                  </View>
                ))}
              </View>
              <Text className="mt-3 text-xs text-muted">Experiments finished: First ping {ov.lab.ex1}, Two networks {ov.lab.ex2}, Fix the network {ov.lab.ex3}</Text>
            </Card>

            <Card>
              <Heading>Top learners by XP</Heading>
              {ov.top.length === 0 && <Empty text="No students yet." />}
              {ov.top.map((r, i) => (
                <Pressable key={r.user.id} onPress={() => router.push({ pathname: '/admin-user/[id]', params: { id: r.user.id } })} className="mb-2 flex-row items-center gap-3 active:opacity-70">
                  <Text className="w-5 text-[14px] font-extrabold text-muted">{i + 1}</Text>
                  <Text className="flex-1 text-[14px] font-semibold text-ink dark:text-ink-dk" numberOfLines={1}>{r.user.name}</Text>
                  <Text className="text-[12px] text-muted">Lv {r.level}  -  {r.xp} XP</Text>
                </Pressable>
              ))}
            </Card>

            {flagged.length > 0 && (
              <Pressable onPress={() => setTab('activity')} className="mb-3 flex-row items-center gap-3 rounded-3xl bg-amber-500/12 p-4 active:opacity-80">
                <Ionicons name="warning" size={22} color="#f59e0b" />
                <Text className="flex-1 text-[13px] font-semibold text-ink dark:text-ink-dk">{flagged.length} account{flagged.length === 1 ? '' : 's'} with unusual activity. Tap to review.</Text>
              </Pressable>
            )}

            <GradientButton label="EXPORT CLASS REPORT (CSV)" icon="download" onPress={() => exportCsv(classCsv(snap))} />
          </FadeIn>
        )}

        {/* ================= USERS ================= */}
        {snap && tab === 'users' && (
          <FadeIn>
            <View className="mb-3 flex-row items-center rounded-2xl border border-line bg-card px-3.5 dark:border-line-dk dark:bg-card-dk">
              <Ionicons name="search" size={18} color="#8a96a3" />
              <TextInput value={q} onChangeText={setQ} placeholder="Search name, email, student number, section" placeholderTextColor="#9aa4b2" autoCapitalize="none" className="flex-1 px-2 py-3 text-[14px] text-ink dark:text-ink-dk" />
              {!!q && <Pressable onPress={() => setQ('')} hitSlop={8}><Ionicons name="close-circle" size={18} color="#8a96a3" /></Pressable>}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3">
              {FILTERS.map(([k, label]) => (
                <Pressable key={k} onPress={() => setFilter(k)} className={`mr-2 rounded-full px-4 py-2 ${filter === k ? 'bg-[#6a5ae0]' : 'bg-line dark:bg-line-dk'}`}>
                  <Text className={`text-[12px] font-bold ${filter === k ? 'text-white' : 'text-muted'}`}>{label}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Text className="mb-2 text-xs text-muted">{shown.length} of {rows.length} students</Text>
            {shown.length === 0 && <Card><Empty text="No students match." /></Card>}
            {shown.map((r) => (
              <Pressable key={r.user.id} onPress={() => router.push({ pathname: '/admin-user/[id]', params: { id: r.user.id } })} className={`mb-2.5 rounded-2xl border border-line bg-card p-4 active:scale-[0.98] dark:border-line-dk dark:bg-card-dk ${r.user.active ? '' : 'opacity-60'}`}>
                <View className="flex-row items-center gap-3">
                  <View className="h-11 w-11 items-center justify-center rounded-full bg-[#6a5ae0]/15">
                    <Text className="text-[16px] font-extrabold text-[#6a5ae0]">{r.user.name.charAt(0).toUpperCase()}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[15px] font-bold text-ink dark:text-ink-dk" numberOfLines={1}>{r.user.name}</Text>
                    <Text className="text-xs text-muted" numberOfLines={1}>{r.user.email || `@${r.user.username}`}</Text>
                    <Text className="text-xs text-muted">{[r.user.section, r.user.studentNumber && `ID ${r.user.studentNumber}`].filter(Boolean).join('  -  ') || 'No section yet'}</Text>
                  </View>
                  <View className="items-end">
                    {!r.user.active && <Text className="text-[10px] font-bold text-danger dark:text-danger-dk">DEACTIVATED</Text>}
                    <Text className="text-[12px] font-bold text-[#6a5ae0]">Lv {r.level}</Text>
                    <Text className="text-[11px] text-muted">{r.xp} XP</Text>
                  </View>
                </View>
                <Text className="mt-2 text-[11px] text-muted">
                  {r.modules}/5 modules  -  {r.packets} packets  -  {r.attempts} exams{r.avgScore === null ? '' : ` (${r.avgScore}% avg)`}  -  last login {timeAgo(r.user.lastLogin)}
                </Text>
              </Pressable>
            ))}
          </FadeIn>
        )}

        {/* ================= ACTIVITY / SYSTEM MONITORING ================= */}
        {snap && ov && tab === 'activity' && (
          <FadeIn>
            <Card>
              <Heading>Needs a look</Heading>
              {flagged.length === 0 && <Empty text="No unusual activity found." />}
              {flagged.map((f) => (
                <Pressable key={f.user.id} onPress={() => router.push({ pathname: '/admin-user/[id]', params: { id: f.user.id } })} className="mb-3 active:opacity-70">
                  <View className="flex-row items-center gap-2">
                    <Ionicons name="warning" size={16} color="#f59e0b" />
                    <Text className="text-[14px] font-bold text-ink dark:text-ink-dk">{f.user.name}</Text>
                  </View>
                  {f.reasons.map((r) => <Text key={r} className="ml-6 text-[12px] text-muted">{r}</Text>)}
                </Pressable>
              ))}
              <Text className="mt-1 text-[11px] text-muted">These are signals only. Many attempts can also mean a student is practicing hard.</Text>
            </Card>

            <Card>
              <Heading>Last 7 days</Heading>
              {ov.byType.length === 0 && <Empty text="No activity recorded yet." />}
              {ov.byType.map(([type, n]) => (
                <View key={type} className="mb-2 flex-row items-center gap-2">
                  <Text className="w-[110px] text-[12px] text-ink dark:text-ink-dk" numberOfLines={1}>{type.replace(/_/g, ' ')}</Text>
                  <View className="flex-1"><ProgressBar value={(n / ov.byType[0][1]) * 100} color="#6a5ae0" height={6} /></View>
                  <Text className="w-8 text-right text-[12px] font-bold text-ink dark:text-ink-dk">{n}</Text>
                </View>
              ))}
            </Card>

            <Card>
              <Heading>Failed operations</Heading>
              {snap.logs.filter((l) => l.type === 'error').length === 0 && <Empty text="No errors reported." />}
              {snap.logs.filter((l) => l.type === 'error').slice(0, 8).map((l) => (
                <View key={l.id} className="mb-2">
                  <Text className="text-[13px] text-danger dark:text-danger-dk">{describeLog(l)}</Text>
                  <Text className="text-[11px] text-muted">{nameOf(snap, l.uid)}  -  {timeAgo(l.createdAt)}</Text>
                </View>
              ))}
            </Card>

            <Card>
              <Heading>Recent sign-ins</Heading>
              {snap.logs.filter((l) => l.type === 'login').length === 0 && <Empty text="No sign-ins recorded yet." />}
              {snap.logs.filter((l) => l.type === 'login').slice(0, 8).map((l) => (
                <View key={l.id} className="mb-1.5 flex-row justify-between">
                  <Text className="flex-1 text-[13px] text-ink dark:text-ink-dk" numberOfLines={1}>{nameOf(snap, l.uid)}</Text>
                  <Text className="text-[12px] text-muted">{timeAgo(l.createdAt)}</Text>
                </View>
              ))}
            </Card>

            <Card>
              <Heading>Recent activity</Heading>
              {snap.logs.slice(0, 25).map((l) => (
                <View key={l.id} className="mb-2.5">
                  <Text className="text-[13px] text-ink dark:text-ink-dk">{describeLog(l)}</Text>
                  <Text className="text-[11px] text-muted">{nameOf(snap, l.uid)}  -  {timeAgo(l.createdAt)}</Text>
                </View>
              ))}
              {snap.logs.length === 0 && <Empty text="Nothing yet." />}
            </Card>

            <Card>
              <Heading>Database summary</Heading>
              {Object.entries(ov.counts).map(([k, v]) => (
                <View key={k} className="mb-1 flex-row justify-between">
                  <Text className="text-[13px] text-ink dark:text-ink-dk">{k}</Text>
                  <Text className="text-[13px] font-bold text-ink dark:text-ink-dk">{v}</Text>
                </View>
              ))}
              <Text className="mt-2 text-[11px] text-muted">The dashboard loads the newest 500 exam results and 400 activity records to keep Firestore reads low.</Text>
            </Card>
          </FadeIn>
        )}

        {/* ================= AUDIT LOG ================= */}
        {snap && tab === 'audit' && (
          <FadeIn>
            <Card>
              <Heading>Admin audit log</Heading>
              {snap.adminLogs.length === 0 && <Empty text="No admin actions recorded yet." />}
              {snap.adminLogs.map((l) => (
                <View key={l.id} className="mb-3">
                  <Text className="text-[14px] font-bold text-ink dark:text-ink-dk">{ADMIN_ACTIONS[l.action] ?? l.action}</Text>
                  <Text className="text-xs text-muted">
                    {l.target ? `${nameOf(snap, l.target)}  -  ` : ''}by {l.adminEmail || 'admin'}  -  {timeAgo(l.createdAt)}
                  </Text>
                  {!!l.meta?.section && <Text className="text-xs text-muted">New section: {l.meta.section}</Text>}
                </View>
              ))}
              <Text className="mt-1 text-[11px] text-muted">Audit entries cannot be edited or deleted.</Text>
            </Card>
          </FadeIn>
        )}
      </View>
    </ScrollView>
  );
}
