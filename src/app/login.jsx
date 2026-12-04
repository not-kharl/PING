import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FadeIn } from '../components/ui';
import { useAuth } from '../lib/auth';
import { useTheme } from '../theme';

const BRAND = '#6a5ae0'; // accent used for icons, links and the gradient
const GRAD = ['#6a5ae0', '#4f86f7'];
const MAX_W = 480;

// ---------- small building blocks ----------
function Field({ icon, label, optional, right, error, ...input }) {
  const [focus, setFocus] = useState(false);
  return (
    <View className="mb-4">
      <View className="mb-1.5 flex-row items-center gap-1.5">
        <Ionicons name={icon} size={14} color={BRAND} />
        <Text className="text-[13px] font-bold text-ink dark:text-ink-dk">{label}</Text>
        {optional && <Text className="text-xs text-muted">(Opt)</Text>}
      </View>
      <View
        className={`flex-row items-center rounded-2xl border bg-page px-3.5 dark:bg-page-dk ${
          focus ? 'border-[#6a5ae0]' : 'border-line dark:border-line-dk'
        }`}
      >
        <TextInput
          className="flex-1 py-3.5 text-[15px] text-ink dark:text-ink-dk"
          placeholderTextColor="#9aa4b2"
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          {...input}
        />
        {right}
      </View>
    </View>
  );
}

function PasswordField({ label, icon = 'lock-closed', ...rest }) {
  const [show, setShow] = useState(false);
  return (
    <Field
      icon={icon}
      label={label}
      secureTextEntry={!show}
      autoCapitalize="none"
      autoCorrect={false}
      right={
        <Pressable onPress={() => setShow(!show)} hitSlop={10}>
          <Ionicons name={show ? 'eye-off' : 'eye'} size={20} color="#9aa4b2" />
        </Pressable>
      }
      {...rest}
    />
  );
}

function GradientButton({ label, icon, onPress, busy }) {
  return (
    <Pressable onPress={onPress} className="active:scale-[0.97] active:opacity-90" style={{ opacity: busy ? 0.6 : 1 }}>
      <LinearGradient
        colors={GRAD}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{
          borderRadius: 999,
          paddingVertical: 15,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          shadowColor: BRAND,
          shadowOpacity: 0.35,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 6 },
          elevation: 6,
        }}
      >
        <Ionicons name={icon} size={18} color="#fff" />
        <Text className="text-[15px] font-bold tracking-[1.5px] text-white">{busy ? 'PLEASE WAIT...' : label}</Text>
      </LinearGradient>
    </Pressable>
  );
}

function Rule({ ok, text }) {
  return (
    <View className="mr-3 flex-row items-center gap-1">
      <Ionicons name={ok ? 'checkmark-circle' : 'ellipse-outline'} size={14} color={ok ? '#10b981' : '#9aa4b2'} />
      <Text className={`text-xs ${ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted'}`}>{text}</Text>
    </View>
  );
}


