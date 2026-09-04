import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { login as apiLogin, signUp as apiSignUp, logout as apiLogout, setAuthToken } from '../lib/api.js';

interface User {
  id: string;
  email: string;
  name?: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  error: string | null;

  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, name?: string) => Promise<void>;
  logout: () => Promise<void>;
  restore: () => void;
  clearError: () => void;
}

const STORAGE_KEY = 'mt_auth';

export const useAuthStore = create<AuthState>()(
  subscribeWithSelector((set) => ({
    user: null,
    token: null,
    isLoading: false,
    error: null,

    login: async (email, password) => {
      set({ isLoading: true, error: null });
      try {
        const { user, token } = await apiLogin(email, password);
        setAuthToken(token);
        set({ user: user as User, token, isLoading: false });
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ user, token }));
      } catch (err) {
        set({ error: (err as Error).message, isLoading: false });
      }
    },

    signup: async (email, password, name) => {
      set({ isLoading: true, error: null });
      try {
        const { user, token } = await apiSignUp(email, password, name);
        setAuthToken(token);
        set({ user: user as User, token, isLoading: false });
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ user, token }));
      } catch (err) {
        set({ error: (err as Error).message, isLoading: false });
      }
    },

    logout: async () => {
      try {
        await apiLogout();
      } finally {
        setAuthToken(null);
        set({ user: null, token: null });
        localStorage.removeItem(STORAGE_KEY);
      }
    },

    restore: () => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const { user, token } = JSON.parse(raw);
        if (user && token) {
          setAuthToken(token);
          set({ user, token });
        }
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
    },

    clearError: () => set({ error: null }),
  })),
);
