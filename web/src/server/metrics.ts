const counters = new Map<string, number>();
const timers = new Map<string, number[]>();

export function incMetric(name: string, by = 1) {
  counters.set(name, (counters.get(name) ?? 0) + by);
}

export function observeMs(name: string, durationMs: number) {
  const list = timers.get(name) ?? [];
  list.push(durationMs);
  if (list.length > 500) list.shift();
  timers.set(name, list);
}

function percentile(values: number[], ratio: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.floor(sorted.length * ratio));
  return sorted[index] ?? 0;
}

export function snapshotMetrics() {
  const latency = timers.get("search.latency_ms") ?? [];
  return {
    counters: Object.fromEntries(counters.entries()),
    latency: {
      searchP50Ms: percentile(latency, 0.5),
      searchP95Ms: percentile(latency, 0.95),
    },
  };
}
