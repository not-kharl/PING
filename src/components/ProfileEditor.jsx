import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useAuth } from '../lib/auth';
import { colors, useTheme } from '../theme';

export default function ProfileEditor() {
  useTheme();
  const { user, isCloud, updateProfile, changePassword } = useAuth();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [msg, setMsg] = useState({ text: '', ok: false });

  if (!user) return null;
  const show = (text, ok = false) => setMsg({ text, ok });

  const saveProfile = async () => {
    const err = await updateProfile({ name, ...(isCloud ? { email } : {}) });
    err ? show(err) : show('Profile updated.', true);
  };

  const savePassword = async () => {
    if (!current || !next) return show('Fill in both password boxes.');
    const err = await changePassword(current, next);
    if (err) return show(err);
    setCurrent('');
    setNext('');
    show('Password changed.', true);
  };

  return (
    <View className="rounded-md border border-line bg-card p-4 dark:border-line-dk dark:bg-card-dk">
      <Pressable onPress={() => setOpen(!open)}>
        <Text className="text-xs font-bold uppercase tracking-[2px] text-orange">{open ? 'Edit profile  -' : 'Edit profile  +'}</Text>
      </Pressable>
      {open && (
        <View className="mt-3 gap-2.5">
          <Text className="text-xs font-semibold text-muted">Full name</Text>
          <TextInput className="rounded border border-line bg-card px-3 py-2.5 text-ink dark:border-line-dk dark:bg-card-dk dark:text-ink-dk" value={name} onChangeText={setName} />
          {isCloud && (
            <>
              <Text className="text-xs font-semibold text-muted">Email</Text>
              <TextInput
                className="rounded border border-line bg-card px-3 py-2.5 text-ink dark:border-line-dk dark:bg-card-dk dark:text-ink-dk"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
              />
            </>
          )}
          <Pressable className="items-center rounded bg-navy py-[11px] dark:bg-navy-dk" onPress={saveProfile}>
            <Text className="text-xs font-bold tracking-[2px] text-white">SAVE PROFILE</Text>
          </Pressable>

          <Text className="mt-2.5 text-xs font-semibold text-muted">Change password</Text>
          <TextInput className="rounded border border-line bg-card px-3 py-2.5 text-ink dark:border-line-dk dark:bg-card-dk dark:text-ink-dk" placeholder="Current password" placeholderTextColor={colors.muted} secureTextEntry autoCapitalize="none" value={current} onChangeText={setCurrent} />
          <TextInput className="rounded border border-line bg-card px-3 py-2.5 text-ink dark:border-line-dk dark:bg-card-dk dark:text-ink-dk" placeholder="New password (min 6)" placeholderTextColor={colors.muted} secureTextEntry autoCapitalize="none" value={next} onChangeText={setNext} />
          <Pressable className="items-center rounded bg-navy py-[11px] dark:bg-navy-dk" onPress={savePassword}>
            <Text className="text-xs font-bold tracking-[2px] text-white">CHANGE PASSWORD</Text>
          </Pressable>

          {!!msg.text && (
            <Text className={`text-[13px] ${msg.ok ? 'text-ok dark:text-ok-dk' : 'text-danger dark:text-danger-dk'}`}>{msg.text}</Text>
          )}
        </View>
      )}
    </View>
  );
}

