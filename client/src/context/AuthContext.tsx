import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from '@/api';
import type { AccountChanges, UserDTO } from '@/types';

interface AuthState {
  user: UserDTO | null;
  loading: boolean;
  login(email: string, password: string): Promise<void>;
  register(email: string, username: string, password: string, avatar?: File): Promise<void>;
  logout(): Promise<void>;
  updateAccount(changes: AccountChanges): Promise<void>;
  refresh(): Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getMe()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const value: AuthState = {
    user,
    loading,
    async refresh() {try { setUser(await api.getMe()); } catch { setUser(null); }},
    async login(email: string, password: string) { setUser(await api.login(email, password)); },
    async register(email: string, username: string, password: string, avatar?: File) { await api.register(email, username, password, avatar); },
    async logout() { await api.logout(); setUser(null); },
    async updateAccount(changes: AccountChanges) { setUser(await api.updateAccount(changes)); },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}