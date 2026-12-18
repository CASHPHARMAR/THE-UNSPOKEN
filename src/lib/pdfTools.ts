import * as pdfjsLib from "pdfjs-dist";
import type { PDFDocumentProxy } from "pdfjs-dist";
import workerSrc from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;

export interface ExtractedPdfResult {
  titleSuggestion: string;
  pageCount: number;
  stanzas: string[][];
  rawText: string;
  readTime: string;
}

export async function loadPdfDocument(source: string | ArrayBuffer | Uint8Array): Promise<PDFDocumentProxy> {
  if (typeof source === "string") {
    const task = pdfjsLib.getDocument({ url: source });
    return await task.promise;
  }
  const data = source instanceof Uint8Array ? source : new Uint8Array(source);
  const task = pdfjsLib.getDocument({ data });
  return await task.promise;
}

export async function extractPdfPoemData(
  fileOrData: File | ArrayBuffer | string
): Promise<ExtractedPdfResult> {
  let doc: PDFDocumentProxy;
  let fileNameTitle = "";

  if (typeof fileOrData === "string") {
    doc = await loadPdfDocument(fileOrData);
  } else if (fileOrData instanceof ArrayBuffer) {
    doc = await loadPdfDocument(fileOrData);
  } else {
    fileNameTitle = fileOrData.name.replace(/\.pdf$/i, "").replace(/[-_]+/g, " ").trim();
    const buffer = await fileOrData.arrayBuffer();
    doc = await loadPdfDocument(buffer);
  }

  const pageTexts: string[] = [];
  const allLines: string[] = [];

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    // Group text items by approximate Y coordinate so poem line breaks stay intact
    const items = content.items as Array<{
      str?: string;
      transform?: number[];
      hasEOL?: boolean;
    }>;

    let currentLine = "";
    let lastY: number | null = null;
    const pageLines: string[] = [];

    for (const item of items) {
      const str = item.str ?? "";
      const y = item.transform?.[5] ?? null;

      if (lastY !== null && y !== null && Math.abs(y - lastY) > 4.5) {
        if (currentLine.trim()) {
          pageLines.push(currentLine.trim());
        } else {
          pageLines.push("");
        }
        // Larger vertical gap indicates a stanza break
        if (Math.abs(y - lastY) > 22 && pageLines[pageLines.length - 1] !== "") {
          pageLines.push("");
        }
        currentLine = str;
      } else {
        currentLine += (currentLine && str && !currentLine.endsWith(" ") && !str.startsWith(" ") ? " " : "") + str;
      }
      if (y !== null) lastY = y;
      if (item.hasEOL && currentLine.trim()) {
        pageLines.push(currentLine.trim());
        currentLine = "";
      }
    }
    if (currentLine.trim()) {
      pageLines.push(currentLine.trim());
    }

    pageTexts.push(pageLines.join("\n"));
    allLines.push(...pageLines, "");
  }

  // Build clean stanzas split on blank lines
  const stanzas: string[][] = [];
  let bucket: string[] = [];
  for (const line of allLines) {
    const clean = line.trim();
    if (!clean) {
      if (bucket.length > 0) {
        stanzas.push(bucket);
        bucket = [];
      }
    } else {
      bucket.push(clean);
    }
  }
  if (bucket.length > 0) stanzas.push(bucket);

  const firstLine = stanzas[0]?.[0] || "";
  const titleSuggestion = fileNameTitle || firstLine.slice(0, 60) || "Untitled Poem";
  const rawText = pageTexts.join("\n\n").trim();
  const wordCount = rawText.split(/\s+/).filter(Boolean).length;
  const mins = Math.max(1, Math.round(wordCount / 45));

  const result: ExtractedPdfResult = {
    titleSuggestion,
    pageCount: doc.numPages,
    stanzas: stanzas.length > 0 ? stanzas : [[titleSuggestion]],
    rawText,
    readTime: `${mins} min`,
  };

  await destroyPdfDocument(doc);
  return result;
}

export async function destroyPdfDocument(doc: PDFDocumentProxy): Promise<void> {
  const anyDoc = doc as unknown as {
    destroy?: () => Promise<void>;
    cleanup?: () => Promise<void>;
  };
  if (typeof anyDoc.destroy === "function") {
    await anyDoc.destroy();
  } else if (typeof anyDoc.cleanup === "function") {
    await anyDoc.cleanup();
  }
}

export async function renderPdfPageToCanvas(
  doc: PDFDocumentProxy,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  targetWidth = 680
): Promise<void> {
  const page = await doc.getPage(pageNumber);
  const unscaled = page.getViewport({ scale: 1 });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const scale = (targetWidth / Math.max(1, unscaled.width)) * dpr;
  const viewport = page.getViewport({ scale });

  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
  canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  await page.render({
    canvasContext: ctx,
    canvas,
    viewport,
  }).promise;
}
