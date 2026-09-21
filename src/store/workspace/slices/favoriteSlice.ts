import { nowISO } from '../utils';

export interface FavoriteSlice {
  favorites: { modelIds: string[] };
  toggleFavorite: (modelId: string) => void;
  reorderFavorites: (orderedIds: string[]) => void;
}

export const createFavoriteSlice = (set: any): FavoriteSlice => ({
  favorites: { modelIds: [] },

  toggleFavorite: (modelId) => {
    set((s: any) => {
      const isFav = s.favorites.modelIds.includes(modelId);
      return {
        favorites: {
          modelIds: isFav
            ? s.favorites.modelIds.filter((id: string) => id !== modelId)
            : [...s.favorites.modelIds, modelId],
        },
        lastUpdated: nowISO(),
      };
    });
  },

  reorderFavorites: (orderedIds) => {
    set((s: any) => ({
      favorites: { modelIds: [...orderedIds] },
      lastUpdated: nowISO(),
    }));
  },
});
