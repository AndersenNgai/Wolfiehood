import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/api';
import { checkRegister } from '@/lib/AccountValidator';
import { Card } from '@/components/Layout';
import Field, { PrimaryButton } from '@/components/Field';
import AvatarPicker from '@/components/AvatarPicker';

export default function RegisterScreen() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [avatar, setAvatar] = useState<File | null>(null);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [serverError, setServerError] = useState<{ field?: string; message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const errors = checkRegister({ email, username, password, confirm, avatar });
  const ready = Object.keys(errors).length === 0;

  const touch = (f: string) => setTouched(t => ({ ...t, [f]: true }));
  const show = (f: string) => (touched[f] || f === 'avatar' ? errors[f] : undefined) ?? (serverError?.field === f ? serverError.message : undefined);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setServerError(null);
    try {
      await register(email.trim(), username.trim(), password, avatar ?? undefined);
      navigate('/login', { state: { registered: email.trim() } });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setServerError({ field: 'email', message: err.message });
      else setServerError({ message: err instanceof Error ? err.message : 'Could not create the account.' });
      setBusy(false);
    }
  }
  return (
    <div className="max-w-md mx-auto">
      <Card title="Create Account">
        <form onSubmit={submit} noValidate>
          <AvatarPicker username={username} currentUrl={null} file={avatar} onChange={setAvatar} error={show('avatar')} />
          <Field label="Email" type="email" autoComplete="email" value={email}
            onChange={e => { setEmail(e.target.value); if (serverError?.field === 'email') setServerError(null); }}
            onBlur={() => touch('email')} error={show('email')} />
          <Field label="User name" autoComplete="nickname" value={username} onChange={e => setUsername(e.target.value)}
            onBlur={() => touch('username')} error={show('username')} />
          <Field label="Password" type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)}
            onBlur={() => touch('password')} error={show('password')} />
          <Field label="Confirm password" type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)}
            onBlur={() => touch('confirm')} error={show('confirm')} />
          {serverError && !serverError.field && <p role="alert" className="mb-4 text-loss">{serverError.message}</p>}
          <PrimaryButton type="submit" disabled={!ready || busy} className="w-full">{busy ? 'Creating…' : 'Create Account'}</PrimaryButton>
        </form>
        <p className="mt-4 text-sm text-center">Already have an account? <Link to="/login" className="text-wolfie font-semibold hover:underline">Log in</Link></p>
      </Card>
    </div>
  );
}