type Level = "info" | "warn" | "error";

export function logEvent(level: Level, message: string, meta?: object): void {
  const payload = {
    ts: new Date().toISOString(),
    level,
    message,
    meta: meta ?? {},
  };
  const serialized = JSON.stringify(payload);
  if (level === "error") {
    console.error(serialized);
    return;
  }
  if (level === "warn") {
    console.warn(serialized);
    return;
  }
  console.log(serialized);
}

export async function withTiming<T>(name: string, fn: () => Promise<T>): Promise<T> {
  const started = Date.now();
  try {
    return await fn();
  } finally {
    const elapsedMs = Date.now() - started;
    const { observeMs } = await import("./metrics");
    observeMs(`${name}.latency_ms`, elapsedMs);
  }
}
