import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/api';
import { checkEditAccount } from '@/lib/AccountValidator';
import type { AccountChanges } from '@/types';
import { Card } from '@/components/Layout';
import Field, { PrimaryButton, SecondaryButton } from '@/components/Field';
import AvatarPicker from '@/components/AvatarPicker';

export default function EditAccountScreen() {
  const { user, updateAccount } = useAuth();
  const navigate = useNavigate();
  
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/portfolio';

  const [username, setUsername] = useState(user!.username);
  const [sharing, setSharing] = useState(user!.isSharingPortfolio);
  const [avatar, setAvatar] = useState<File | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [serverError, setServerError] = useState<{ field?: string; message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const errors = checkEditAccount({ username, currentPassword, newPassword, confirm, avatar });
  const ready = Object.keys(errors).length === 0;
  const show = (f: string) => errors[f] ?? (serverError?.field === f ? serverError.message : undefined);
  const back = () => navigate(from, { replace: true });

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ready) return;
    const changes: AccountChanges = {};
    if (username.trim() !== user!.username) changes.username = username.trim();
    if (sharing !== user!.isSharingPortfolio) changes.isSharingPortfolio = sharing;
    if (avatar) changes.avatar = avatar;
    if (newPassword) { changes.currentPassword = currentPassword; changes.newPassword = newPassword; }
    if (Object.keys(changes).length === 0) return back();   // nothing changed

    setBusy(true);
    setServerError(null);
    try {
      await updateAccount(changes);
      back();
    } catch (err) {
      const field = err instanceof ApiError && newPassword ? 'currentPassword' : undefined;
      setServerError({ field, message: err instanceof Error ? err.message : 'Could not save.' });
      setBusy(false);
    }
  }

  return (
    <div className="max-w-md mx-auto">
      <Card title="Edit Account">
        <form onSubmit={submit} noValidate>
          <AvatarPicker username={username} currentUrl={user!.avatarUrl} file={avatar} onChange={setAvatar} error={show('avatar')} />
          <Field label="Email" value={user!.email} disabled />
          <Field label="User name" value={username} onChange={e => setUsername(e.target.value)} error={show('username')} />

          <label className="flex items-center gap-2 mb-6">
            <input type="checkbox" checked={sharing} onChange={e => setSharing(e.target.checked)} />
            <span>Share my portfolio <span className="text-gray-500 text-sm">(others see my return and holdings, and I appear ranked on the leaderboard)</span></span>
          </label>

          <h3 className="font-semibold mb-2">Change password <span className="font-normal text-gray-500 text-sm">(leave blank to keep it)</span></h3>
          <Field label="Current password" type="password" autoComplete="current-password" value={currentPassword}
            onChange={e => { setCurrentPassword(e.target.value); if (serverError?.field === 'currentPassword') setServerError(null); }}
            error={show('currentPassword')} />
          <Field label="New password" type="password" autoComplete="new-password" value={newPassword}
            onChange={e => setNewPassword(e.target.value)} error={newPassword ? show('newPassword') : undefined} />
          <Field label="Confirm new password" type="password" autoComplete="new-password" value={confirm}
            onChange={e => setConfirm(e.target.value)} error={newPassword ? show('confirm') : undefined} />

          {serverError && !serverError.field && <p role="alert" className="mb-4 text-loss">{serverError.message}</p>}
          <div className="flex justify-end gap-3">
            <SecondaryButton onClick={back}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={!ready || busy}>{busy ? 'Saving…' : 'Complete'}</PrimaryButton>
          </div>
        </form>
      </Card>
    </div>
  );
}