"use client";

import { FormEvent, KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type SuggestionKind = "title" | "artist" | "source";

type SuggestionItem = {
  text: string;
  kind: SuggestionKind;
};

export function SearchBar({ initialValue = "" }: { initialValue?: string }) {
  const router = useRouter();
  const [keyword, setKeyword] = useState(initialValue);
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isComposing, setIsComposing] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isEmpty = keyword.trim().length === 0;

  function submitWithValue(value: string) {
    const q = value.trim();
    if (!q) return;
    setOpen(false);
    router.push(`/search?q=${encodeURIComponent(q)}`);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isComposing) return;
    if (open && activeIndex >= 0 && suggestions[activeIndex]) {
      const selected = suggestions[activeIndex];
      setKeyword(selected.text);
      submitWithValue(selected.text);
      return;
    }
    submitWithValue(keyword);
  }

  function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!open) return;
    if (suggestions.length === 0) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
      }
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
      return;
    }
    if (event.key === "Enter" && activeIndex >= 0 && suggestions[activeIndex]) {
      event.preventDefault();
      const selected = suggestions[activeIndex];
      setKeyword(selected.text);
      submitWithValue(selected.text);
    }
  }

  useEffect(() => {
    const trimmed = keyword.trim();
    if (!trimmed || isComposing) return;

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ q: trimmed, limit: "8" });
        const response = await fetch(`/api/search/suggest?${params.toString()}`);
        if (!response.ok) {
          setSuggestions([]);
          setOpen(true);
          setActiveIndex(-1);
          return;
        }
        const payload = (await response.json()) as { data?: { suggestions?: SuggestionItem[] } };
        const next = Array.isArray(payload?.data?.suggestions) ? payload.data.suggestions : [];
        setSuggestions(next);
        setOpen(true);
        setActiveIndex(next.length > 0 ? 0 : -1);
      } catch {
        setSuggestions([]);
        setOpen(true);
        setActiveIndex(-1);
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [keyword, isComposing]);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const matchedKeyword = useMemo(() => keyword.trim().toLowerCase(), [keyword]);

  function renderHighlighted(text: string) {
    if (!matchedKeyword) return text;
    const index = text.toLowerCase().indexOf(matchedKeyword);
    if (index < 0) return text;
    const before = text.slice(0, index);
    const match = text.slice(index, index + matchedKeyword.length);
    const after = text.slice(index + matchedKeyword.length);
    return (
      <>
        {before}
        <mark className="rounded bg-indigo-100 px-0.5 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
          {match}
        </mark>
        {after}
      </>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex w-full flex-col gap-2.5 sm:flex-row">
      <div ref={containerRef} className="relative w-full">
        <input
          value={keyword}
          onChange={(event) => {
            const next = event.target.value;
            setKeyword(next);
            if (!next.trim()) {
              setSuggestions([]);
              setOpen(false);
              setActiveIndex(-1);
              setLoading(false);
            }
          }}
          onKeyDown={onInputKeyDown}
          onFocus={() => {
            if (keyword.trim()) setOpen(true);
          }}
          onCompositionStart={() => {
            setIsComposing(true);
            setOpen(false);
          }}
          onCompositionEnd={(event) => {
            setIsComposing(false);
            setKeyword(event.currentTarget.value);
          }}
          aria-label="歌曲名称"
          className="w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]/90 px-4 py-2.5 text-[15px] outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 dark:focus:ring-indigo-500/20"
          placeholder="输入歌曲名称，例如: Canon in D"
          aria-autocomplete="list"
        />
        {open ? (
          <div className="absolute z-20 mt-2 w-full overflow-hidden rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] shadow-lg shadow-zinc-900/5">
            {loading ? (
              <div className="px-3 py-2 text-sm text-[var(--muted-foreground)]">正在加载建议...</div>
            ) : suggestions.length === 0 ? (
              <div className="px-3 py-2 text-sm text-[var(--muted-foreground)]">无匹配建议</div>
            ) : (
              <ul id="search-suggestion-list" role="listbox" className="max-h-72 overflow-auto py-1">
                {suggestions.map((item, index) => (
                  <li key={`${item.kind}-${item.text}`}>
                    <button
                      type="button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        setKeyword(item.text);
                        submitWithValue(item.text);
                      }}
                      className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm ${
                        index === activeIndex
                          ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                          : "hover:bg-zinc-100/80 dark:hover:bg-zinc-700/60"
                      }`}
                    >
                      <span className="inline-flex rounded border border-[var(--border)] px-1.5 py-0.5 text-xs text-[var(--muted-foreground)]">
                        {item.kind === "title" ? "曲名" : item.kind === "artist" ? "艺术家" : "来源"}
                      </span>
                      <span className="truncate">{renderHighlighted(item.text)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </div>
      <button
        type="submit"
        disabled={isEmpty}
        className="interactive-lift rounded-[var(--radius-md)] bg-[var(--primary)] px-5 py-2.5 text-sm font-medium text-white shadow-[0_10px_20px_-12px_rgba(79,70,229,0.7)] hover:bg-[var(--primary-strong)] active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:bg-[var(--primary)] sm:min-w-24"
      >
        搜索
      </button>
    </form>
  );
}
