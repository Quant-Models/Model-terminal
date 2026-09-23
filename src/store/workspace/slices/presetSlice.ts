import type { ParameterPreset } from '../../../types/workspace';
import { useTriPanelStore } from '../../triPanelStore';
import { genId, nowISO } from '../utils';

export interface PresetSlice {
  parameterPresets: Record<string, ParameterPreset>;
  createPreset: (
    name: string,
    modelId: string,
    parameters: Record<string, number | string | boolean>,
    tags?: string[],
  ) => string;
  deletePreset: (id: string) => void;
  applyPreset: (presetId: string) => void;
  getPresetsForModel: (modelId: string) => ParameterPreset[];
}

export const createPresetSlice = (set: any, get: any): PresetSlice => ({
  parameterPresets: {},

  createPreset: (name, modelId, parameters, tags) => {
    const id = genId();
    const preset: ParameterPreset = {
      id,
      name,
      modelId,
      parameters: { ...parameters },
      tags: tags ?? [],
      createdAt: nowISO(),
    };
    set((s: any) => ({
      parameterPresets: { ...s.parameterPresets, [id]: preset },
      lastUpdated: nowISO(),
    }));
    return id;
  },

  deletePreset: (id) => {
    set((s: any) => {
      const { [id]: _removed, ...rest } = s.parameterPresets;
      return { parameterPresets: rest, lastUpdated: nowISO() };
    });
  },

  applyPreset: (presetId) => {
    const preset = get().parameterPresets[presetId];
    if (!preset) return;
    set({
      activeModelId: preset.modelId,
      lastUpdated: nowISO(),
    });
    useTriPanelStore.getState().setParams(preset.parameters as Record<string, number>);
  },

  getPresetsForModel: (modelId) => {
    return Object.values(get().parameterPresets as Record<string, ParameterPreset>).filter(
      (p) => p.modelId === modelId,
    );
  },
});
