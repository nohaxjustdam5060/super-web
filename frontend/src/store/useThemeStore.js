import { create } from 'zustand';
import { normalizeTheme } from '../utils/themes';

const STORAGE_KEY = 'store_theme';

function readInitialTheme() {
  try {
    if (typeof window !== 'undefined') {
      return normalizeTheme(window.localStorage.getItem(STORAGE_KEY));
    }
  } catch {
    // Ignore storage access errors
  }
  return 'default';
}

export const useThemeStore = create((set, get) => ({
  serverTheme: readInitialTheme(),
  previewTheme: null,

  setServerTheme: (theme) => {
    const normalized = normalizeTheme(theme);
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(STORAGE_KEY, normalized);
      }
    } catch {
      // Ignore storage access errors
    }
    set({ serverTheme: normalized });
  },

  setPreviewTheme: (theme) => {
    set({ previewTheme: theme ? normalizeTheme(theme) : null });
  },

  clearPreview: () => set({ previewTheme: null }),

  getEffectiveTheme: () => {
    const { previewTheme, serverTheme } = get();
    return previewTheme || serverTheme || 'default';
  }
}));
