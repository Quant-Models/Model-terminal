import { nowISO } from '../utils';

export interface ActiveModelSlice {
  activeModelId: string;
  setActiveModel: (modelId: string) => void;
}

export const createActiveModelSlice = (set: any): ActiveModelSlice => ({
  activeModelId: '',

  setActiveModel: (modelId) => {
    set({ activeModelId: modelId, lastUpdated: nowISO() });
  },
});
