import fs from "node:fs/promises";
import { createWriteStream } from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import JSZip from "jszip";
import sharp from "sharp";
import SVGtoPDF from "svg-to-pdfkit";
import type { ScoreItem } from "@/types/score";
import { evaluateEligibility } from "./eligibility";
import { prisma } from "./db";
import { logEvent } from "./observability";

const generatedRoot = path.join(process.cwd(), ".generated-assets");

type GeneratedResult = {
  mode: "pdf" | "zip";
  filePath: string;
  mimeType: string;
  fileName: string;
};

type RenderProfile = "fast" | "hd";

type RenderedSheet = {
  pagesSvg: string[];
};

async function ensureDir() {
  await fs.mkdir(generatedRoot, { recursive: true });
}

function sanitizeName(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, "_").slice(0, 80) || "score";
}

function buildFallbackMusicXml(score: ScoreItem): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="3.1">
  <work><work-title>${score.title}</work-title></work>
  <identification>
    <creator type="composer">${score.artist}</creator>
    <rights>${score.copyrightNotice}</rights>
  </identification>
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes>
        <divisions>1</divisions>
        <key><fifths>0</fifths></key>
        <time><beats>4</beats><beat-type>4</beat-type></time>
        <clef><sign>G</sign><line>2</line></clef>
      </attributes>
      <direction placement="above"><direction-type><words>Auto generated score</words></direction-type></direction>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
    </measure>
  </part>
</score-partwise>`;
}

async function loadMusicXmlSource(score: ScoreItem): Promise<string> {
  const candidate = score.downloadUrl || score.previewUrl;
  if (candidate && /(\.musicxml|\.xml|\.mxl)(\?|$)/i.test(candidate)) {
    const response = await fetch(candidate, { cache: "no-store" });
    if (response.ok) {
      if (/\.mxl(\?|$)/i.test(candidate)) {
        const buf = Buffer.from(await response.arrayBuffer());
        const zip = await JSZip.loadAsync(buf);
        const firstXml = Object.keys(zip.files).find((name) => name.toLowerCase().endsWith(".xml"));
        if (firstXml) return await zip.files[firstXml].async("text");
      }
      return await response.text();
    }
  }
  return buildFallbackMusicXml(score);
}

async function renderMusicXmlToSvgPages(score: ScoreItem): Promise<RenderedSheet> {
  const xml = await loadMusicXmlSource(score);
  try {
    const dynamicImport = new Function("s", "return import(s)") as (s: string) => Promise<unknown>;
    const wasmPkg = (await dynamicImport("verovio/wasm")) as { default?: () => Promise<unknown> };
    const esmPkg = (await dynamicImport("verovio/esm")) as {
      VerovioToolkit?: new (m: unknown) => {
        loadData: (data: string) => void;
        getPageCount: () => number;
        renderToSVG: (page: number, opts?: Record<string, unknown>) => string;
      };
    };
    const moduleFactory = wasmPkg.default;
    if (!moduleFactory || !esmPkg.VerovioToolkit) {
      throw new Error("Verovio module missing");
    }
    const verovioModule = await moduleFactory();
    const toolkit = new esmPkg.VerovioToolkit(verovioModule);
    toolkit.loadData(xml);
    const pageCount = Math.max(1, toolkit.getPageCount());
    const pagesSvg: string[] = [];
    for (let i = 1; i <= pageCount; i += 1) {
      pagesSvg.push(toolkit.renderToSVG(i, { scale: 45 }));
    }
    return { pagesSvg };
  } catch (error) {
    logEvent("warn", "generated.verovio_unavailable_fallback_svg", {
      scoreId: score.id,
      reason: error instanceof Error ? error.message : "unknown",
    });
    return {
      pagesSvg: [
        `<svg xmlns="http://www.w3.org/2000/svg" width="794" height="1123" viewBox="0 0 794 1123">
  <rect width="100%" height="100%" fill="white"/>
  <text x="60" y="90" font-size="36" font-family="Arial">${score.title}</text>
  <text x="60" y="130" font-size="20" font-family="Arial">${score.artist}</text>
  <text x="60" y="170" font-size="16" font-family="Arial">Auto-generated fallback sheet page</text>
  <line x1="60" y1="260" x2="734" y2="260" stroke="black" stroke-width="2"/>
  <line x1="60" y1="285" x2="734" y2="285" stroke="black" stroke-width="2"/>
  <line x1="60" y1="310" x2="734" y2="310" stroke="black" stroke-width="2"/>
  <line x1="60" y1="335" x2="734" y2="335" stroke="black" stroke-width="2"/>
  <line x1="60" y1="360" x2="734" y2="360" stroke="black" stroke-width="2"/>
  <circle cx="140" cy="322" r="10" fill="black"/>
  <circle cx="200" cy="297" r="10" fill="black"/>
  <circle cx="260" cy="347" r="10" fill="black"/>
  <circle cx="320" cy="310" r="10" fill="black"/>
