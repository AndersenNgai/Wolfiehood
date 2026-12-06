import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { useAuth } from '@/context/AuthContext';
import { checkLogin } from '@/lib/AccountValidator';
import { Card } from '@/components/Layout';
import Field, { PrimaryButton } from '@/components/Field';

export default function LoginScreen() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const state = useLocation().state as { from?: string; registered?: string } | null;

  const [email, setEmail] = useState(state?.registered ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);


  if (user && !busy) return <Navigate to="/portfolio" replace />;
  const ready = Object.keys(checkLogin({ email, password })).length === 0;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      await login(email.trim(), password);
      navigate(state?.from ?? '/portfolio', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Log in failed');
      setBusy(false);
    }
  }

  return (
    <div className="max-w-md mx-auto">
      <Card title="Log In">
        {state?.registered && <p className="mb-4 p-3 rounded bg-green-50 text-gain text-sm">Account created. Log in to start.</p>}
        <form onSubmit={submit} noValidate>
          <Field label="Email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} />
          <Field label="Password" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
          {error && <p role="alert" className="mb-4 text-loss">{error}</p>}
          <PrimaryButton type="submit" disabled={!ready || busy} className="w-full">{busy ? 'Logging in…' : 'Log In'}</PrimaryButton>
        </form>
        <p className="mt-4 text-sm text-center">New here? <Link to="/register" className="text-wolfie font-semibold hover:underline">Create an account</Link></p>
      </Card>
    </div>
  );
}