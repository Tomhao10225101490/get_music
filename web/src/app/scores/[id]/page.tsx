import Link from "next/link";
import { notFound } from "next/navigation";
import { ScorePreview } from "@/components/ScorePreview";
import { getScoreDetail } from "@/server/search";

type DetailPageProps = {
  params: Promise<{ id: string }>;
};

export default async function ScoreDetailPage({ params }: DetailPageProps) {
  const { id } = await params;
  const score = await getScoreDetail(id);

  if (!score) {
    notFound();
  }

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-[var(--space-stack)] px-4 py-8 sm:px-6 sm:py-12">
      <Link
        href="/search"
        className="inline-flex w-fit rounded-full border border-[var(--border)] bg-[var(--surface)]/90 px-3 py-1.5 text-sm text-zinc-700 hover:border-indigo-300 hover:text-indigo-700 dark:text-zinc-200 dark:hover:border-indigo-400 dark:hover:text-indigo-300"
      >
        返回搜索
      </Link>
      <section className="surface-card rounded-[var(--radius-xl)] p-6 sm:p-7">
        <h1 className="text-title">{score.title}</h1>
        <p className="mt-2 text-sm">
          {score.artist} · 来源 {score.source}
        </p>
        <div className="mt-5 grid gap-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 text-sm sm:grid-cols-2">
          <p>格式: {score.format.toUpperCase()}</p>
          <p>清晰度: {score.quality.toUpperCase()}</p>
          <p>价格: {score.price === 0 ? "免费" : `${score.currency} ${score.price}`}</p>
          <p>许可类型: {score.license}</p>
          <p>授权范围: {score.rightsScope ?? "平台授权范围内"}</p>
          <p>地区限制: {score.territory?.join(", ") ?? "Global"}</p>
        </div>
        <p className="mt-4 rounded-[var(--radius-md)] bg-zinc-50/90 px-3 py-2 text-sm dark:bg-zinc-800/60">
          {score.copyrightNotice}
        </p>
        {score.reviewStatus === "pending_manual_review" ? (
          <p className="mt-3 rounded-[var(--radius-md)] border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
            人工审核中：{score.reviewReason ?? "来源合规信息未完成校验，暂不提供分发"}
          </p>
        ) : null}
      </section>
      <ScorePreview musicXmlUrl={score.hasMusicXml ? score.previewFileUrl : undefined} />
      <div className="flex flex-wrap gap-3">
        {score.generationStatus === "blocked" ? (
          <p className="rounded-[var(--radius-md)] border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
            {score.eligibilityReason ?? "该条目暂无可验证原文件下载"}
          </p>
        ) : null}
        {score.previewFileUrl ? (
          <a
            href={score.previewFileUrl}
            className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]/90 px-4 py-2 text-sm hover:border-indigo-300 hover:text-indigo-700 dark:hover:border-indigo-400 dark:hover:text-indigo-300"
          >
            直接预览文件
          </a>
        ) : null}
        {score.downloadable && score.downloadFileUrl ? (
          <a
            href={score.downloadFileUrl}
            className="interactive-lift rounded-[var(--radius-md)] bg-[var(--primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--primary-strong)] active:translate-y-[1px]"
          >
            原文件下载
          </a>
        ) : null}
      </div>
    </main>
  );
}
