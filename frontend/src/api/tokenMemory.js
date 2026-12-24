// In-memory storage for short-lived JWT access token (never persisted in localStorage)
let inMemoryAccessToken = null;
let inFlightRefreshPromise = null;

export const getAccessToken = () => inMemoryAccessToken;

export const setAccessToken = (token) => {
  inMemoryAccessToken = token || null;
};

export const clearAccessToken = () => {
  inMemoryAccessToken = null;
};

export const getInFlightRefresh = () => inFlightRefreshPromise;

export const setInFlightRefresh = (promise) => {
  inFlightRefreshPromise = promise;
};
