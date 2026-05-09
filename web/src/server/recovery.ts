/**
 * 错误恢复和重试管理模块
 * 处理失败的下载，支持智能重试和降级策略
 */

import { logEvent } from "./observability";

export enum RetryStrategy {
  EXPONENTIAL_BACKOFF = "exponential_backoff",
  LINEAR_BACKOFF = "linear_backoff",
  IMMEDIATE = "immediate",
}

export interface RetryConfig {
  strategy: RetryStrategy;
  maxRetries: number;
  initialDelayMs: number;
  maxDelayMs: number;
  backoffMultiplier?: number;
}

export interface FailedItem {
  id: string;
  sourceKey: string;
  error: string;
  retryCount: number;
  lastRetryAt?: Date;
  nextRetryAt?: Date;
}

const DEFAULT_RETRY_CONFIG: RetryConfig = {
  strategy: RetryStrategy.EXPONENTIAL_BACKOFF,
  maxRetries: 5,
  initialDelayMs: 1000,
  maxDelayMs: 60000,
  backoffMultiplier: 1.5,
};

/**
 * 计算下次重试时间
 */
export function calculateNextRetryTime(
  config: RetryConfig,
  retryCount: number,
): Date {
  let delayMs: number;

  switch (config.strategy) {
    case RetryStrategy.EXPONENTIAL_BACKOFF:
      delayMs = config.initialDelayMs * Math.pow(config.backoffMultiplier || 1.5, retryCount);
      break;
    case RetryStrategy.LINEAR_BACKOFF:
      delayMs = config.initialDelayMs * (retryCount + 1);
      break;
    case RetryStrategy.IMMEDIATE:
      delayMs = 0;
      break;
    default:
      delayMs = config.initialDelayMs;
  }

  delayMs = Math.min(delayMs, config.maxDelayMs);
  return new Date(Date.now() + delayMs);
}

/**
 * 记录失败项
 */
export async function recordFailedItem(
  sourceKey: string,
  error: string,
  retryConfig: RetryConfig = DEFAULT_RETRY_CONFIG,
): Promise<FailedItem> {
  const nextRetryAt = calculateNextRetryTime(retryConfig, 0);

  // 这里可以存储到数据库或内存中
  logEvent("warn", "retry.item_failed", {
    sourceKey,
    error,
    nextRetryAt: nextRetryAt.toISOString(),
  });

  return {
    id: `${sourceKey}-${Date.now()}`,
    sourceKey,
    error,
    retryCount: 0,
    nextRetryAt,
  };
}

/**
 * 获取待重试的项
 */
export async function getPendingRetries(
  limit: number = 100,
): Promise<FailedItem[]> {
  void limit;
  // 这里可以从数据库查询
  // 返回 nextRetryAt <= now 的项
  return [];
}

/**
 * 更新重试计数
 */
export async function updateRetryCount(
  item: FailedItem,
  retryConfig: RetryConfig = DEFAULT_RETRY_CONFIG,
): Promise<FailedItem> {
  const newRetryCount = item.retryCount + 1;

  if (newRetryCount > retryConfig.maxRetries) {
    logEvent("error", "retry.max_retries_exceeded", {
      sourceKey: item.sourceKey,
      retryCount: newRetryCount,
    });
    return item;
  }

  const nextRetryAt = calculateNextRetryTime(retryConfig, newRetryCount);

  return {
    ...item,
    retryCount: newRetryCount,
    lastRetryAt: new Date(),
    nextRetryAt,
  };
}

/**
 * 降级策略 - 当主源失败时尝试备用源
 */
export interface FallbackSource {
  url: string;
  priority: number;
  description: string;
}

export const FALLBACK_SOURCES: Record<string, FallbackSource[]> = {
  musicxml: [
    {
      url: "https://raw.githubusercontent.com/OpenScore/Lieder/main",
      priority: 1,
      description: "GitHub main branch",
    },
    {
      url: "https://cdn.jsdelivr.net/gh/OpenScore/Lieder@main",
      priority: 2,
      description: "jsDelivr CDN",
    },
    {
      url: "https://unpkg.com/openscore-lieder@latest",
      priority: 3,
      description: "unpkg CDN",
    },
  ],
};

