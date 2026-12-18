import React, { useEffect, useRef, useState } from "react";
import { Check, Link2, Lock, X } from "lucide-react";
import {
  WAX_SEAL_COLORS,
  type PoemItem,
  type WaxSealColor,
} from "../data/poems";

type CardAspect = "4:5" | "1:1" | "9:16" | "9:19";

const ASPECT_DIMS: Record<CardAspect, { label: string; w: number; h: number }> = {
  "4:5": { label: "4:5 Editorial", w: 1080, h: 1350 },
  "1:1": { label: "1:1 Square", w: 1080, h: 1080 },
  "9:16": { label: "9:16 Story", w: 1080, h: 1920 },
  "9:19": { label: "9:19 Wallpaper", w: 1080, h: 2280 },
};

interface QuoteCardModalProps {
  poem: PoemItem | null;
  initialStanzaIndex?: number;
  initialStyle?: "midnight" | "ivory";
  initialSeal?: WaxSealColor;
  onClose: () => void;
}

export const QuoteCardModal: React.FC<QuoteCardModalProps> = ({
  poem,
  initialStanzaIndex = 0,
  initialStyle = "midnight",
  initialSeal = "crimson",
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stanzaIdx, setStanzaIdx] = useState(initialStanzaIndex);
  const [cardStyle, setCardStyle] = useState<"midnight" | "ivory">(initialStyle);
  const [aspect, setAspect] = useState<CardAspect>("4:5");
  const [sealColor, setSealColor] = useState<WaxSealColor>(initialSeal);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setStanzaIdx(initialStanzaIndex);
  }, [initialStanzaIndex, poem]);

  useEffect(() => {
    setCardStyle(initialStyle);
    setSealColor(initialSeal);
  }, [initialStyle, initialSeal]);

  useEffect(() => {
    if (!poem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [poem, onClose]);

  const activeLines =
    poem?.stanzas[stanzaIdx] ?? poem?.stanzas[0] ?? [poem?.excerpt || ""];

  useEffect(() => {
    if (!poem || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { w, h } = ASPECT_DIMS[aspect];
    canvas.width = w;
    canvas.height = h;

    const isDark = cardStyle === "midnight";
    const bg1 = isDark ? "#120B0E" : "#F8F2EA";
    const bg2 = isDark ? "#080608" : "#EDE3D7";
    const textMain = isDark ? "#F3E1D3" : "#1C1618";
    const textMuted = isDark ? "#CBB3AC" : "#625356";
    const accent = isDark ? "#DFA69E" : "#9A5B58";
    const seal = WAX_SEAL_COLORS[sealColor];

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, bg1);
    grad.addColorStop(1, bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = isDark
      ? "rgba(223,166,158,0.28)"
      : "rgba(154,91,88,0.28)";
    ctx.lineWidth = 2;
    ctx.strokeRect(56, 56, w - 112, h - 112);
    ctx.strokeRect(74, 74, w - 148, h - 148);

    // Wax Seal Emblem
    const emblemY = h > 1600 ? 220 : 164;
    ctx.fillStyle = seal.hex;
    ctx.beginPath();
    ctx.arc(w / 2, emblemY, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = seal.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = accent;
    ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      `${poem.number}  ·  ${poem.theme.toUpperCase()}`,
      w / 2,
      emblemY + 78
    );

    ctx.fillStyle = textMain;
    ctx.font = 'italic 400 48px "Cormorant Garamond", Georgia, serif';
    const lineHeight = 74;
    const totalHeight = activeLines.length * lineHeight;
    const startY = Math.max(emblemY + 180, h / 2 - totalHeight / 2);

    activeLines.forEach((line, idx) => {
      ctx.fillText(line, w / 2, startY + idx * lineHeight);
    });

    const divY = startY + totalHeight + 70;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 70, divY);
    ctx.lineTo(w / 2 + 70, divY);
    ctx.stroke();

    ctx.fillStyle = textMain;
    ctx.font = '500 34px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(poem.title, w / 2, divY + 64);

    ctx.fillStyle = textMuted;
    ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("THE UNSPOKEN  ·  CALVIN SELASSIE", w / 2, h - 135);
  }, [poem, stanzaIdx, cardStyle, aspect, sealColor, activeLines]);

  if (!poem) return null;

  const handleCopyInSiteLink = async () => {
    const shareUrl = `${window.location.origin}/?poem=${encodeURIComponent(
      poem.id
    )}&quoteStanza=${stanzaIdx}&cardStyle=${cardStyle}&seal=${sealColor}#sanctuary`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="In-site quote card showcase"
      onClick={onClose}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        className="w-full max-w-3xl border p-5 sm:p-6 shadow-2xl bg-[#0F0A0C] border-[#DFA69E]/28 text-[#F3E1D3] light:bg-[#FBF7F2] light:border-[#8A5C5A]/28 light:text-[#1C1618] grid grid-cols-1 md:grid-cols-[260px_1fr] gap-6 items-center max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* In-Site Canvas Frame Preview */}
        <div className="mx-auto w-[220px] sm:w-[250px] border border-[#DFA69E]/20 light:border-[#8A5C5A]/20">
          <canvas
            ref={canvasRef}
            onContextMenu={(e) => e.preventDefault()}
            className="w-full h-auto block max-h-[420px] object-contain pointer-events-none select-none"
          />
        </div>

        {/* Controls */}
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="font-sans text-xs tracking-[0.2em] uppercase text-[#DFA69E] light:text-[#9A5B58] block mb-1">
                In-Site Quote Frame
              </span>
              <h3 className="font-heading text-2xl font-normal">
                {poem.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 border border-[#DFA69E]/25 text-[#CBB3AC] hover:text-[#DFA69E] light:border-[#8A5C5A]/25 light:text-[#5D4F52] cursor-pointer"
              aria-label="Close quote card modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Stanza selector */}
          <div>
            <p className="font-sans text-xs tracking-wider uppercase text-[#CBB3AC] light:text-[#5D4F52] mb-1.5">
              Select Stanza
            </p>
            <div className="flex flex-wrap gap-1.5">
              {poem.stanzas.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setStanzaIdx(idx)}
                  className={`px-2.5 py-1 text-xs font-sans tracking-wider uppercase border cursor-pointer transition-colors ${
                    stanzaIdx === idx
                      ? "bg-[#DFA69E] text-[#0E090B] border-[#DFA69E] font-semibold light:bg-[#9A5B58] light:text-[#FBF7F2] light:border-[#9A5B58]"
                      : "border-[#DFA69E]/25 text-[#CBB3AC] hover:border-[#DFA69E] light:border-[#8A5C5A]/25 light:text-[#5D4F52]"
                  }`}
                >
                  Stanza {idx + 1}
                </button>
              ))}
            </div>
          </div>

          {/* Aspect Ratio Switcher */}
          <div>
            <p className="font-sans text-xs tracking-wider uppercase text-[#CBB3AC] light:text-[#5D4F52] mb-1.5">
              Frame Proportions
            </p>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(ASPECT_DIMS) as CardAspect[]).map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setAspect(a)}
                  className={`px-2.5 py-1 text-[11px] font-sans tracking-wider uppercase border cursor-pointer ${
                    aspect === a
                      ? "bg-[#DFA69E] text-[#0E090B] border-[#DFA69E] font-semibold light:bg-[#9A5B58] light:text-[#FBF7F2]"
                      : "border-[#DFA69E]/25 text-[#CBB3AC] light:border-[#8A5C5A]/25 light:text-[#5D4F52]"
                  }`}
                >
                  {ASPECT_DIMS[a].label}
                </button>
              ))}
            </div>
          </div>

          {/* Card Paper Theme & Wax Seal Color */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <p className="font-sans text-xs tracking-wider uppercase text-[#CBB3AC] light:text-[#5D4F52] mb-1.5">
                Paper Surface
              </p>
              <div className="flex gap-1.5">
                {(["midnight", "ivory"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setCardStyle(st)}
                    className={`px-2.5 py-1 text-xs font-sans uppercase border cursor-pointer ${
                      cardStyle === st
                        ? "bg-[#DFA69E] text-[#0E090B] border-[#DFA69E] font-semibold light:bg-[#9A5B58] light:text-[#FBF7F2]"
                        : "border-[#DFA69E]/25 text-[#CBB3AC] light:border-[#8A5C5A]/25 light:text-[#5D4F52]"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="font-sans text-xs tracking-wider uppercase text-[#CBB3AC] light:text-[#5D4F52] mb-1.5">
                Wax Seal Stamp
              </p>
              <div className="flex items-center gap-2">
                {(Object.keys(WAX_SEAL_COLORS) as WaxSealColor[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setSealColor(c)}
                    title={WAX_SEAL_COLORS[c].label}
                    aria-label={WAX_SEAL_COLORS[c].label}
                    className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
                      sealColor === c ? "scale-110 ring-2 ring-[#DFA69E]" : "opacity-75"
                    }`}
                    style={{
                      backgroundColor: WAX_SEAL_COLORS[c].hex,
                      borderColor: WAX_SEAL_COLORS[c].border,
                    }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="pt-2 space-y-2">
            <button
              type="button"
              onClick={() => void handleCopyInSiteLink()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-sans font-semibold tracking-wider uppercase bg-[#DFA69E] hover:bg-[#e8b9b1] text-[#0E090B] light:bg-[#9A5B58] light:text-[#FBF7F2] cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <Check className="w-4 h-4" /> In-Site Quote Link Copied
                </>
              ) : (
                <>
                  <Link2 className="w-4 h-4" /> Copy In-Site Quote Link
                </>
              )}
            </button>
            <p className="flex items-center gap-1.5 text-[11px] font-sans text-[#CBB3AC]/80 light:text-[#5D4F52]">
              <Lock className="w-3 h-3 shrink-0" />
              Poems remain protected inside The Unspoken—links open this exact quote card inside the website.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
