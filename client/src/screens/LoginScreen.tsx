// Login Screen (2.2). Success -> Portfolio (or back to the page that sent a guest here).
// Wrong email OR wrong password -> the SAME message (never reveal which emails exist).
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { useAuth } from '@/context/AuthContext';
import { checkLogin } from '@/lib/AccountValidator';
import { Card } from '@/components/Layout';
import Field, { PrimaryButton } from '@/components/Field';

export default function LoginScreen() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  // RequireAuth sends { from }, Create Account sends { registered: email }
  const state = useLocation().state as { from?: string; registered?: string } | null;

  // TODO 1: state: email (start with state?.registered ?? ''), password, error, busy
  // TODO 2: already logged in -> return <Navigate to="/portfolio" replace />
  // TODO 3: ready = no errors from checkLogin({ email, password })   -> Log In button disabled when !ready
  // TODO 4: submit(e: FormEvent):
  //           e.preventDefault()
  //           try   { await login(email.trim(), password); navigate(state?.from ?? '/portfolio', { replace: true }) }
  //           catch { show err.message under the form }
  // TODO 5: draw: Card "Log In", green "Account created" note if state?.registered,
  //         <Field label="Email"/>, <Field label="Password" type="password"/>, error, button, link to /register
  return <Card title="Log In"><p>TODO</p></Card>;
}