/**
 * Banaokuch3D — Centralized Backend URL Configuration
 * 
 * Dual-backend failover system:
 *   PRIMARY  → Render.com (cloud hosting)
 *   FALLBACK → Cloudflare Tunnel (Termux mobile server)
 * 
 * On app load, a silent health check verifies the Render primary backend.
 * If Render is down or unreachable, requests automatically fall back to
 * the mobile server. All API files import from here instead of hardcoding URLs.
 */

const hostname = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
const isLocal = hostname === 'localhost' || 
                hostname === '127.0.0.1' || 
                /^192\.168\./.test(hostname) || 
                /^10\./.test(hostname) || 
                /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(hostname) ||
                hostname.endsWith('.local');

// Backend base URLs (Render primary -> Mobile server fallback)
const PRIMARY_BACKEND = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) 
  ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '')
  : 'https://banaokuch3d-backend.onrender.com';

const FALLBACK_BACKEND = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_FALLBACK_API_URL)
  ? import.meta.env.VITE_FALLBACK_API_URL.replace(/\/api\/?$/, '')
  : 'https://bk3d-api.makewithmojo.com';

const LOCAL_BACKEND = `http://${hostname}:8000`;

let _resolvedBackend: string = isLocal ? LOCAL_BACKEND : PRIMARY_BACKEND;
let _healthCheckDone = false;
let _healthCheckPromise: Promise<void> | null = null;

/**
 * Silently pings /health on the primary Render backend.
 * If it fails or takes too long (4s), switches to the mobile fallback server.
 * Runs only once per page load and caches the result.
 */
async function runHealthCheck(): Promise<void> {
  if (isLocal || _healthCheckDone) return;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);

    const res = await fetch(`${PRIMARY_BACKEND}/health`, {
      method: 'HEAD',
      cache: 'no-store',
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (res.ok) {
      _resolvedBackend = PRIMARY_BACKEND;
      console.log('[Banaokuch3D] Using primary backend (Render):', PRIMARY_BACKEND);
    } else {
      throw new Error(`Health check returned ${res.status}`);
    }
  } catch {
    _resolvedBackend = FALLBACK_BACKEND;
    console.warn('[Banaokuch3D] Primary Render backend unreachable, falling back to mobile server:', FALLBACK_BACKEND);
  } finally {
    _healthCheckDone = true;
  }
}

// Start health check immediately on module load (non-blocking)
if (!isLocal) {
  _healthCheckPromise = runHealthCheck();
}

/**
 * Returns the resolved backend base URL (without /api).
 * Waits for the initial health check if it is still running.
 */
export async function getBackendBase(): Promise<string> {
  if (_healthCheckPromise) {
    await _healthCheckPromise;
  }
  return _resolvedBackend;
}

/**
 * Returns the resolved API base URL (with /api suffix).
 * Waits for the initial health check if it is still running.
 */
export async function getApiBase(): Promise<string> {
  const base = await getBackendBase();
  return `${base}/api`;
}

/**
 * Synchronous getter — returns the current best-known backend base.
 */
export function getBackendBaseSync(): string {
  return _resolvedBackend;
}

/**
 * Synchronous getter — returns the current best-known API base URL.
 */
export function getApiBaseSync(): string {
  return `${_resolvedBackend}/api`;
}

// Re-export for convenience
export { isLocal, hostname };
