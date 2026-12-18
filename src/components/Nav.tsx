import React, { useState } from "react";

interface NavProps {
  activeSection: "prologue" | "hero" | "poems" | "about";
  onNavigate: (targetProgress: number) => void;
  onOpenGuidelines: () => void;
}

export const Nav: React.FC<NavProps> = ({
  activeSection,
  onNavigate,
  onOpenGuidelines,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: {
    id: "prologue" | "hero" | "poems" | "about";
    label: string;
    progress: number;
  }[] = [
    { id: "prologue", label: "Home", progress: 0 },
    { id: "hero", label: "Volume", progress: 0.34 },
    { id: "poems", label: "Poems", progress: 0.6 },
    { id: "about", label: "About", progress: 0.94 },
  ];

  const handleLinkClick = (progress: number) => {
    setMobileMenuOpen(false);
    onNavigate(progress);
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-40 bg-[#0B080A]/92 border-b border-[#DFA69E]/18 light:bg-[#F4EDE4]/92 light:border-[#8A5C5A]/20 transition-colors duration-300">
      <nav
        className="max-w-7xl mx-auto px-6 sm:px-8 h-16 sm:h-18 flex items-center justify-between gap-8"
        aria-label="Main Navigation"
      >
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleLinkClick(0)}
          className="font-heading text-xl sm:text-2xl font-medium tracking-[0.16em] uppercase whitespace-nowrap shrink-0 transition-colors duration-200 text-[#F3E1D3] hover:text-[#DFA69E] light:text-[#1C1618] light:hover:text-[#9A5B58] cursor-pointer"
          aria-label="The Unspoken - Return to Prologue"
        >
          The Unspoken
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <div className="hidden md:flex items-center gap-8">
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleLinkClick(item.progress)}
                className={`font-sans text-xs tracking-[0.18em] uppercase whitespace-nowrap shrink-0 transition-colors duration-200 cursor-pointer pb-0.5 border-b ${
                  isActive
                    ? "text-[#DFA69E] border-[#DFA69E] light:text-[#9A5B58] light:border-[#9A5B58]"
                    : "text-[#CBB3AC] border-transparent hover:text-[#DFA69E] light:text-[#5D4F52] light:hover:text-[#9A5B58]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={onOpenGuidelines}
            className="font-sans text-xs tracking-[0.18em] uppercase whitespace-nowrap shrink-0 transition-colors duration-200 cursor-pointer pb-0.5 border-b border-transparent text-[#CBB3AC] hover:text-[#DFA69E] light:text-[#5D4F52] light:hover:text-[#9A5B58]"
          >
            Guidelines
          </button>
        </div>

        {/* Zone 3: Single Primary Action & Mobile Drawer Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleLinkClick(0.6)}
            className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-sans font-semibold tracking-wider uppercase whitespace-nowrap shrink-0 bg-[#DFA69E] hover:bg-[#e8b9b1] text-[#0E090B] light:bg-[#9A5B58] light:hover:bg-[#824B48] light:text-[#FBF7F2] transition-colors duration-200 cursor-pointer"
          >
            Explore Poems
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden p-2 text-[#F3E1D3] hover:text-[#DFA69E] light:text-[#1C1618] light:hover:text-[#9A5B58] transition-colors duration-200 cursor-pointer"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? (
              <svg
                className="w-5 h-5 stroke-current"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <path d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg
                className="w-5 h-5 stroke-current"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden px-6 pt-3 pb-6 space-y-3 border-b bg-[#0B080A] border-[#DFA69E]/20 text-[#F3E1D3] light:bg-[#F4EDE4] light:border-[#8A5C5A]/20 light:text-[#1C1618]">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleLinkClick(item.progress)}
              className={`block w-full text-left py-2 text-sm font-sans tracking-widest uppercase transition-colors ${
                activeSection === item.id
                  ? "text-[#DFA69E] light:text-[#9A5B58]"
                  : "text-[#CBB3AC] light:text-[#5D4F52]"
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenGuidelines();
            }}
            className="block w-full text-left py-2 text-sm font-sans tracking-widest uppercase text-[#CBB3AC] hover:text-[#DFA69E] light:text-[#5D4F52] light:hover:text-[#9A5B58]"
          >
            Guidelines
          </button>
        </div>
      )}
    </header>
  );
};
