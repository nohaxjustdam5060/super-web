import { create } from 'zustand';
import axiosClient from '../api/axiosClient';
import { useCartStore } from './useCartStore';

export const useAuthStore = create((set, get) => ({
  user: JSON.parse(localStorage.getItem('super_user')) || null,
  accessToken: localStorage.getItem('super_access_token') || null,
  isAuthenticated: !!localStorage.getItem('super_access_token'),
  loading: false,

  login: async (email, password) => {
    set({ loading: true });
    try {
      const response = await axiosClient.post('/auth/login', { email, password });
      const { user, accessToken, refreshToken } = response.data;

      localStorage.setItem('super_access_token', accessToken);
      localStorage.setItem('super_refresh_token', refreshToken);
      localStorage.setItem('super_user', JSON.stringify(user));

      set({ user, accessToken, isAuthenticated: true, loading: false });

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
      const { user, accessToken, refreshToken } = response.data;

      localStorage.setItem('super_access_token', accessToken);
      localStorage.setItem('super_refresh_token', refreshToken);
      localStorage.setItem('super_user', JSON.stringify(user));

      set({ user, accessToken, isAuthenticated: true, loading: false });

      // Associate anonymous local cart items to this newly created account
      useCartStore.getState().syncWithBackendOnLogin().catch(() => {});

      return { success: true, user };
    } catch (error) {
      set({ loading: false });
      return {
        success: false,
        message: error.response?.data?.message || 'Error al registrar usuario'
      };
    }
  },

  logout: () => {
    localStorage.removeItem('super_access_token');
    localStorage.removeItem('super_refresh_token');
    localStorage.removeItem('super_user');
    set({ user: null, accessToken: null, isAuthenticated: false });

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
