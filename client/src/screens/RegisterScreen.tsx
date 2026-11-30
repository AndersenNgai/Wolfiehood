// Create Account Screen (2.1). Errors show at each field; Create Account disabled until all proper.
// Success -> Login Screen (creating an account does NOT log you in).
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

  // TODO 1: state: email, username, password, confirm, avatar (File | null), serverError, busy
  // TODO 2: touched: Record<string, boolean> — only show a field's error after the user left it (onBlur)
  // TODO 3: errors = checkRegister({ email, username, password, confirm, avatar });  ready = no errors
  // TODO 4: submit(e):
  //           await register(email.trim(), username.trim(), password, avatar ?? undefined)
  //           navigate('/login', { state: { registered: email.trim() } })
  //           catch: ApiError with status 409 -> show message at the Email field ("already registered")
  // TODO 5: draw: Card "Create Account", 4 Fields (each with error={...}), <AvatarPicker/>, button, link to /login
  return <Card title="Create Account"><p>TODO</p></Card>;
}