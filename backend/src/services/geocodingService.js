const env = require('../config/env');

const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const FAILURE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 2000;
// Nominatim's usage policy allows at most one request per second.
const MIN_INTERVAL_MS = 1100;
// Beyond this many lookups waiting their turn, new ones give up at once (treated as out of zone)
// instead of making a checkout wait behind a long queue.
const MAX_PENDING = 3;

// The lookup service could not answer (timeout, HTTP error, full queue): unlike "not found",
// the caller should ask the customer to retry instead of pricing the order as out of zone.
class GeocodingUnavailableError extends Error {
  constructor(message) {
    super(message);
    this.name = 'GeocodingUnavailableError';
  }
}

const normalizeQuery = (query) => String(query || '').replace(/\s+/g, ' ').trim().toLowerCase();

class GeocodingService {
  constructor() {
    this.cache = new Map();
    this.queue = Promise.resolve();
    this.lastRequestAt = 0;
    this.pending = 0;
    this.override = null;
  }

  // Tests replace the network lookup with a fake: (query) => ({ lat, lon }) | null.
  setGeocoder(fn) {
    this.override = fn;
    this.cache.clear();
  }

  remember(key, value) {
    if (this.cache.size >= MAX_CACHE_ENTRIES) this.cache.delete(this.cache.keys().next().value);
    this.cache.set(key, { value, expiresAt: Date.now() + (value ? CACHE_TTL_MS : FAILURE_TTL_MS) });
  }

  // Returns { lat, lon }, or null when the address is not found (or geocoding is switched off).
  // Throws GeocodingUnavailableError when the service could not answer; that is not cached.
  async geocode(query) {
    const key = normalizeQuery(query);
    if (!key) return null;
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.value;

    let value = null;
    try {
      if (this.override) value = await this.override(query);
      else if (env.geocoding.enabled) value = await this.throttled(() => this.lookup(query));
    } catch (error) {
      console.error('Geocoding failed', error.message);
      throw new GeocodingUnavailableError(error.message);
    }
    this.remember(key, value);
    return value;
  }

  throttled(work) {
    if (this.pending >= MAX_PENDING) return Promise.reject(new Error('Geocoding queue is full'));
    this.pending += 1;
    const run = this.queue.then(async () => {
      const wait = this.lastRequestAt + MIN_INTERVAL_MS - Date.now();
      if (wait > 0) await new Promise((resolve) => { setTimeout(resolve, wait); });
      this.lastRequestAt = Date.now();
      return work();
    }).finally(() => { this.pending -= 1; });
    this.queue = run.catch(() => {});
    return run;
  }

  async lookup(query) {
    const url = new URL(env.geocoding.url);
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('limit', '1');
    url.searchParams.set('countrycodes', 'vn');
    url.searchParams.set('q', query);
    const response = await fetch(url, {
      headers: { 'User-Agent': env.geocoding.userAgent, 'Accept-Language': 'vi' },
      signal: AbortSignal.timeout(env.geocoding.timeoutMs),
    });
    if (!response.ok) throw new Error(`Nominatim HTTP ${response.status}`);
    const [first] = await response.json();
    const lat = Number(first?.lat);
    const lon = Number(first?.lon);
    return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
  }
}

// Great-circle distance in kilometres.
const distanceKm = (from, to) => {
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const dLat = radians(to.lat - from.lat);
  const dLon = radians(to.lon - from.lon);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(radians(from.lat)) * Math.cos(radians(to.lat)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

module.exports = new GeocodingService();
module.exports.distanceKm = distanceKm;
module.exports.GeocodingUnavailableError = GeocodingUnavailableError;
