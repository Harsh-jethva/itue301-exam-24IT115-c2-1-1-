const NodeCache = require('node-cache');

const CACHE_TTL_SECONDS = 60;

const cache = new NodeCache({
  stdTTL: CACHE_TTL_SECONDS,
  checkperiod: 120,
  useClones: true,
});

const CACHE_KEYS = {
  DOCTORS_LIST: 'doctors:list',
};

const cacheMetrics = {
  hits: 0,
  misses: 0,
};

function getCache(key) {
  try {
    const value = cache.get(key);
    if (value !== undefined) {
      cacheMetrics.hits += 1;
      return value;
    }
    cacheMetrics.misses += 1;
    return undefined;
  } catch {
    cacheMetrics.misses += 1;
    return undefined;
  }
}

function setCache(key, value, ttl = CACHE_TTL_SECONDS) {
  try {
    return cache.set(key, value, ttl);
  } catch {
    return false;
  }
}

function invalidateCache(key) {
  try {
    return cache.del(key);
  } catch {
    return 0;
  }
}

function flushCache() {
  cacheMetrics.hits = 0;
  cacheMetrics.misses = 0;
  cache.flushAll();
}

function getCacheStats() {
  return {
    ...cacheMetrics,
    keys: cache.keys(),
  };
}

module.exports = {
  CACHE_KEYS,
  CACHE_TTL_SECONDS,
  getCache,
  setCache,
  invalidateCache,
  flushCache,
  getCacheStats,
};
