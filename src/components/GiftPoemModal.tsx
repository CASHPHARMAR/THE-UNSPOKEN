import React, { useState } from "react";
import { Check, Copy, Mail, X } from "lucide-react";
import type { PoemItem } from "../data/poems";

interface GiftComposeModalProps {
  poem: PoemItem | null;
  onClose: () => void;
}

export const GiftComposeModal: React.FC<GiftComposeModalProps> = ({
  poem,
  onClose,
}) => {
  const [recipient, setRecipient] = useState("");
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState(false);

  if (!poem) return null;

  const shareUrl = `${window.location.origin}/?poem=${encodeURIComponent(
    poem.id
  )}${recipient.trim() ? `&giftTo=${encodeURIComponent(recipient.trim())}` : ""}${
    note.trim() ? `&giftMsg=${encodeURIComponent(note.trim())}` : ""
  }#sanctuary`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-label="Gift a Sealed Poem"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md border p-6 shadow-2xl bg-[#0F0A0C] border-[#DFA69E]/30 text-[#F3E1D3] light:bg-[#FBF7F2] light:border-[#8A5C5A]/30 light:text-[#1C1618]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <span className="font-sans text-xs tracking-[0.2em] uppercase text-[#DFA69E] light:text-[#9A5B58]">
              Wax-Sealed Dedication
            </span>
            <h3 className="font-heading text-2xl mt-0.5">
              Gift “{poem.title}”
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 border border-[#DFA69E]/25 light:border-[#8A5C5A]/25 cursor-pointer"
            aria-label="Close gift modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs font-sans">
          <div>
            <label className="block uppercase tracking-wider text-[#CBB3AC] light:text-[#5D4F52] mb-1">
              For (optional)
            </label>
            <input
              type="text"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="Recipient name..."
              maxLength={40}
              className="w-full px-3 py-2 bg-black/25 border border-[#DFA69E]/25 text-[#F3E1D3] light:bg-white light:border-[#8A5C5A]/25 light:text-[#1C1618]"
            />
          </div>
          <div>
            <label className="block uppercase tracking-wider text-[#CBB3AC] light:text-[#5D4F52] mb-1">
              Envelope Note (optional)
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="I thought of you when reading this..."
              maxLength={140}
              className="w-full px-3 py-2 bg-black/25 border border-[#DFA69E]/25 text-[#F3E1D3] light:bg-white light:border-[#8A5C5A]/25 light:text-[#1C1618] resize-none"
            />
          </div>
          <button
            type="button"
            onClick={() => void copyLink()}
            className="w-full py-2.5 px-4 font-semibold tracking-wider uppercase bg-[#DFA69E] text-[#0E090B] light:bg-[#9A5B58] light:text-[#FBF7F2] flex items-center justify-center gap-2 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4" /> Sealed Link Copied
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" /> Copy Sealed Poem Link
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

interface GiftEnvelopeRevealProps {
  poem: PoemItem | null;
  recipient?: string;
  message?: string;
  onBreakSeal: () => void;
  onDismiss: () => void;
}

export const GiftEnvelopeReveal: React.FC<GiftEnvelopeRevealProps> = ({
  poem,
  recipient,
  message,
  onBreakSeal,
  onDismiss,
}) => {
  if (!poem) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/82"
      role="dialog"
      aria-modal="true"
      aria-label="A Sealed Poem For You"
    >
      <div className="w-full max-w-md border p-8 text-center shadow-2xl bg-[#130C0F] border-[#DFA69E]/35 text-[#F3E1D3] light:bg-[#FBF7F2] light:border-[#8A5C5A]/35 light:text-[#1C1618]">
        <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-[#8f2431] border border-[#DFA69E]/45 flex items-center justify-center shadow-lg">
          <Mail className="w-6 h-6 text-[#F3E1D3]" />
        </div>
        <span className="font-sans text-xs tracking-[0.22em] uppercase text-[#DFA69E] light:text-[#9A5B58] block mb-2">
          {recipient ? `Sealed for ${recipient}` : "A Sealed Poem"}
        </span>
        <h2 className="font-heading text-3xl mb-3">{poem.title}</h2>
        {message && (
          <p className="font-heading italic text-lg text-[#CBB3AC] light:text-[#5D4F52] mb-6 leading-relaxed">
            “{message}”
          </p>
        )}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-5">
          <button
            type="button"
            onClick={onBreakSeal}
            className="w-full sm:w-auto px-6 py-2.5 text-xs font-sans font-semibold tracking-wider uppercase bg-[#DFA69E] text-[#0E090B] light:bg-[#9A5B58] light:text-[#FBF7F2] cursor-pointer"
          >
            Break Wax Seal &amp; Read
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="w-full sm:w-auto px-4 py-2.5 text-xs font-sans tracking-wider uppercase border border-[#DFA69E]/25 light:border-[#8A5C5A]/25 cursor-pointer"
          >
            Enter Sanctuary
          </button>
        </div>
      </div>
    </div>
  );
};
