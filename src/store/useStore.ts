import { create } from 'zustand';
import { AppState } from '../types';

export const useStore = create<AppState>((set) => ({
  activeResult: null,
  setActiveResult: (activeResult) => set({ activeResult }),
}));
