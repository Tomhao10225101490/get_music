import { SearchBar } from "@/components/SearchBar";
import { SearchResults } from "@/components/SearchResults";

type SearchPageProps = {
  searchParams: Promise<{
    q?: string;
  }>;
};

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const query = params.q?.trim() ?? "";

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-[var(--space-section)] px-4 py-8 sm:px-6 sm:py-12">
      <header className="space-y-3">
        <h1 className="text-title">搜索乐谱</h1>
        <p className="text-body">按歌曲名检索官方来源，优先展示可用性与版权信息。</p>
      </header>
      <SearchBar initialValue={query} />
      {query ? (
        <SearchResults query={query} />
      ) : (
        <section className="surface-card rounded-[var(--radius-lg)] p-6 text-center">
          <p className="text-sm">请输入歌曲名开始检索。</p>
        </section>
      )}
    </main>
  );
}
