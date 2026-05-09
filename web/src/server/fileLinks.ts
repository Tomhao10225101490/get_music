const directFileExt = [".pdf", ".musicxml", ".xml", ".mxl", ".mid", ".midi"];

export function isLikelyDirectFileUrl(value?: string): boolean {
  if (!value) return false;
  try {
    const url = new URL(value);
    const lowerPath = url.pathname.toLowerCase();
    return directFileExt.some((ext) => lowerPath.endsWith(ext));
  } catch {
    return false;
  }
}

export function buildDirectProxyUrl(params: {
  mode: "view" | "download";
  fileName: string;
  sourceUrl: string;
}): string {
  return `/api/files/direct?mode=${params.mode}&name=${encodeURIComponent(params.fileName)}&url=${encodeURIComponent(params.sourceUrl)}`;
}