/**
 * 获取备用源
 */
export function getFallbackSources(
  fileType: string,
  currentPriority: number = 0,
): FallbackSource[] {
  const sources = FALLBACK_SOURCES[fileType] || [];
  return sources.filter((s) => s.priority > currentPriority).sort((a, b) => a.priority - b.priority);
}

/**
 * 健康检查 - 验证源的可用性
 */
export async function healthCheck(url: string, timeoutMs: number = 5000): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const response = await fetch(url, {
      method: "HEAD",
      signal: controller.signal,
    });

    clearTimeout(timer);
    return response.ok;
  } catch (error) {
    logEvent("warn", "health_check.failed", {
      url,
      error: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
}

/**
 * 批量健康检查
 */
export async function batchHealthCheck(
  urls: string[],
  timeoutMs: number = 5000,
): Promise<Map<string, boolean>> {
  const results = new Map<string, boolean>();

  const checks = urls.map(async (url) => {
    const isHealthy = await healthCheck(url, timeoutMs);
    results.set(url, isHealthy);
  });

  await Promise.all(checks);
  return results;
}

/**
 * 断路器模式 - 防止级联故障
 */
export class CircuitBreaker {
  private failureCount = 0;
  private successCount = 0;
  private lastFailureTime: number | null = null;
  private state: "closed" | "open" | "half-open" = "closed";

  constructor(
    private failureThreshold: number = 5,
    private successThreshold: number = 2,
    private timeoutMs: number = 60000,
  ) {}

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === "open") {
      if (Date.now() - (this.lastFailureTime || 0) > this.timeoutMs) {
        this.state = "half-open";
        this.successCount = 0;
      } else {
        throw new Error("Circuit breaker is open");
      }
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess(): void {
    this.failureCount = 0;

    if (this.state === "half-open") {
      this.successCount++;
      if (this.successCount >= this.successThreshold) {
        this.state = "closed";
        logEvent("info", "circuit_breaker.closed");
      }
    }
  }

  private onFailure(): void {
    this.failureCount++;
    this.lastFailureTime = Date.now();

    if (this.failureCount >= this.failureThreshold) {
      this.state = "open";
      logEvent("warn", "circuit_breaker.opened", {
        failureCount: this.failureCount,
      });
    }
  }

  getState(): string {
    return this.state;
  }
}

/**
 * 速率限制器 - 防止被限流
 */
export class RateLimiter {
  private tokens: number;
  private lastRefillTime: number;

  constructor(
    private capacity: number,
    private refillRatePerSecond: number,
  ) {
    this.tokens = capacity;
    this.lastRefillTime = Date.now();
  }

  async acquire(tokens: number = 1): Promise<void> {
    this.refill();

    while (this.tokens < tokens) {
      const waitTime = (tokens - this.tokens) / this.refillRatePerSecond;
      await new Promise((resolve) => setTimeout(resolve, waitTime * 1000));
      this.refill();
    }

    this.tokens -= tokens;
  }

  private refill(): void {
    const now = Date.now();
    const timePassed = (now - this.lastRefillTime) / 1000;
    const tokensToAdd = timePassed * this.refillRatePerSecond;

    this.tokens = Math.min(this.capacity, this.tokens + tokensToAdd);
    this.lastRefillTime = now;
  }
}

/**
 * 缓存管理 - 减少重复请求
 */
export class CacheManager {
  private cache: Map<string, { data: unknown; expiresAt: number }> = new Map();

  constructor(private defaultTtlMs: number = 3600000) {}

  set(key: string, data: unknown, ttlMs?: number): void {
    const expiresAt = Date.now() + (ttlMs || this.defaultTtlMs);
    this.cache.set(key, { data, expiresAt });
  }

  get(key: string): unknown | null {
    const entry = this.cache.get(key);
    if (!entry) return null;

    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }

    return entry.data;
  }

  clear(): void {
    this.cache.clear();
  }

  getStats(): { size: number; entries: number } {
    return {
      size: this.cache.size,
      entries: Array.from(this.cache.values()).length,
    };
  }
}
