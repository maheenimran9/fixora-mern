import axios from 'axios';

// JWT access token: kept in memory, and mirrored to sessionStorage (this tab only, never
// localStorage) so a page reload keeps working when the browser blocks the cross-site refresh
// cookie (frontend and backend live on different *.vercel.app hosts).
const TOKEN_KEY = 'sahulat_session_token';
const readStoredToken = () => {
  try { return window.sessionStorage.getItem(TOKEN_KEY); } catch { return null; }
};
const writeStoredToken = (t) => {
  try { if (t) window.sessionStorage.setItem(TOKEN_KEY, t); else window.sessionStorage.removeItem(TOKEN_KEY); } catch { /* storage unavailable */ }
};
let inMemoryAccessToken = null;
let refreshPromise = null;

// Supports both VITE_API_URL and VITE_API_BASE_URL for independent frontend/backend deployment
export const API_BASE = String(
  import.meta.env.VITE_API_URL ||
    import.meta.env.VITE_API_BASE_URL ||
    ''
)
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/api$/i, '');

export function resolveApiUrl(path) {
  if (!path) return '';
  if (/^https?:\/\//i.test(path) || path.startsWith('data:') || path.startsWith('blob:')) {
    return path;
  }
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return API_BASE ? `${API_BASE}${normalized}` : normalized;
}

export function createIdempotencyKey(prefix = 'idem') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function getAccessToken() {
  return inMemoryAccessToken;
}

export function setAccessToken(token) {
  inMemoryAccessToken = token || null;
  writeStoredToken(inMemoryAccessToken);
}

export function clearAccessToken() {
  inMemoryAccessToken = null;
  writeStoredToken(null);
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
  // Let browser set multipart boundary automatically when sending FormData
  if (config.data instanceof FormData && config.headers) {
    delete config.headers['Content-Type'];
  }
  return config;
});

function normalizeAxiosError(error) {
  const status = error?.response?.status || 0;
  const data = error?.response?.data || {};
  const isOffline =
    status === 0 && (typeof navigator !== 'undefined' && navigator.onLine === false);
  const message = isOffline
    ? 'You appear to be offline. Your request was not completed — keep your key and retry once reconnected.'
    : data?.message || error?.message || 'Request failed.';
  const wrapped = new Error(message);
  wrapped.status = status;
  wrapped.code = data?.code;
  wrapped.data = data;
  wrapped.isNetworkError = status === 0;
  return wrapped;
}

// Fallback when the refresh cookie is unavailable: reuse this tab's stored token if it is still valid.
async function restoreFromStoredToken() {
  const stored = inMemoryAccessToken || readStoredToken();
  if (!stored) {
    clearAccessToken();
    return null;
  }
  try {
    const { data } = await axios.get(`${API_BASE}/api/auth/me`, {
      withCredentials: true,
      headers: { Authorization: `Bearer ${stored}`, 'X-Requested-With': 'XMLHttpRequest' }
    });
    if (data?.user) {
      setAccessToken(stored);
      return data.user;
    }
  } catch {
    // token expired or invalid
  }
  clearAccessToken();
  return null;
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
      return await restoreFromStoredToken();
    } catch {
      return await restoreFromStoredToken();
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
  '/api/auth/reset-password',
  '/api/auth/admin-bootstrap'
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
