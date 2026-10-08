import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { setAuthToken } from '../lib/api.js';

interface User {
  id: string;
  email: string;
  name?: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  restore: () => void;
}

const STORAGE_KEY = 'mt_auth';

// ponytail: headless auth — login/signup/logout UI deleted with #11; re-wire authStore methods only when an auth surface ships (see #5)
export const useAuthStore = create<AuthState>()(
  subscribeWithSelector((set) => ({
    user: null,
    token: null,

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
  })),
);
