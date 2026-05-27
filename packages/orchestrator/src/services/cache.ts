import { createClient } from 'redis';

// Simple in-memory cache fallback to ensure the backend runs out-of-the-box
// without forcing the user to install/configure Redis locally.
const inMemoryCache = new Map<string, { value: string; expiry: number }>();

let redisClient: any = null;
let isRedisConnected = false;

// Initialize Redis if configured in environment
export async function initCache() {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    console.log('[AegisAI-Cache] No REDIS_URL configured. Active in-memory TTL caching engine activated.');
    return;
  }

  try {
    redisClient = createClient({ url: redisUrl });
    redisClient.on('error', (err: any) => {
      console.warn('[AegisAI-Cache] Redis Client Error, falling back to Memory Cache:', err.message);
      isRedisConnected = false;
    });

    await redisClient.connect();
    console.log('[AegisAI-Cache] Redis connection established successfully.');
    isRedisConnected = true;
  } catch (err: any) {
    console.warn('[AegisAI-Cache] Failed to initialize Redis. Active memory cache fallback active:', err.message);
    isRedisConnected = false;
  }
}

// Get value from cache (supports string and JSON objects)
export async function getCache(key: string): Promise<string | null> {
  // 1. Try Redis first if connected
  if (isRedisConnected && redisClient) {
    try {
      const val = await redisClient.get(key);
      if (val) return val;
    } catch (err) {
      console.warn('[AegisAI-Cache] Redis read failed, checking in-memory cache.');
    }
  }

  // 2. Memory Cache read
  const entry = inMemoryCache.get(key);
  if (entry) {
    if (Date.now() < entry.expiry) {
      return entry.value;
    }
    // Delete expired entry
    inMemoryCache.delete(key);
  }

  return null;
}

// Set value with a specified TTL (in seconds)
export async function setCache(key: string, value: string, ttlSeconds = 3600): Promise<void> {
  // 1. Write to Redis if connected
  if (isRedisConnected && redisClient) {
    try {
      await redisClient.set(key, value, { EX: ttlSeconds });
    } catch (err) {
      console.warn('[AegisAI-Cache] Redis write failed.');
    }
  }

  // 2. Write to Memory Cache
  inMemoryCache.set(key, {
    value,
    expiry: Date.now() + ttlSeconds * 1000
  });
}

// Clear memory/Redis cache
export async function clearCache(): Promise<void> {
  if (isRedisConnected && redisClient) {
    try {
      await redisClient.flushAll();
    } catch (err) {
      console.warn('[AegisAI-Cache] Redis flush failed.');
    }
  }
  inMemoryCache.clear();
  console.log('[AegisAI-Cache] Cache flushed successfully.');
}
