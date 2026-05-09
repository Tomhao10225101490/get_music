"use client";

import { useEffect, useMemo, useState } from "react";
import type { SearchResponse, ScoreItem } from "@/types/score";
import { ScoreCard } from "./ScoreCard";

type Props = {
  query: string;
};

function hasItems(value: unknown): value is SearchResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    "items" in value &&
    Array.isArray((value as { items?: unknown }).items)
  );
}

function extractItems(payload: SearchResponse | { data?: SearchResponse }): ScoreItem[] {
  if (hasItems(payload)) return payload.items;
  if ("data" in payload && hasItems(payload.data)) return payload.data.items;
  return [];
}

function LoadingSkeleton() {
  return (
    <div className="grid gap-3">
      {Array.from({ length: 3 }).map((_, index) => (
        <div
          key={index}
          className="surface-card rounded-[var(--radius-lg)] p-5"
          aria-hidden="true"
        >
          <div className="h-5 w-2/5 animate-pulse rounded bg-zinc-200/90 dark:bg-zinc-700/80" />
          <div className="mt-3 h-4 w-3/5 animate-pulse rounded bg-zinc-200/90 dark:bg-zinc-700/80" />
          <div className="mt-4 h-10 animate-pulse rounded bg-zinc-200/80 dark:bg-zinc-700/70" />
        </div>
      ))}
    </div>
  );
}

export function SearchResults({ query }: Props) {
  const [items, setItems] = useState<ScoreItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [freeOnly, setFreeOnly] = useState(false);
  const [source, setSource] = useState("all");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams({
        q: query,
        page: "1",
        pageSize: "20",
      });
      if (freeOnly) params.set("freeOnly", "true");
      if (source !== "all") params.set("source", source);
      const response = await fetch(`/api/search?${params.toString()}`);
      if (!response.ok) {
        setError("搜索失败，请稍后重试。");
        setLoading(false);
        return;
      }
      const payload = (await response.json()) as
        | SearchResponse
        | { data?: SearchResponse };
      const safeItems = extractItems(payload);
      if (!cancelled) {
        setItems(safeItems);
        setLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [query, freeOnly, source]);

  const sourceOptions = useMemo(() => {
    const set = new Set(items.map((item) => item.source));
    return ["all", ...set];
  }, [items]);

  return (
    <section className="space-y-4">
      <div className="surface-card flex flex-wrap items-center gap-3 rounded-[var(--radius-lg)] p-4">
        <label className="inline-flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={freeOnly}
            onChange={(event) => setFreeOnly(event.target.checked)}
            className="h-4 w-4 rounded border-[var(--border)] text-[var(--primary)] focus:ring-indigo-400"
          />
          仅显示免费
        </label>
        <select
          value={source}
          onChange={(event) => setSource(event.target.value)}
          aria-label="筛选来源"
          className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 dark:focus:ring-indigo-500/20"
        >
          {sourceOptions.map((option) => (
            <option key={option} value={option}>
              {option === "all" ? "全部来源" : option}
            </option>
          ))}
        </select>
        <p className="ml-auto text-xs text-[var(--muted-foreground)]">关键词：{query}</p>
      </div>
      {loading ? <LoadingSkeleton /> : null}
      {error ? (
        <p className="rounded-[var(--radius-md)] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-400/30 dark:bg-red-900/20 dark:text-red-300">
          {error}
        </p>
      ) : null}
      {!loading && !error && items.length === 0 ? (
        <div className="surface-card rounded-[var(--radius-lg)] p-8 text-center">
          <p className="text-base font-medium text-zinc-800 dark:text-zinc-100">暂未检索到结果</p>
          <p className="mt-2 text-sm">试试更完整的曲名，或切换其他来源筛选。</p>
        </div>
      ) : null}
      <div className="grid gap-3">
        {items.map((item) => (
          <ScoreCard key={item.id} score={item} />
        ))}
      </div>
    </section>
  );
}
