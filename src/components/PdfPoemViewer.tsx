import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Lock, ZoomIn, ZoomOut } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import {
  destroyPdfDocument,
  loadPdfDocument,
  renderPdfPageToCanvas,
} from "../lib/pdfTools";

interface PdfPoemViewerProps {
  pdfUrl: string;
  title: string;
  controlledPage?: number | null;
  shielded?: boolean;
}

export const PdfPoemViewer: React.FC<PdfPoemViewerProps> = ({
  pdfUrl,
  title,
  controlledPage,
  shielded = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const docRef = useRef<PDFDocumentProxy | null>(null);

  const [pageNum, setPageNum] = useState(1);
  const [numPages, setNumPages] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setPageNum(1);

    void loadPdfDocument(pdfUrl)
      .then((doc) => {
        if (!active) {
          void destroyPdfDocument(doc);
          return;
        }
        docRef.current = doc;
        setNumPages(doc.numPages);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Unable to load PDF page.");
        setLoading(false);
      });

    return () => {
      active = false;
      if (docRef.current) {
        void destroyPdfDocument(docRef.current);
        docRef.current = null;
      }
    };
  }, [pdfUrl]);

  // Auto-turn PDF page in sync with Read Aloud recitation
  useEffect(() => {
    if (
      typeof controlledPage === "number" &&
      controlledPage >= 1 &&
      controlledPage <= numPages
    ) {
      setPageNum(controlledPage);
    }
  }, [controlledPage, numPages]);

  useEffect(() => {
    const doc = docRef.current;
    const canvas = canvasRef.current;
    const wrap = containerRef.current;
    if (!doc || !canvas || !wrap || loading) return;

    let cancelled = false;
    const baseWidth = Math.max(280, wrap.clientWidth - 20) * zoom;
    void renderPdfPageToCanvas(doc, pageNum, canvas, baseWidth).catch(() => {
      if (!cancelled) setError("Could not render PDF page.");
    });

    return () => {
      cancelled = true;
    };
  }, [pageNum, zoom, loading]);

  return (
    <div
      className="flex flex-col h-full select-none relative"
      onContextMenu={(e) => e.preventDefault()}
      onCopy={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
    >
      <div className="px-4 py-2 border-b border-[#DFA69E]/15 light:border-[#8A5C5A]/15 flex items-center justify-between gap-2 text-xs font-sans">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={pageNum <= 1}
            onClick={() => setPageNum((p) => Math.max(1, p - 1))}
            className="p-1 border border-[#DFA69E]/25 light:border-[#8A5C5A]/25 disabled:opacity-35 cursor-pointer"
            aria-label="Previous PDF page"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono tabular-nums text-[11px] px-1">
            {pageNum} / {numPages}
          </span>
          <button
            type="button"
            disabled={pageNum >= numPages}
            onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
            className="p-1 border border-[#DFA69E]/25 light:border-[#8A5C5A]/25 disabled:opacity-35 cursor-pointer"
            aria-label="Next PDF page"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <span
            className="hidden sm:inline-flex items-center gap-1 ml-1 text-[10px] uppercase tracking-wider text-[#CBB3AC]/80 light:text-[#5D4F52]"
            title="In-site manuscript — downloads & capture disabled"
          >
            <Lock className="w-3 h-3" /> In-Site Shield
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
            className="p-1 border border-[#DFA69E]/25 light:border-[#8A5C5A]/25 cursor-pointer"
            aria-label="Zoom out PDF"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono tabular-nums text-[11px] w-10 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.75, Number((z + 0.15).toFixed(2))))}
            className="p-1 border border-[#DFA69E]/25 light:border-[#8A5C5A]/25 cursor-pointer"
            aria-label="Zoom in PDF"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        className={`flex-1 overflow-auto p-3 flex justify-center items-start bg-black/25 light:bg-[#E7DDD1]/55 relative transition-all duration-300 ${
          shielded ? "blur-md scale-[0.99] opacity-40" : ""
        }`}
        aria-label={`${title} manuscript viewer`}
      >
        {loading && (
          <div className="py-12 text-xs font-sans tracking-wider uppercase text-[#CBB3AC] light:text-[#5D4F52]">
            Opening PDF Manuscript...
          </div>
        )}
        {error && (
          <div className="py-10 px-4 text-center text-xs text-[#DFA69E] light:text-[#9A5B58]">
            {error}
          </div>
        )}
        {!loading && !error && (
          <div className="relative inline-block">
            <canvas
              ref={canvasRef}
              onContextMenu={(e) => e.preventDefault()}
              className="shadow-xl border border-[#DFA69E]/20 light:border-[#8A5C5A]/20 max-w-full pointer-events-none select-none"
            />
            {/* Faint dynamic in-site session watermark over manuscript */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4 opacity-[0.09] select-none overflow-hidden"
            >
              <span className="-rotate-12 font-heading text-xs tracking-[0.28em] uppercase text-[#DFA69E] light:text-[#8E4B45]">
                The Unspoken &middot; In-Site Manuscript
              </span>
              <span className="-rotate-12 self-center font-heading text-xs tracking-[0.28em] uppercase text-[#DFA69E] light:text-[#8E4B45]">
                {title} &middot; Sanctuary Read-Only
              </span>
              <span className="-rotate-12 self-end font-heading text-xs tracking-[0.28em] uppercase text-[#DFA69E] light:text-[#8E4B45]">
                No Export &middot; Calvin Selassie
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
