import React, { useState } from "react";
import { Download } from "lucide-react";
import { usePWAInstall, useOnlineStatus } from "../hooks/usePWAInstall";

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-sans tracking-wider uppercase border border-[#DFA69E]/35 text-[#DFA69E] hover:bg-[#DFA69E] hover:text-[#0E090B] light:border-[#9A5B58]/40 light:text-[#9A5B58] light:hover:bg-[#9A5B58] light:hover:text-[#FBF7F2] transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        Install Keepsake App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-sans tracking-wider uppercase border border-[#DFA69E]/35 text-[#DFA69E] light:border-[#9A5B58]/40 light:text-[#9A5B58] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Add to Home Screen
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 pointer-events-auto"
            role="dialog"
            aria-modal="true"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm border p-6 shadow-2xl bg-[#0F0A0C] border-[#DFA69E]/28 text-[#F3E1D3] light:bg-[#FBF7F2] light:border-[#8A5C5A]/25 light:text-[#1C1618]"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-heading text-2xl font-normal mb-2">
                Install on iPhone or iPad
              </h3>
              <p className="font-sans text-sm leading-relaxed text-[#CBB3AC] light:text-[#5D4F52] mb-5">
                1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
                <br />
                2. Scroll down and select <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2 text-xs font-sans font-semibold tracking-wider uppercase bg-[#DFA69E] text-[#0E090B] light:bg-[#9A5B58] light:text-[#FBF7F2] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 border text-xs font-sans tracking-wider uppercase bg-[#0F0A0C]/95 border-[#DFA69E]/40 text-[#DFA69E] light:bg-[#FBF7F2] light:border-[#9A5B58]/40 light:text-[#9A5B58]"
    >
      Offline Reading Mode &middot; Cached Anthology Active
    </div>
  );
};
