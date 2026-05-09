"use client";

import Link from "next/link";
import type { ScoreItem } from "@/types/score";

async function trackClick(score: ScoreItem, action: "download" | "preview") {
  await fetch("/api/telemetry/click", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      scoreId: score.id,
      source: score.source,
      action,
    }),
  });
}

export function ScoreCard({ score }: { score: ScoreItem }) {
  const canPreview = Boolean(score.previewFileUrl);
  const canDownload = Boolean(score.downloadable && score.downloadFileUrl);
  const isBlocked = score.generationStatus === "blocked";
  const availabilityText = canDownload
    ? "该曲谱支持站内原文件直接下载"
    : isBlocked
      ? score.eligibilityReason ?? "该曲谱暂无可验证原文件下载"
      : "该曲谱来源未提供可验证原文件直链，暂不支持下载";

  return (
    <article className="surface-card interactive-lift animate-in rounded-[var(--radius-lg)] p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            {score.title}
          </h3>
          <p className="mt-1 text-sm">
            {score.artist} · {score.source}
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-zinc-700 dark:text-zinc-200">
          {score.price === 0 ? "免费" : `${score.currency} ${score.price.toFixed(2)}`}
        </span>
      </div>
      <p className="mt-3 text-sm text-zinc-700 dark:text-zinc-200">
        格式: {score.format.toUpperCase()} · 清晰度: {score.quality.toUpperCase()} ·
        许可: {score.license}
      </p>
      <p className="mt-1 text-xs">
        来源状态: {score.providerHealth ?? "healthy"} · 授权范围: {score.rightsScope ?? "标准授权"}
      </p>
      {score.reviewStatus === "pending_manual_review" ? (
        <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
          人工审核: {score.reviewReason ?? "该来源待审核，暂不分发"}
        </p>
      ) : null}
      <p className="mt-3 rounded-[var(--radius-sm)] bg-zinc-50/80 px-2.5 py-2 text-xs dark:bg-zinc-800/55">
        {score.copyrightNotice}
      </p>
      <p
        className={`mt-2 text-xs ${
          canDownload ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"
        }`}
      >
        {availabilityText}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href={`/scores/${score.id}`}
          className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]/80 px-3 py-2 text-sm hover:border-indigo-300 hover:text-indigo-700 dark:hover:border-indigo-400 dark:hover:text-indigo-300"
        >
          查看详情
        </Link>
        {canPreview ? (
          <a
            href={score.previewFileUrl}
            className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]/80 px-3 py-2 text-sm hover:border-indigo-300 hover:text-indigo-700 dark:hover:border-indigo-400 dark:hover:text-indigo-300"
            onClick={() => {
              void trackClick(score, "preview");
            }}
          >
            直接预览
          </a>
        ) : null}
        {canDownload ? (
          <a
            href={score.downloadFileUrl}
            className="rounded-[var(--radius-md)] bg-[var(--primary)] px-3.5 py-2 text-sm font-medium text-white hover:bg-[var(--primary-strong)] active:translate-y-[1px]"
            onClick={() => {
              void trackClick(score, "download");
            }}
          >
            原文件下载
          </a>
        ) : (
          <button
            type="button"
            disabled
            className="cursor-not-allowed rounded-[var(--radius-md)] bg-zinc-200 px-3.5 py-2 text-sm font-medium text-zinc-500 dark:bg-zinc-700 dark:text-zinc-400"
            title="当前来源未提供可验证文件直链"
          >
            暂不可下载
          </button>
        )}
      </div>
    </article>
  );
}