</svg>`,
      ],
    };
  }
}

async function generatePdfFromSvgPages(pagesSvg: string[], outPath: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const doc = new PDFDocument({ autoFirstPage: false, margin: 0 });
    const stream = createWriteStream(outPath);
    doc.pipe(stream);
    pagesSvg.forEach((svg) => {
      doc.addPage({ size: "A4", margin: 0 });
      SVGtoPDF(doc, svg, 0, 0, { assumePt: true });
    });
    doc.end();
    stream.on("finish", () => resolve());
    stream.on("error", (error: Error) => reject(error));
  });
}

function densityByProfile(profile: RenderProfile): number {
  return profile === "fast" ? 120 : 220;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  mapper: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const result: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    while (true) {
      const idx = next;
      next += 1;
      if (idx >= items.length) return;
      result[idx] = await mapper(items[idx], idx);
    }
  });
  await Promise.all(workers);
  return result;
}

async function generateZipFallbackWithProfile(
  score: ScoreItem,
  pagesSvg: string[],
  outPath: string,
  profile: RenderProfile,
): Promise<void> {
  const zip = new JSZip();
  const density = densityByProfile(profile);
  const isLarge = pagesSvg.length >= 8;
  const maxConcurrency = Number(process.env.PNG_RENDER_MAX_CONCURRENCY ?? (isLarge ? 2 : 4));
  const pngBuffers = await mapWithConcurrency(pagesSvg, maxConcurrency, async (svg) => {
    return sharp(Buffer.from(svg, "utf-8"), { density })
      .png({ compressionLevel: 9, adaptiveFiltering: true })
      .toBuffer();
  });
  pngBuffers.forEach((png, idx) => {
    zip.file(`page-${String(idx + 1).padStart(3, "0")}.png`, png);
  });
  zip.file(
    "README.txt",
    `Title: ${score.title}\nArtist: ${score.artist}\nFallback: PNG+ZIP\nProfile: ${profile}\nDensity: ${density}\n`,
  );
  const content = await zip.generateAsync({ type: "nodebuffer" });
  await fs.writeFile(outPath, content);
}

async function recordAudit(scoreId: string, allow: boolean, reason: string) {
  if (!process.env.DATABASE_URL) return;
  await prisma.eligibilityAudit.create({
    data: {
      scoreId,
      decision: allow ? "ALLOW" : "DENY",
      reason,
      policyVersion: "v1",
    },
  });
}

export async function ensureGeneratedAsset(
  score: ScoreItem,
  options?: { profile?: RenderProfile },
): Promise<GeneratedResult | null> {
  const eligibility = evaluateEligibility(score);
  await recordAudit(score.id, eligibility.status === "allowed", eligibility.reason);
  if (eligibility.status === "blocked") return null;

  await ensureDir();
  const safe = sanitizeName(score.title);
  const sourceSha = score.sourceSha ?? "nosha";
  const profile = options?.profile ?? "hd";
  const cacheBase = `${score.id}-${sourceSha}-pdf_first-${profile}-${safe}`;
  const pdfPath = path.join(generatedRoot, `${cacheBase}.pdf`);
  const zipPath = path.join(generatedRoot, `${cacheBase}.zip`);
  try {
    await fs.access(pdfPath);
    return {
      mode: "pdf",
      filePath: pdfPath,
      mimeType: "application/pdf",
      fileName: `${safe}.pdf`,
    };
  } catch {}

  const job =
    process.env.DATABASE_URL
      ? await prisma.generateJob.create({
          data: { scoreId: score.id, strategy: "pdf_first", status: "RUNNING" },
        })
      : null;

  try {
    const rendered = await renderMusicXmlToSvgPages(score);
    await generatePdfFromSvgPages(rendered.pagesSvg, pdfPath);
    if (process.env.DATABASE_URL) {
      await prisma.generatedAsset.create({
        data: {
          scoreId: score.id,
          assetType: "PDF",
          mimeType: "application/pdf",
          storagePath: pdfPath,
          status: "READY",
        },
      });
      if (job) {
        await prisma.generateJob.update({
          where: { id: job.id },
          data: { status: "SUCCEEDED", finishedAt: new Date() },
        });
      }
    }
    return {
      mode: "pdf",
      filePath: pdfPath,
      mimeType: "application/pdf",
      fileName: `${safe}.pdf`,
    };
  } catch (error) {
    logEvent("warn", "generated.pdf_failed", {
      scoreId: score.id,
      profile,
      reason: error instanceof Error ? error.message : "unknown",
    });
  }

  try {
    const rendered = await renderMusicXmlToSvgPages(score);
    await generateZipFallbackWithProfile(score, rendered.pagesSvg, zipPath, profile);
    if (process.env.DATABASE_URL) {
      await prisma.generatedAsset.create({
        data: {
          scoreId: score.id,
          assetType: "ZIP",
          mimeType: "application/zip",
          storagePath: zipPath,
          status: "READY",
        },
      });
      if (job) {
        await prisma.generateJob.update({
          where: { id: job.id },
          data: { status: "SUCCEEDED", finishedAt: new Date() },
        });
      }
    }
    return {
      mode: "zip",
      filePath: zipPath,
      mimeType: "application/zip",
      fileName: `${safe}.zip`,
    };
  } catch (error) {
    logEvent("error", "generated.zip_failed", {
      scoreId: score.id,
      profile,
      reason: error instanceof Error ? error.message : "unknown",
    });
    if (process.env.DATABASE_URL) {
      await prisma.generatedAsset.create({
        data: {
          scoreId: score.id,
          assetType: "ZIP",
          mimeType: "application/zip",
          storagePath: zipPath,
          status: "FAILED",
          errorMessage: error instanceof Error ? error.message : "unknown",
        },
      });
      if (job) {
        await prisma.generateJob.update({
          where: { id: job.id },
          data: {
            status: "FAILED",
            finishedAt: new Date(),
            errorMessage: error instanceof Error ? error.message : "unknown",
          },
        });
      }
    }
    logEvent("error", "generated.asset_failed", {
      scoreId: score.id,
      sourceSha,
      profile,
      reason: error instanceof Error ? error.message : "unknown",
    });
    throw error;
  }
}
