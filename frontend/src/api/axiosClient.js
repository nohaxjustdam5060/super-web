import axios from 'axios';
import {
  getAccessToken,
  setAccessToken,
  clearAccessToken,
  getInFlightRefresh,
  setInFlightRefresh
} from './tokenMemory';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const axiosClient = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    'X-Client-Source': 'superlaptop-web'
  }
});

// Shared single-flight refresh helper using HttpOnly cookie (with one-time legacy localStorage migration)
export const refreshSessionToken = async () => {
  const existing = getInFlightRefresh();
  if (existing) return existing;

  const refreshPromise = (async () => {
    try {
      const legacyRefreshToken = localStorage.getItem('super_refresh_token');
      const payload = legacyRefreshToken ? { refreshToken: legacyRefreshToken } : {};

      const res = await axios.post(`${API_URL}/auth/refresh-token`, payload, {
        withCredentials: true,
        headers: {
          'Content-Type': 'application/json',
          'X-Client-Source': 'superlaptop-web'
        }
      });

      // Clean up any legacy tokens from localStorage
      localStorage.removeItem('super_access_token');
      localStorage.removeItem('super_refresh_token');

      if (res.data?.success && res.data.accessToken) {
        setAccessToken(res.data.accessToken);
        if (res.data.user) {
          localStorage.setItem('super_user', JSON.stringify(res.data.user));
        }
        return { success: true, accessToken: res.data.accessToken, user: res.data.user || null };
      }
      return { success: false };
    } catch (err) {
      clearAccessToken();
      localStorage.removeItem('super_access_token');
      localStorage.removeItem('super_refresh_token');
      localStorage.removeItem('super_user');
      return { success: false };
    } finally {
      setInFlightRefresh(null);
    }
  })();

  setInFlightRefresh(refreshPromise);
  return refreshPromise;
};

const SKIP_AUTH_REFRESH_URLS = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh-token',
  '/auth/logout',
  '/auth/forgot-password',
  '/auth/reset-password'
];

// Request Interceptor: Attach in-memory JWT Token & Client Identity
axiosClient.interceptors.request.use(
  async (config) => {
    config.headers['X-Client-Source'] = 'superlaptop-web';

    // If an initial/background refresh is in flight, wait for it so authenticated calls carry the fresh token
    const url = config.url || '';
    const isAuthEndpoint = SKIP_AUTH_REFRESH_URLS.some((p) => url.includes(p));
    if (!isAuthEndpoint && !getAccessToken() && getInFlightRefresh()) {
      await getInFlightRefresh();
    }

    const token = getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Auto Refresh Token handling via HttpOnly Cookie
axiosClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const url = originalRequest?.url || '';
    const isAuthEndpoint = SKIP_AUTH_REFRESH_URLS.some((p) => url.includes(p));

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;
      const result = await refreshSessionToken();
      if (result.success && result.accessToken) {
        originalRequest.headers.Authorization = `Bearer ${result.accessToken}`;
        return axiosClient(originalRequest);
      }

      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default axiosClient;
