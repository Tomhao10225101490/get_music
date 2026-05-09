import { NextResponse } from "next/server";

const allowedDomains = new Set([
  "musescore.com",
  "www.sheetmusicplus.com",
  "sheetmusicplus.com",
  "imslp.org",
  "www.imslp.org",
  "www.qupu123.com",
  "qupu123.com",
  "www.gangqinpu.com",
  "gangqinpu.com",
  "www.everyonepiano.cn",
  "everyonepiano.cn",
  "cpdl.org",
  "www.cpdl.org",
  "mutopiaproject.org",
  "www.mutopiaproject.org",
  "ibiblio.org",
  "www.ibiblio.org",
  "raw.githubusercontent.com",
  "archive.org",
  "www.archive.org",
]);

const timeoutMs = 12000;
const maxBytes = 15 * 1024 * 1024;
const downloadableMimePrefixes = [
  "application/pdf",
  "application/octet-stream",
  "application/vnd.recordare.musicxml",
  "application/vnd.recordare.musicxml+xml",
  "audio/midi",
  "audio/x-midi",
  "text/xml",
  "application/xml",
];

function isAllowed(url: URL) {
  return allowedDomains.has(url.hostname);
}

function buildContentDisposition(mode: "view" | "download", fileName: string) {
  const type = mode === "download" ? "attachment" : "inline";
  const fallback = fileName.replace(/[^\x20-\x7E]/g, "_").replace(/["\\]/g, "_") || "score";
  const encoded = encodeURIComponent(fileName);
  return `${type}; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const source = searchParams.get("url");
  const mode = searchParams.get("mode") === "download" ? "download" : "view";
  const fileName = searchParams.get("name") ?? "score";
  if (!source) {
    return NextResponse.json({ error: "Missing url" }, { status: 400 });
  }
  let url: URL;
  try {
    url = new URL(source);
  } catch {
    return NextResponse.json({ error: "Invalid url" }, { status: 400 });
  }
  if (!isAllowed(url)) {
    return NextResponse.json({ error: "Domain not allowed" }, { status: 403 });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const upstream = await fetch(url.toString(), {
      signal: controller.signal,
      cache: "no-store",
    });
    if (!upstream.ok || !upstream.body) {
      return NextResponse.json({ error: "Upstream failed" }, { status: 502 });
    }
    const contentType = (upstream.headers.get("content-type") ?? "").toLowerCase();
    if (mode === "download") {
      const isHtml = contentType.includes("text/html");
      const isKnownDownloadType = downloadableMimePrefixes.some((prefix) =>
        contentType.startsWith(prefix),
      );
      if (isHtml || !isKnownDownloadType) {
        return NextResponse.json(
          { error: "Source is not a downloadable file" },
          { status: 422 },
        );
      }
    }
    let total = 0;
    const stream = new ReadableStream({
      async start(streamController) {
        const reader = upstream.body!.getReader();
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) {
              total += value.byteLength;
              if (total > maxBytes) throw new Error("File too large");
              streamController.enqueue(value);
            }
          }
          streamController.close();
        } catch (error) {
          streamController.error(error);
        } finally {
          reader.releaseLock();
        }
      },
    });
    const headers = new Headers();
    headers.set("Content-Type", contentType || "application/octet-stream");
    headers.set("Content-Disposition", buildContentDisposition(mode, fileName));
    headers.set("Cache-Control", "private, max-age=300");
    return new Response(stream, { status: 200, headers });
  } catch (error) {
    return NextResponse.json(
      { error: "Proxy error", message: error instanceof Error ? error.message : "unknown" },
      { status: 502 },
    );
  } finally {
    clearTimeout(timer);
  }
}
