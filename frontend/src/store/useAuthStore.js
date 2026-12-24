import { create } from 'zustand';
import axiosClient, { refreshSessionToken } from '../api/axiosClient';
import { setAccessToken, clearAccessToken } from '../api/tokenMemory';
import { useCartStore } from './useCartStore';

const getStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem('super_user')) || null;
  } catch {
    return null;
  }
};

const initialUser = getStoredUser();

export const useAuthStore = create((set, get) => ({
  user: initialUser,
  accessToken: null,
  isAuthenticated: !!initialUser,
  authInitialized: !initialUser && !localStorage.getItem('super_refresh_token'),
  loading: false,

  initAuth: async () => {
    const hasHint = !!getStoredUser() || !!localStorage.getItem('super_refresh_token');
    // Always purge any legacy tokens from localStorage if no session hint exists
    if (!hasHint) {
      localStorage.removeItem('super_access_token');
      localStorage.removeItem('super_refresh_token');
      set({ authInitialized: true });
      return;
    }

    const result = await refreshSessionToken();
    if (result.success) {
      const hydratedUser = result.user || getStoredUser();
      set({
        user: hydratedUser,
        accessToken: result.accessToken,
        isAuthenticated: true,
        authInitialized: true
      });
    } else {
      clearAccessToken();
      set({
        user: null,
        accessToken: null,
        isAuthenticated: false,
        authInitialized: true
      });
    }
  },

  login: async (email, password) => {
    set({ loading: true });
    try {
      const response = await axiosClient.post('/auth/login', { email, password });
      const { user, accessToken } = response.data;

      // Store accessToken ONLY in memory; refreshToken is managed via HttpOnly cookie
      setAccessToken(accessToken);
      localStorage.removeItem('super_access_token');
      localStorage.removeItem('super_refresh_token');
      localStorage.setItem('super_user', JSON.stringify(user));

      set({ user, accessToken, isAuthenticated: true, authInitialized: true, loading: false });

      // Trigger automatic merge and fresh cart retrieval from backend
      useCartStore.getState().syncWithBackendOnLogin().catch(() => {});

      return { success: true, user };
    } catch (error) {
      set({ loading: false });
      return {
        success: false,
        message: error.response?.data?.message || 'Error al iniciar sesión'
      };
    }
  },

  register: async (name, email, password, phone) => {
    set({ loading: true });
    try {
      const response = await axiosClient.post('/auth/register', { name, email, password, phone });
      const { user, accessToken } = response.data;

      setAccessToken(accessToken);
      localStorage.removeItem('super_access_token');
      localStorage.removeItem('super_refresh_token');
      localStorage.setItem('super_user', JSON.stringify(user));

      set({ user, accessToken, isAuthenticated: true, authInitialized: true, loading: false });

      // Associate anonymous local cart items to this newly created account
      useCartStore.getState().syncWithBackendOnLogin().catch(() => {});

      return { success: true, user };
    } catch (error) {
      set({ loading: false });
      return {
        success: false,
        message: error.response?.data?.errors?.[0] || error.response?.data?.message || 'Error al registrar usuario'
      };
    }
  },

  logout: () => {
    // Revoke refresh token on server & clear HttpOnly cookie (fire-and-forget for instant UI)
    axiosClient.post('/auth/logout').catch(() => {});

    clearAccessToken();
    localStorage.removeItem('super_access_token');
    localStorage.removeItem('super_refresh_token');
    localStorage.removeItem('super_user');
    set({ user: null, accessToken: null, isAuthenticated: false, authInitialized: true });

    // Clean up local browser cart on logout to ensure user privacy and fresh visitor state
    useCartStore.getState().clearCart();
  },

  setUser: (user) => {
    if (user) {
      localStorage.setItem('super_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('super_user');
    }
    set({ user });
  },

  refreshProfile: async () => {
    if (!get().isAuthenticated) return null;
    try {
      const response = await axiosClient.get('/auth/profile');
      if (response.data.success && response.data.user) {
        localStorage.setItem('super_user', JSON.stringify(response.data.user));
        set({ user: response.data.user });
        return response.data.user;
      }
    } catch (error) {
      console.error('[useAuthStore] Error refreshing profile:', error);
    }
    return null;
  }
}));
