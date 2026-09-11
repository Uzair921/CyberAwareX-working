import axios from 'axios';

/**
 * Browser: same host as the UI, port 8000 (works on any LAN IP).
 * Server/SSR: localhost backend.
 * Optional override: NEXT_PUBLIC_API_URL
 */
function resolveApiBase(): string {
  const env = (process.env.NEXT_PUBLIC_API_URL || '').trim().replace(/\/$/, '');
  if (env) return env;
  if (typeof window !== 'undefined') {
    const { protocol, hostname } = window.location;
    return `${protocol}//${hostname}:8000`;
  }
  return 'http://127.0.0.1:8000';
}

export const API_BASE_URL =
  typeof window !== 'undefined' ? resolveApiBase() : (process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000');

export const api = axios.create({
  baseURL: typeof window !== 'undefined' ? resolveApiBase() : 'http://127.0.0.1:8000',
  headers: { 'Content-Type': 'application/json' },
  timeout: 60000,
});

function withTrailingSlash(url?: string): string | undefined {
  if (!url) return url;
  const q = url.indexOf('?');
  const path = q >= 0 ? url.slice(0, q) : url;
  const qs = q >= 0 ? url.slice(q) : '';
  // only touch relative /api paths
  if (!path.startsWith('/api/') || path.endsWith('/')) return url;
  const last = path.split('/').filter(Boolean).pop() || '';
  const looksLikeId =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(last) ||
    /^\d+$/.test(last) ||
    last.includes('.');
  const noSlash = new Set([
    'stats', 'me', 'login', 'health', 'summary', 'export', 'test',
    'launch', 'schedule', 'complete', 'simulate', 'generate-from-ti',
    'read', 'verify', 'events', 'settings',
    'as-is', 'generate', 'save', 'profile',
    'catalog', 'policies', 'controls', 'status', 'seed-templates',
    'feeds', 'groups', 'incidents', 'actors', 'iocs', 'fetch', 'sync',
    'sync-mitre', 'darkweb', 'public',
  ]);
  if (looksLikeId || noSlash.has(last)) return url;
  return path + '/' + qs;
}

api.interceptors.request.use((config) => {
  // always refresh base on client (IP/network change)
  if (typeof window !== 'undefined') {
    config.baseURL = resolveApiBase();
  }
  if (!config.url?.includes('/auth/login')) {
    config.url = withTrailingSlash(config.url);
  }
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers = config.headers || {};
      (config.headers as any).Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error?.response?.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('access_token');
      localStorage.removeItem('user');
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
