"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  musicXmlUrl?: string;
};

type OSMDCtor = new (
  container: HTMLElement,
  options?: Record<string, unknown>,
) => {
  load(xml: string): Promise<void>;
  render(): void;
};

declare global {
  interface Window {
    opensheetmusicdisplay?: {
      OpenSheetMusicDisplay?: OSMDCtor;
    };
  }
}

let osmdScriptPromise: Promise<void> | null = null;

function ensureOsmdScript(): Promise<void> {
  if (window.opensheetmusicdisplay?.OpenSheetMusicDisplay) return Promise.resolve();
  if (osmdScriptPromise) return osmdScriptPromise;
  osmdScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src =
      "https://cdn.jsdelivr.net/npm/opensheetmusicdisplay@1.9.2/build/opensheetmusicdisplay.min.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("OSMD 脚本加载失败"));
    document.head.appendChild(script);
  });
  return osmdScriptPromise;
}

export function ScorePreview({ musicXmlUrl }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "error" | "ready">("idle");
  const [errorText, setErrorText] = useState<string>("");

  useEffect(() => {
    let mounted = true;
    async function render() {
      if (!musicXmlUrl || !containerRef.current) return;
      setStatus("loading");
      setErrorText("");
      try {
        const response = await fetch(musicXmlUrl, { cache: "no-store" });
        if (!response.ok) throw new Error(`加载失败: ${response.status}`);
        const xml = await response.text();
        await ensureOsmdScript();
        const OpenSheetMusicDisplay = window.opensheetmusicdisplay?.OpenSheetMusicDisplay;
        if (!OpenSheetMusicDisplay) throw new Error("OSMD 未就绪");
        if (!mounted || !containerRef.current) return;
        containerRef.current.innerHTML = "";
        const osmd = new OpenSheetMusicDisplay(containerRef.current, {
          autoResize: true,
          drawTitle: true,
        });
        await osmd.load(xml);
        osmd.render();
        setStatus("ready");
      } catch (error) {
        if (!mounted) return;
        setStatus("error");
        setErrorText(error instanceof Error ? error.message : "无法渲染谱面");
      }
    }
    void render();
    return () => {
      mounted = false;
    };
  }, [musicXmlUrl]);

  if (!musicXmlUrl) {
    return (
      <section className="rounded-lg border border-zinc-200 p-4 text-sm text-zinc-600">
        该曲目暂未同步到可预览的 MusicXML 文件。
      </section>
    );
  }

  return (
    <section className="space-y-2 rounded-lg border border-zinc-200 p-4">
      <p className="text-sm font-medium">乐谱预览（OSMD）</p>
      {status === "loading" ? <p className="text-sm text-zinc-600">正在加载乐谱...</p> : null}
      {status === "error" ? <p className="text-sm text-red-600">预览失败：{errorText}</p> : null}
      <div ref={containerRef} className="overflow-auto rounded bg-white p-2" />
    </section>
  );
}
