import { __setRoadDistanceFetch, roadDistanceKm, routingProvider } from '../../backend/src/common/road-distance';
import { routeKm } from '../../backend/src/costs/cost-rules';

const MG_ROAD = { lat: 12.9756, lng: 77.6066 };
const JAYANAGAR = { lat: 12.925, lng: 77.5938 };
const settings = { fuel_price_per_litre: 102, mileage_two_wheeler: 45, mileage_car: 15, mileage_van: 10, road_distance_factor: 1.4, round_trip: true };

const ok = (body: any) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) });

describe('road distance', () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
    __setRoadDistanceFetch();
  });

  it('returns null without a routing service, and routeKm falls back to the factor', async () => {
    delete process.env.ORS_API_KEY;
    delete process.env.OSRM_URL;
    expect(routingProvider()).toBeNull();
    expect(await roadDistanceKm(MG_ROAD, JAYANAGAR)).toBeNull();
    expect(routeKm(6, settings, null)).toBe(16.8);
  });

  it('uses OpenRouteService with lng,lat order and the key header, and caches', async () => {
    process.env.ORS_API_KEY = 'test-key';
    const fetch = jest.fn((_url: string, _init: any) => ok({ routes: [{ summary: { distance: 7345.6 } }] }));
    __setRoadDistanceFetch(fetch);
    expect(await roadDistanceKm(MG_ROAD, JAYANAGAR)).toBe(7.35);
    expect(await roadDistanceKm(MG_ROAD, JAYANAGAR)).toBe(7.35);
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('https://api.heigit.org/openrouteservice/v2/directions/driving-car');
    expect(init.headers.Authorization).toBe('test-key');
    expect(JSON.parse(init.body).coordinates).toEqual([[77.6066, 12.9756], [77.5938, 12.925]]);
    // Road km replaces the factor; the trip back still counts.
    expect(routeKm(6, settings, 7.35)).toBe(14.7);
  });

  it('uses OSRM when only OSRM_URL is set', async () => {
    delete process.env.ORS_API_KEY;
    process.env.OSRM_URL = 'http://osrm.local/';
    const fetch = jest.fn((_url: string, _init: any) => ok({ code: 'Ok', routes: [{ distance: 8000 }] }));
    __setRoadDistanceFetch(fetch);
    expect(await roadDistanceKm(MG_ROAD, JAYANAGAR)).toBe(8);
    expect(fetch.mock.calls[0][0]).toBe('http://osrm.local/route/v1/driving/77.6066,12.9756;77.5938,12.925?overview=false');
  });

  it('falls back on errors and skips the service for a while after an outage', async () => {
    process.env.ORS_API_KEY = 'test-key';
    const fetch = jest.fn((_url: string, _init: any) => Promise.reject(new Error('network down')));
    __setRoadDistanceFetch(fetch);
    expect(await roadDistanceKm(MG_ROAD, JAYANAGAR)).toBeNull();
    expect(await roadDistanceKm(JAYANAGAR, MG_ROAD)).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('treats "no route" answers as a fallback without a cooldown', async () => {
    process.env.ORS_API_KEY = 'test-key';
    const fetch = jest.fn((_url: string, _init: any) => Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}) }));
    __setRoadDistanceFetch(fetch);
    expect(await roadDistanceKm(MG_ROAD, JAYANAGAR)).toBeNull();
    expect(await roadDistanceKm(JAYANAGAR, MG_ROAD)).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('ignores missing or invalid coordinates', async () => {
    process.env.ORS_API_KEY = 'test-key';
    const fetch = jest.fn();
    __setRoadDistanceFetch(fetch as any);
    expect(await roadDistanceKm(null, JAYANAGAR)).toBeNull();
    expect(await roadDistanceKm({ lat: NaN, lng: 1 }, JAYANAGAR)).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
});
