import Link from "next/link";
import { SearchBar } from "@/components/SearchBar";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-[var(--space-section)] px-4 py-8 sm:px-6 sm:py-12">
      <header className="surface-card rounded-[var(--radius-xl)] px-6 py-8 sm:px-8">
        <div className="inline-flex items-center rounded-full border border-indigo-200/70 bg-white/70 px-3 py-1 text-xs font-medium text-indigo-700 dark:border-indigo-400/40 dark:bg-indigo-500/10 dark:text-indigo-300">
          官方授权 · 合规检索
        </div>
        <h1 className="text-title mt-4">乐谱工具（合规版）</h1>
        <p className="text-body mt-3 max-w-2xl">
          输入歌曲名，快速检索官方授权来源，查看清晰度、版权范围与合法下载/购买入口。
        </p>
        <div className="mt-6">
          <SearchBar />
        </div>
      </header>
      <section className="surface-card rounded-[var(--radius-xl)] p-6 sm:p-7">
        <h2 className="text-subtitle">热门搜索示例</h2>
        <p className="mt-2 text-sm text-[var(--muted-foreground)]">从这些关键词开始体验更快。</p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          {["Canon in D", "Fur Elise", "River Flows in You"].map((keyword) => (
            <Link
              key={keyword}
              href={`/search?q=${encodeURIComponent(keyword)}`}
              className="interactive-lift rounded-full border border-[var(--border)] bg-[var(--surface)]/80 px-3.5 py-1.5 text-sm text-zinc-700 hover:border-indigo-300 hover:text-indigo-700 dark:text-zinc-200 dark:hover:border-indigo-400 dark:hover:text-indigo-300"
            >
              {keyword}
            </Link>
          ))}
        </div>
      </section>
      <section className="surface-card rounded-[var(--radius-lg)] px-5 py-4">
        <p className="text-sm">
          仅展示官方授权来源、公有领域或明确许可内容，避免侵权与风险下载行为。
        </p>
        <Link
          href="/compliance"
          className="mt-3 inline-flex text-sm font-medium text-indigo-700 hover:text-indigo-600 dark:text-indigo-300 dark:hover:text-indigo-200"
        >
          查看版权与合规说明
        </Link>
      </section>
    </main>
  );
}
