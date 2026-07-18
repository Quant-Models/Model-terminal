import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { AppState } from '../types';

export const useStore = create<AppState>()(
  subscribeWithSelector((set) => ({
    activeResult: null,
    setActiveResult: (activeResult) => set({ activeResult }),
  }))
);
