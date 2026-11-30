// Who is logged in, shared with every component (OBSERVER pattern: every component that calls
// useAuth() re-renders when the user logs in / out / edits their account).
// The login cookie is httpOnly (JavaScript can't read it), so on start-up we ASK the server: api.getMe().
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from '@/api';
import type { AccountChanges, UserDTO } from '@/types';

interface AuthState {
  user: UserDTO | null;      // null = guest
  loading: boolean;          // true until the first getMe() answers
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

  // TODO 1: refresh(): setUser(await api.getMe()); if it throws -> setUser(null)
  // TODO 2: useEffect on start-up: refresh(), then setLoading(false)   (runs once: deps [])
  useEffect(() => { setLoading(false); }, []);

  const value: AuthState = {
    user,
    loading,
    // TODO 3: login    -> setUser(await api.login(email, password))
    // TODO 4: register -> await api.register(...)   (2.1: does NOT log in, so don't setUser)
    // TODO 5: logout   -> await api.logout(); setUser(null)
    // TODO 6: updateAccount -> setUser(await api.updateAccount(changes))
    async login() { throw new Error('TODO: login'); },
    async register() { throw new Error('TODO: register'); },
    async logout() { /* TODO */ },
    async updateAccount() { throw new Error('TODO: updateAccount'); },
    async refresh() { /* TODO */ },
  };
  void api; void setUser;   // remove this line once you use them
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}