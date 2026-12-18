import axios from 'axios';

const configuredBaseUrl = typeof import.meta.env.VITE_API_BASE_URL === 'string'
  ? import.meta.env.VITE_API_BASE_URL.trim()
  : '';
const isValidConfiguredUrl = /^(https?:\/\/|\/)/i.test(configuredBaseUrl);
const isLocalhostUrl = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(configuredBaseUrl);
const API_BASE_URL = !configuredBaseUrl || !isValidConfiguredUrl || isLocalhostUrl ? '/api' : configuredBaseUrl;

const TOKEN_KEY = 'ecoloop_token';
const USER_KEY = 'ecoloop_user';
const MODE_KEY = 'ecoloop_mode';

function safeSessionGet(key) {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSessionSet(key, val) {
  try {
    if (val === null || val === undefined) {
      window.sessionStorage.removeItem(key);
    } else {
      window.sessionStorage.setItem(key, val);
    }
  } catch {
    // Ignore restricted sessionStorage
  }
}

function safeLocalGet(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeLocalSet(key, val) {
  try {
    if (val === null || val === undefined) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, val);
    }
  } catch {
    // Ignore restricted localStorage
  }
}

/**
 * Tab-isolated session storage with localStorage bootstrap fallback.
 * Opening Citizen, Admin, and Agent in separate browser tabs keeps each tab's session independent.
 */
export function getAuthStorageItem(key) {
  const sessionVal = safeSessionGet(key);
  if (sessionVal !== null) return sessionVal;
  const localVal = safeLocalGet(key);
  if (localVal !== null) {
    safeSessionSet(key, localVal);
  }
  return localVal;
}

export function setAuthStorageSession({ token, user, mode = 'live' }) {
  safeSessionSet(MODE_KEY, mode);
  safeLocalSet(MODE_KEY, mode);

  if (token) {
    safeSessionSet(TOKEN_KEY, token);
    safeLocalSet(TOKEN_KEY, token);
  } else {
    safeSessionSet(TOKEN_KEY, null);
    safeLocalSet(TOKEN_KEY, null);
  }

  if (user) {
    const serialized = JSON.stringify(user);
    safeSessionSet(USER_KEY, serialized);
    safeLocalSet(USER_KEY, serialized);
  } else {
    safeSessionSet(USER_KEY, null);
    safeLocalSet(USER_KEY, null);
  }
}

export function updateAuthStorageUser(user) {
  if (!user) return;
  const serialized = JSON.stringify(user);
  safeSessionSet(USER_KEY, serialized);
  if (safeLocalGet(TOKEN_KEY) === safeSessionGet(TOKEN_KEY)) {
    safeLocalSet(USER_KEY, serialized);
  }
}

export function clearAuthStorageSession() {
  const tabToken = safeSessionGet(TOKEN_KEY);
  safeSessionSet(TOKEN_KEY, null);
  safeSessionSet(USER_KEY, null);
  safeSessionSet(MODE_KEY, 'live');

  if (!tabToken || safeLocalGet(TOKEN_KEY) === tabToken) {
    safeLocalSet(TOKEN_KEY, null);
    safeLocalSet(USER_KEY, null);
    safeLocalSet(MODE_KEY, 'live');
  }
}

const SYNC_CHANNEL_NAME = 'ecoloop-sync';

export function broadcastSync(eventType = 'sync') {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
      ch.postMessage({ type: eventType, ts: Date.now() });
      ch.close();
    }
  } catch {
    // Ignore unsupported BroadcastChannel environments
  }
}

export function subscribeSync(handler) {
  if (typeof BroadcastChannel === 'undefined') return () => {};
  try {
    const ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
    ch.onmessage = (event) => {
      handler(event?.data || { type: 'sync' });
    };
    return () => ch.close();
  } catch {
    return () => {};
  }
}

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = getAuthStorageItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401 && getAuthStorageItem(MODE_KEY) === 'live') {
      clearAuthStorageSession();
    }
    return Promise.reject(error);
  }
);

export default api;
