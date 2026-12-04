// Edit Account Screen (2.3) + Share Portfolio checkbox (2.31). Logged-in only (RequireAuth).
// Email can't change. New password needs the current one. Complete / Cancel go back where you came from.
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
  // the title bar menu sends { from: current page }
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/portfolio';

  // TODO 1: state starting from user!: username, sharing (isSharingPortfolio), avatar, currentPassword, newPassword, confirm
  // TODO 2: errors = checkEditAccount({...}); Complete disabled while there are errors
  //         (a WRONG current password can't be checked here — only the server knows)
  // TODO 3: submit: build AccountChanges with ONLY what changed -> await updateAccount(changes) -> navigate(from, { replace: true })
  //         catch: show err.message (at Current password if it was a password change)
  // TODO 4: Cancel -> navigate(from, { replace: true })
  // TODO 5: draw: Email (disabled), User name, AvatarPicker, Share checkbox, 3 password Fields, Cancel + Complete
  return <Card title="Edit Account"><p>TODO {user?.email}</p></Card>;
}