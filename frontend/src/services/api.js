import axios from 'axios';

// In-memory JWT access token store (never persisted to localStorage or sessionStorage)
let inMemoryAccessToken = null;
let refreshPromise = null;

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export function getAccessToken() {
  return inMemoryAccessToken;
}

export function setAccessToken(token) {
  inMemoryAccessToken = token || null;
}

export function clearAccessToken() {
  inMemoryAccessToken = null;
}

export const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest'
  }
});

api.interceptors.request.use((config) => {
  if (inMemoryAccessToken) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  return config;
});

function normalizeAxiosError(error) {
  const status = error?.response?.status || 0;
  const data = error?.response?.data || {};
  const wrapped = new Error(data?.message || error?.message || 'Request failed.');
  wrapped.status = status;
  wrapped.code = data?.code;
  wrapped.data = data;
  return wrapped;
}

export async function refreshSession() {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const { data } = await axios.post(
        `${API_BASE}/api/auth/refresh`,
        {},
        {
          withCredentials: true,
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest'
          }
        }
      );

      if (data?.accessToken && data?.user) {
        setAccessToken(data.accessToken);
        return data.user;
      }
      clearAccessToken();
      return null;
    } catch {
      clearAccessToken();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

const SKIP_REFRESH_PATHS = [
  '/api/auth/login',
  '/api/auth/refresh',
  '/api/auth/logout',
  '/api/auth/register',
  '/api/auth/verify-email',
  '/api/auth/forgot-password',
  '/api/auth/reset-password'
];

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalConfig = error?.config;
    const status = error?.response?.status;
    const url = String(originalConfig?.url || '');

    const shouldSkipRefresh = SKIP_REFRESH_PATHS.some((prefix) => url.includes(prefix));

    if (
      status === 401 &&
      originalConfig &&
      !originalConfig._retry &&
      !shouldSkipRefresh
    ) {
      originalConfig._retry = true;
      const user = await refreshSession();
      if (user) {
        originalConfig.headers = originalConfig.headers || {};
        originalConfig.headers.Authorization = `Bearer ${getAccessToken()}`;
        return api(originalConfig);
      }
    }

    return Promise.reject(normalizeAxiosError(error));
  }
);