// ---------- email verification ----------
function VerifyView({ email }) {
  const insets = useSafeAreaInsets();
  const { checkVerified, resendVerification, cancelVerification } = useAuth();
  const [busy, setBusy] = useState(false);
  const [cool, setCool] = useState(30);
  const [msg, setMsg] = useState({ text: '', ok: false });

  // check automatically every few seconds, so the student can just tap the email link
  useEffect(() => {
    const t = setInterval(() => checkVerified(), 4000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (cool <= 0) return;
    const t = setTimeout(() => setCool((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cool]);

  const check = async () => {
    setBusy(true);
    const res = await checkVerified();
    if (res.error) setMsg({ text: res.error, ok: false });
    else if (!res.verified) setMsg({ text: 'Not verified yet. Open the link in the email first.', ok: false });
    setBusy(false);
  };
  const resend = async () => {
    if (cool > 0) return;
    const res = await resendVerification();
    setMsg({ text: res.error ?? res.message, ok: !res.error });
    setCool(60);
  };

  return (
    <View className="flex-1 items-center bg-page dark:bg-page-dk">
      <View style={{ width: '100%', maxWidth: MAX_W, flex: 1 }}>
        <LinearGradient colors={GRAD} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingTop: insets.top + 40, paddingBottom: 64, alignItems: 'center' }}>
          <View className="h-20 w-20 items-center justify-center rounded-full bg-white/20">
            <Ionicons name="mail-unread" size={38} color="#fff" />
          </View>
        </LinearGradient>
        <View className="-mt-7 flex-1 rounded-t-[32px] bg-card px-6 pt-8 dark:bg-card-dk" style={{ paddingBottom: Math.max(insets.bottom, 20) + 8 }}>
          <Text className="text-center text-[26px] font-extrabold text-ink dark:text-ink-dk">Verify your email</Text>
          <Text className="mt-2 text-center text-sm leading-5 text-muted">We sent a verification link to</Text>
          <Text className="mb-3 text-center text-[15px] font-bold text-ink dark:text-ink-dk">{email}</Text>
          <Text className="mb-6 text-center text-[13px] leading-5 text-muted">
            Open the email, tap the link, then come back here. This screen continues by itself. Check your Spam folder if you can't find it.
          </Text>

          {!!msg.text && (
            <Text className={`mb-4 text-center text-[13px] ${msg.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-danger dark:text-danger-dk'}`}>{msg.text}</Text>
          )}

          <GradientButton busy={busy} onPress={check} label="I'VE VERIFIED MY EMAIL" icon="shield-checkmark" />

          <Pressable onPress={resend} className="mt-6 items-center py-2" disabled={cool > 0}>
            <Text className="text-sm text-muted">
              Didn't get it?{' '}
              <Text className={`font-bold ${cool > 0 ? 'text-muted' : 'text-[#6a5ae0]'}`}>{cool > 0 ? `Resend in ${cool}s` : 'Resend email'}</Text>
            </Text>
          </Pressable>
          <Pressable onPress={cancelVerification} className="items-center py-2">
            <Text className="text-sm text-muted">
              Wrong email? <Text className="font-bold text-[#6a5ae0]">Back</Text>
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

// ---------- screen ----------
export default function Login() {
  useTheme();
  const insets = useSafeAreaInsets();
  const { signIn, signUp, recoverPassword, isCloud, pendingEmail } = useAuth();
  const { mode } = useLocalSearchParams();
  const [register, setRegister] = useState(mode === 'register');

  // sign in
  const [login, setLogin] = useState('');
  const [pass, setPass] = useState('');
  const [remember, setRemember] = useState(true);

  // sign up
  const [f, setF] = useState({
    firstName: '', lastName: '', studentNumber: '', section: '', email: '', password: '', confirm: '',
  });
  const set = (k) => (v) => setF((o) => ({ ...o, [k]: v }));

  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  const rules = {
    len: f.password.length >= 8,
    letter: /[A-Za-z]/.test(f.password),
    num: /\d/.test(f.password),
  };

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    setInfo('');
    const err = register
      ? await signUp(f)
      : await signIn(login, pass, remember);
    if (err) setError(err);
    setBusy(false);
  };

  const forgot = async () => {
    setError('');
    setInfo('');
    if (!isCloud) return setInfo('Please ask your instructor to reset your password.');
    if (!/^\S+@\S+\.\S+$/.test(login.trim())) return setError('Type your email in the box above, then tap Forgot Password.');
    const res = await recoverPassword(login);
    res.error ? setError(res.error) : setInfo(res.message);
  };

  const switchMode = () => {
    setRegister(!register);
    setError('');
    setInfo('');
  };

  if (pendingEmail) return <VerifyView email={pendingEmail} />;

  return (
    <KeyboardAvoidingView className="flex-1 bg-page dark:bg-page-dk" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, alignItems: 'center' }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={{ width: '100%', maxWidth: MAX_W, flex: 1 }}>
          {/* Gradient header */}
          <LinearGradient
            colors={GRAD}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ paddingTop: insets.top + 24, paddingBottom: 56, alignItems: 'center', overflow: 'hidden' }}
          >
            <View className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
            <View className="absolute -bottom-12 -left-12 h-44 w-44 rounded-full bg-white/10" />
            <View className="h-[72px] w-[72px] items-center justify-center rounded-3xl bg-white shadow-lg">
              <View className="h-12 w-12 items-center justify-center rounded-full bg-orange">
                <Ionicons name="wifi" size={24} color="#fff" />
              </View>
            </View>
            <Text className="mt-3 text-[26px] font-extrabold text-white">{register ? 'Join PING' : 'Welcome Back!'}</Text>
            <Text className="mt-1 px-8 text-center text-[13px] text-white/80">
              {register ? 'Create your student account' : 'Log in to continue learning networking'}
            </Text>
          </LinearGradient>

          {/* Form card overlapping the header */}
          <FadeIn style={{ flex: 1, marginTop: -28 }}>
            <View
              className="flex-1 rounded-t-[32px] bg-card px-6 pt-7 dark:bg-card-dk"
              style={{ paddingBottom: Math.max(insets.bottom, 20) + 8 }}
            >
              <Text className="text-[26px] font-extrabold text-ink dark:text-ink-dk">{register ? 'Create Account' : 'Sign In'}</Text>
              <Text className="mb-5 mt-1 text-sm text-muted">
                {register ? 'Fill in the details below to register your student account' : 'Enter your credentials to access your portal'}
              </Text>

              {register ? (
                <>
                  <View className="flex-row gap-3">
                    <View className="flex-1">
                      <Field icon="person" label="First Name" placeholder="First name" value={f.firstName} onChangeText={set('firstName')} />
                    </View>
                    <View className="flex-1">
                      <Field icon="people" label="Last Name" placeholder="Last name" value={f.lastName} onChangeText={set('lastName')} />
                    </View>
                  </View>
                  <Field icon="id-card" label="Student Number" placeholder="Enter your student number" keyboardType="number-pad" value={f.studentNumber} onChangeText={set('studentNumber')} />
                  <Field icon="people-circle" label="Section" placeholder="Example: BSIT 3-7" autoCapitalize="characters" value={f.section} onChangeText={set('section')} />
                  <Field icon="mail" label="CvSU Email" placeholder="name@cvsu.edu.ph" autoCapitalize="none" keyboardType="email-address" autoCorrect={false} value={f.email} onChangeText={set('email')} />
                  <PasswordField label="Password" placeholder="Enter password" value={f.password} onChangeText={set('password')} />
                  <View className="-mt-2 mb-4 flex-row flex-wrap">
                    <Rule ok={rules.len} text="8+ characters" />
                    <Rule ok={rules.letter} text="A letter" />
                    <Rule ok={rules.num} text="A number" />
                  </View>
                  <PasswordField label="Confirm Password" icon="shield-checkmark" placeholder="Confirm password" value={f.confirm} onChangeText={set('confirm')} onSubmitEditing={submit} />
                </>
              ) : (
                <>
                  <Field icon="person" label="CvSU Email" placeholder="name@cvsu.edu.ph" autoCapitalize="none" autoCorrect={false} value={login} onChangeText={setLogin} />
                  <PasswordField label="Password" placeholder="Enter password" value={pass} onChangeText={setPass} onSubmitEditing={submit} />
                  <View className="mb-5 flex-row items-center justify-between">
                    <Pressable className="flex-row items-center gap-2" onPress={() => setRemember(!remember)}>
                      <View
                        className={`h-5 w-5 items-center justify-center rounded-md border-2 ${
                          remember ? 'border-[#6a5ae0] bg-[#6a5ae0]' : 'border-muted'
                        }`}
                      >
                        {remember && <Ionicons name="checkmark" size={14} color="#fff" />}
                      </View>
                      <Text className="text-sm text-ink dark:text-ink-dk">Remember me</Text>
                    </Pressable>
                    <Pressable onPress={forgot} hitSlop={8}>
                      <Text className="text-sm font-bold text-[#6a5ae0]">Forgot Password?</Text>
                    </Pressable>
                  </View>
                </>
              )}

              {!!error && (
                <View className="mb-4 flex-row items-center gap-2 rounded-2xl bg-red-500/10 p-3">
                  <Ionicons name="alert-circle" size={16} color="#ef4444" />
                  <Text className="flex-1 text-[13px] text-danger dark:text-danger-dk">{error}</Text>
                </View>
              )}
              {!!info && (
                <View className="mb-4 flex-row items-center gap-2 rounded-2xl bg-emerald-500/10 p-3">
                  <Ionicons name="information-circle" size={16} color="#10b981" />
                  <Text className="flex-1 text-[13px] text-emerald-700 dark:text-emerald-400">{info}</Text>
                </View>
              )}

              <GradientButton
                busy={busy}
                onPress={submit}
                label={register ? 'SIGN UP' : 'SIGN IN'}
                icon={register ? 'person-add' : 'log-in'}
              />

              <Pressable onPress={switchMode} className="mt-6 items-center py-2">
                <Text className="text-sm text-muted">
                  {register ? 'Already have an account? ' : "Don't have an account? "}
                  <Text className="font-bold text-[#6a5ae0]">{register ? 'Sign In' : 'Sign Up'}</Text>
                </Text>
              </Pressable>

              {!register && !isCloud && (
                <Text className="mt-2 text-center text-xs text-muted">Demo admin: admin / admin123</Text>
              )}
            </View>
          </FadeIn>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
