import Redis from "ioredis";

type CacheEntry = {
  expiresAt: number;
  value: string;
};

const memoryCache = new Map<string, CacheEntry>();
const redisUrl = process.env.REDIS_URL;
const redis = redisUrl ? new Redis(redisUrl, { lazyConnect: true }) : null;

async function connectRedisSafely(): Promise<boolean> {
  if (!redis) return false;
  if (redis.status === "ready") return true;
  try {
    await redis.connect();
    return true;
  } catch {
    return false;
  }
}

export async function getCache<T>(key: string): Promise<T | null> {
  const canUseRedis = await connectRedisSafely();
  if (canUseRedis && redis) {
    const value = await redis.get(key);
    return value ? (JSON.parse(value) as T) : null;
  }

  const memory = memoryCache.get(key);
  if (!memory) return null;
  if (Date.now() > memory.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return JSON.parse(memory.value) as T;
}

export async function setCache<T>(
  key: string,
  value: T,
  ttlSeconds = 300,
): Promise<void> {
  const serialized = JSON.stringify(value);
  const canUseRedis = await connectRedisSafely();
  if (canUseRedis && redis) {
    await redis.set(key, serialized, "EX", ttlSeconds);
    return;
  }

  memoryCache.set(key, {
    value: serialized,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}
