import * as pdfjsLib from "pdfjs-dist";
import type { PDFDocumentProxy } from "pdfjs-dist";
import workerSrc from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;

export interface ExtractedPdfResult {
  titleSuggestion: string;
  pageCount: number;
  stanzas: string[][];
  stanzaPageMap: number[];
  rawText: string;
  readTime: string;
  ocrPageImages?: string[];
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

async function renderPageToJpegDataUrl(
  doc: PDFDocumentProxy,
  pageNumber: number
): Promise<string | null> {
  try {
    const page = await doc.getPage(pageNumber);
    const unscaled = page.getViewport({ scale: 1 });
    const scale = Math.min(2, 1100 / Math.max(1, unscaled.width));
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, canvas, viewport }).promise;
    return canvas.toDataURL("image/jpeg", 0.86);
  } catch {
    return null;
  }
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
  const allTaggedLines: Array<{ line: string; page: number }> = [];

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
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
    for (const line of pageLines) {
      allTaggedLines.push({ line, page: p });
    }
    allTaggedLines.push({ line: "", page: p });
  }

  const stanzas: string[][] = [];
  const stanzaPageMap: number[] = [];
  let bucket: string[] = [];
  let bucketPage = 1;

  for (const entry of allTaggedLines) {
    const clean = entry.line.trim();
    if (!clean) {
      if (bucket.length > 0) {
        stanzas.push(bucket);
        stanzaPageMap.push(bucketPage);
        bucket = [];
      }
    } else {
      if (bucket.length === 0) {
        bucketPage = entry.page;
      }
      bucket.push(clean);
    }
  }
  if (bucket.length > 0) {
    stanzas.push(bucket);
    stanzaPageMap.push(bucketPage);
  }

  const firstLine = stanzas[0]?.[0] || "";
  const titleSuggestion = fileNameTitle || firstLine.slice(0, 60) || "Untitled Poem";
  const rawText = pageTexts.join("\n\n").trim();
  const wordCount = rawText.split(/\s+/).filter(Boolean).length;
  const mins = Math.max(1, Math.round(wordCount / 45));

  // If scanned image PDF has no selectable text, capture first 2 pages as JPEGs for vision OCR
  let ocrPageImages: string[] | undefined;
  if (!rawText) {
    const captured: string[] = [];
    const maxPages = Math.min(2, doc.numPages);
    for (let p = 1; p <= maxPages; p++) {
      const img = await renderPageToJpegDataUrl(doc, p);
      if (img) captured.push(img);
    }
    if (captured.length > 0) {
      ocrPageImages = captured;
    }
  }

  const result: ExtractedPdfResult = {
    titleSuggestion,
    pageCount: doc.numPages,
    stanzas: stanzas.length > 0 ? stanzas : [[titleSuggestion]],
    stanzaPageMap: stanzaPageMap.length > 0 ? stanzaPageMap : [1],
    rawText,
    readTime: `${mins} min`,
    ocrPageImages,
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
