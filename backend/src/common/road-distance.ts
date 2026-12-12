/**
 * Road distance between two points, from a routing service when one is set up.
 *
 * Provider order:
 *   1. OpenRouteService (HeiGIT) when ORS_API_KEY is set. Free key, 2,000
 *      directions a day, OpenStreetMap data, covers Bengaluru.
 *   2. An OSRM server when OSRM_URL is set (for example a self-hosted one).
 *   3. Nothing: callers get null and fall back to straight-line distance.
 *
 * It never throws. A slow, failing or rate-limited service returns null, and
 * after a failure the service is skipped for a few minutes so one outage
 * can't slow every request down. Answers are cached in memory by rounded
 * coordinates (about 10 m), so repeated estimates for the same trip don't
 * spend the daily quota.
 */

export type LatLng = { lat: number; lng: number };

const DEFAULT_ORS_BASE = 'https://api.heigit.org/openrouteservice';
const TIMEOUT_MS = Number(process.env.ROUTING_TIMEOUT_MS) || 3000;
const COOLDOWN_MS = 5 * 60 * 1000;
const CACHE_MAX = 2000;

const cache = new Map<string, number>();
let skipUntil = 0;

type FetchFn = (url: string, init: any) => Promise<{ ok: boolean; status: number; json: () => Promise<any> }>;
let fetchImpl: FetchFn = (url, init) => (globalThis as any).fetch(url, init);

/** Test hook: swap the HTTP client and clear the cache and cooldown. */
export function __setRoadDistanceFetch(fn?: FetchFn) {
  fetchImpl = fn ?? ((url, init) => (globalThis as any).fetch(url, init));
  cache.clear();
  skipUntil = 0;
}

export function routingProvider(): 'openrouteservice' | 'osrm' | null {
  if (process.env.ORS_API_KEY) return 'openrouteservice';
  if (process.env.OSRM_URL) return 'osrm';
  return null;
}

const valid = (p: LatLng | null | undefined): p is LatLng =>
  !!p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;

const keyFor = (a: LatLng, b: LatLng) => [a.lat, a.lng, b.lat, b.lng].map((n) => n.toFixed(4)).join(',');

/** One-way driving distance in km, or null when no routing service answered. */
export async function roadDistanceKm(from: LatLng | null | undefined, to: LatLng | null | undefined): Promise<number | null> {
  const provider = routingProvider();
  if (!provider || !valid(from) || !valid(to)) return null;
  const key = keyFor(from, to);
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  if (Date.now() < skipUntil) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const metres = provider === 'openrouteservice' ? await fromOrs(from, to, controller.signal) : await fromOsrm(from, to, controller.signal);
    // No route between the points (water, unmapped lane): not an outage.
    if (metres === null || !Number.isFinite(metres) || metres < 0) return null;
    const km = Math.round((metres / 1000) * 100) / 100;
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
    cache.set(key, km);
    return km;
  } catch {
    skipUntil = Date.now() + COOLDOWN_MS;
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** 400/404 mean "can't route these points"; bad key, rate limit and server errors start the cooldown. */
function noRouteOrThrow(status: number): null {
  if (status === 400 || status === 404) return null;
  throw new Error(`routing ${status}`);
}

async function fromOrs(a: LatLng, b: LatLng, signal: AbortSignal): Promise<number | null> {
  const base = (process.env.ORS_BASE_URL || DEFAULT_ORS_BASE).replace(/\/+$/, '');
  const res = await fetchImpl(`${base}/v2/directions/driving-car`, {
    method: 'POST',
    headers: { Authorization: process.env.ORS_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ coordinates: [[a.lng, a.lat], [b.lng, b.lat]], instructions: false }),
    signal,
  });
  if (!res.ok) return noRouteOrThrow(res.status);
  const body = await res.json();
  return body?.routes?.[0]?.summary?.distance ?? null;
}

async function fromOsrm(a: LatLng, b: LatLng, signal: AbortSignal): Promise<number | null> {
  const base = String(process.env.OSRM_URL).replace(/\/+$/, '');
  const res = await fetchImpl(`${base}/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=false`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!res.ok) return noRouteOrThrow(res.status);
  const body = await res.json();
  if (body?.code && body.code !== 'Ok') return null;
  return body?.routes?.[0]?.distance ?? null;
}
