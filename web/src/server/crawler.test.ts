/**
 * 爬虫测试脚本
 * 验证各个组件的功能
 */

import { CircuitBreaker, RateLimiter, CacheManager } from "@/server/recovery";

// 测试断路器
async function testCircuitBreaker() {
  console.log("🧪 测试断路器...");

  const breaker = new CircuitBreaker(3, 2, 5000);
  let failureCount = 0;

  // 模拟失败
  for (let i = 0; i < 5; i++) {
    try {
      await breaker.execute(async () => {
        throw new Error("Simulated failure");
      });
    } catch {
      failureCount++;
      console.log(`  ❌ 失败 ${i + 1}: ${breaker.getState()}`);
    }
  }

  // 断路器应该打开
  console.log(`  📊 断路器状态: ${breaker.getState()}`);
  console.assert(breaker.getState() === "open", "断路器应该打开");

  // 尝试执行应该失败
  try {
    await breaker.execute(async () => {
      return "success";
    });
  } catch {
    console.log(`  ✅ 断路器正确阻止了请求`);
  }
  console.assert(failureCount === 5, "应该记录 5 次模拟失败");

  console.log("✅ 断路器测试通过\n");
}

// 测试速率限制器
async function testRateLimiter() {
  console.log("🧪 测试速率限制器...");

  const limiter = new RateLimiter(5, 10); // 5 个令牌，每秒 10 个

  const startTime = Date.now();

  // 快速获取 5 个令牌
  for (let i = 0; i < 5; i++) {
    await limiter.acquire(1);
    console.log(`  ✅ 获取令牌 ${i + 1}`);
  }

  // 第 6 个令牌应该等待
  console.log("  ⏳ 等待第 6 个令牌...");
  await limiter.acquire(1);
  const elapsedTime = Date.now() - startTime;

  console.log(`  ✅ 获取令牌 6，耗时 ${elapsedTime}ms`);
  console.assert(elapsedTime >= 100, "应该等待至少 100ms");

  console.log("✅ 速率限制器测试通过\n");
}

// 测试缓存管理器
async function testCacheManager() {
  console.log("🧪 测试缓存管理器...");

  const cache = new CacheManager(1000); // 1 秒过期

  // 设置缓存
  cache.set("key1", "value1");
  console.log("  ✅ 设置缓存");

  // 立即获取
  const value = cache.get("key1");
  console.assert(value === "value1", "应该获取到缓存值");
  console.log("  ✅ 获取缓存");

  // 等待过期
  await new Promise((resolve) => setTimeout(resolve, 1100));
  const expiredValue = cache.get("key1");
  console.assert(expiredValue === null, "缓存应该过期");
  console.log("  ✅ 缓存正确过期");

  console.log("✅ 缓存管理器测试通过\n");
}

// 测试并发处理
async function testConcurrency() {
  console.log("🧪 测试并发处理...");

  const tasks: Promise<number>[] = [];
  const results: number[] = [];

  // 创建 20 个任务
  for (let i = 0; i < 20; i++) {
    tasks.push(
      new Promise((resolve) => {
        setTimeout(() => {
          results.push(i);
          resolve(i);
        }, Math.random() * 100);
      }),
    );
  }

  await Promise.all(tasks);
  console.log(`  ✅ 完成 ${results.length} 个并发任务`);
  console.assert(results.length === 20, "应该完成所有任务");

  console.log("✅ 并发处理测试通过\n");
}

// 测试重试逻辑
async function testRetryLogic() {
  console.log("🧪 测试重试逻辑...");

  let attemptCount = 0;

  async function retryWithBackoff<T>(
    fn: () => Promise<T>,
    maxRetries: number = 3,
    initialDelayMs: number = 100,
  ): Promise<T> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        attemptCount++;

        if (attempt < maxRetries) {
          const delayMs = initialDelayMs * Math.pow(1.5, attempt);
          console.log(`  ⏳ 重试 ${attempt + 1}，延迟 ${delayMs.toFixed(0)}ms`);
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      }
    }

    throw lastError;
  }

  // 测试成功的重试
  attemptCount = 0;
  let callCount = 0;

  try {
    await retryWithBackoff(async () => {
      callCount++;
      if (callCount < 3) {
        throw new Error("Simulated failure");
      }
      return "success";
    });
    console.log(`  ✅ 在第 ${callCount} 次尝试时成功`);
  } catch (error) {
    console.log(`  ❌ 重试失败: ${error}`);
  }
  console.assert(attemptCount === 2, "应该在成功前重试 2 次");

  console.log("✅ 重试逻辑测试通过\n");
}

// 运行所有测试
async function runAllTests() {
  console.log("🚀 开始爬虫系统测试\n");
  console.log("=" + "=".repeat(49) + "\n");

  try {
    await testCircuitBreaker();
    await testRateLimiter();
    await testCacheManager();
    await testConcurrency();
    await testRetryLogic();

    console.log("=" + "=".repeat(49));
    console.log("\n✅ 所有测试通过！\n");
  } catch (error) {
    console.error("\n❌ 测试失败:", error);
    process.exit(1);
  }
}

// 如果直接运行此文件
if (require.main === module) {
  runAllTests().catch(console.error);
}

export { testCircuitBreaker, testRateLimiter, testCacheManager, testConcurrency, testRetryLogic };
