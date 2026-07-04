const DEFAULT_TTL_MS = 7_200_000; // 2 hours
const DEFAULT_MAX_SIZE = 500;    // cap to prevent memory exhaustion

class CacheService {
  /**
   * @param {number} maxSize - Maximum number of entries before oldest are evicted
   */
  constructor(maxSize = DEFAULT_MAX_SIZE) {
    /** @type {Map<string, {value: any, expiry: number}>} */
    this.cache = new Map();
    this.maxSize = maxSize;
  }

  /**
   * Retrieves a value from the cache if it hasn't expired yet.
   * @param {string} key
   * @returns {any|null}
   */
  get(key) {
    const entry = this.cache.get(key);
    if (!entry) return null;

    if (Date.now() > entry.expiry) {
      this.cache.delete(key);
      return null;
    }
    return entry.value;
  }

  /**
   * Saves a value into the cache with a specified TTL.
   * Evicts the oldest entry when the cache is at capacity.
   * @param {string} key
   * @param {any} value
   * @param {number} ttlMs - defaults to 2 hours
   */
  set(key, value, ttlMs = DEFAULT_TTL_MS) {
    // If updating an existing key, delete first to refresh insertion order
    if (this.cache.has(key)) {
      this.cache.delete(key);
    }

    // Evict oldest entry when at capacity
    if (this.cache.size >= this.maxSize) {
      const oldestKey = this.cache.keys().next().value;
      this.cache.delete(oldestKey);
    }

    this.cache.set(key, {
      value,
      expiry: Date.now() + ttlMs
    });
  }

  /**
   * Returns true if the key exists and has not expired.
   * @param {string} key
   * @returns {boolean}
   */
  has(key) {
    return this.get(key) !== null;
  }

  /**
   * Removes a specific entry from the cache.
   * @param {string} key
   */
  delete(key) {
    this.cache.delete(key);
  }

  /**
   * Returns the current number of (potentially including expired) entries.
   * @returns {number}
   */
  size() {
    return this.cache.size;
  }

  /**
   * Clears the entire cache.
   */
  clear() {
    this.cache.clear();
  }
}

export const cacheService = new CacheService();
