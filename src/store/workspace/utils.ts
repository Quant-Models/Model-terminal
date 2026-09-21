export function genId(): string {
  return crypto.randomUUID().slice(0, 8);
}

export function nowISO(): string {
  return new Date().toISOString();
}

export function stripActions(state: {
  version: string;
  activeModelId: string;
  activeScenarioId: string;
  lastUpdated: string;
  favorites: { modelIds: string[] };
  scenarios: Record<string, any>;
  parameterPresets: Record<string, any>;
  recentRuns: any[];
}) {
  return {
    version: state.version,
    activeModelId: state.activeModelId,
    activeScenarioId: state.activeScenarioId,
    lastUpdated: state.lastUpdated,
    favorites: { modelIds: [...state.favorites.modelIds] },
    scenarios: { ...state.scenarios },
    parameterPresets: { ...state.parameterPresets },
    recentRuns: [...state.recentRuns],
  };
}
