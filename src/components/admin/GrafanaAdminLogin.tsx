import React, { useState } from "react";
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { isSupabaseConfigured } from "../../lib/supabase";
import { signInAdmin, type AdminSession } from "../../services/poetryBackend";

interface GrafanaAdminLoginProps {
  onSuccess: (session: AdminSession) => void;
  onBack: () => void;
}

export const GrafanaAdminLogin: React.FC<GrafanaAdminLoginProps> = ({
  onSuccess,
  onBack,
}) => {
  const [identifier, setIdentifier] = useState("calvin@theunspoken.art");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent, bypass = false) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await signInAdmin(identifier, password, bypass);
      if (res.session) {
        onSuccess(res.session);
      } else {
        setError(res.error || "Unable to sign in.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#111217] text-[#ccccdc] font-sans flex flex-col justify-between">
      {/* Subtle Grafana-inspired top radial ember glow */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "radial-gradient(ellipse 70% 42% at 50% 0%, rgba(255, 136, 36, 0.14), rgba(242, 73, 92, 0.05) 45%, transparent 72%)",
        }}
      />

      {/* Minimal Top Bar */}
      <div className="relative z-10 px-6 py-4 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#9fa7b3] hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to 3D Sanctuary
        </button>
        <span className="font-mono text-xs text-[#8e95a2]">
          {isSupabaseConfigured ? "Supabase Auth Ready" : "Studio Preview Mode"}
        </span>
      </div>

      {/* Centered Grafana-Inspired Login Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-[420px] bg-[#181b1f] border border-[#2c3235] rounded p-7 sm:p-8 shadow-2xl">
          {/* Emblem & Title */}
          <div className="flex flex-col items-center text-center mb-7">
            <div className="w-12 h-12 mb-4 flex items-center justify-center">
              <svg
                viewBox="0 0 64 64"
                className="w-12 h-12"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient
                    id="grafanaEmber"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor="#FFF08A" />
                    <stop offset="50%" stopColor="#FF9830" />
                    <stop offset="100%" stopColor="#F2495C" />
                  </linearGradient>
                </defs>
                <path
                  d="M32 6l4.5 8.5 9.6-2.4-2.4 9.6L52 26l-8.3 4.3 2.4 9.6-9.6-2.4L32 46l-4.5-8.5-9.6 2.4 2.4-9.6L12 26l8.3-4.3-2.4-9.6 9.6 2.4L32 6z"
                  fill="none"
                  stroke="url(#grafanaEmber)"
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                />
                <circle
                  cx="32"
                  cy="26"
                  r="6.5"
                  fill="url(#grafanaEmber)"
                />
                <path
                  d="M16 50c6-5 11-5 16-1 5-4 10-4 16 1"
                  fill="none"
                  stroke="#FF9830"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <h1 className="text-[22px] font-semibold tracking-tight text-white">
              Welcome to The Unspoken
            </h1>
            <p className="text-xs text-[#8e95a2] mt-1">
              Author Studio &middot; Poetry Anthology Console
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-sm bg-[#e02f44]/12 border border-[#e02f44]/40 text-xs text-[#ff8a96]">
              {error}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e, false)} className="space-y-4">
            <div>
              <label
                htmlFor="grafana-user"
                className="block text-xs font-medium text-[#ccccdc] mb-1.5"
              >
                Email or username
              </label>
              <input
                id="grafana-user"
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="email or username"
                required
                className="w-full h-9 px-3 text-sm bg-[#111217] border border-[#2c3235] rounded-sm text-white placeholder:text-[#6e7681] focus:outline-none focus:border-[#3871dc]"
              />
            </div>

            <div>
              <label
                htmlFor="grafana-pass"
                className="block text-xs font-medium text-[#ccccdc] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="grafana-pass"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password (optional in preview)"
                  className="w-full h-9 pl-3 pr-9 text-sm bg-[#111217] border border-[#2c3235] rounded-sm text-white placeholder:text-[#6e7681] focus:outline-none focus:border-[#3871dc]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8e95a2] hover:text-white cursor-pointer"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-9 rounded-sm bg-[#3871dc] hover:bg-[#4980e8] text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
            >
              <Lock className="w-3.5 h-3.5" />
              {loading ? "Signing in..." : "Log in"}
            </button>
          </form>

          {/* Divider */}
          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-[#2c3235]" />
            <span className="text-[11px] uppercase tracking-wider text-[#6e7681]">
              or
            </span>
            <div className="h-px flex-1 bg-[#2c3235]" />
          </div>

          <button
            type="button"
            onClick={(e) => void handleSubmit(e, true)}
            disabled={loading}
            className="w-full h-9 rounded-sm bg-[#22252b] hover:bg-[#2a2e36] border border-[#2c3235] text-xs font-medium text-[#ccccdc] hover:text-white transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-4 h-4 text-[#FF9830]" />
            Continue to Author Studio (Security Later)
          </button>
        </div>
      </main>

      {/* Grafana-style minimal footer */}
      <footer className="relative z-10 px-6 py-4 text-center text-[11px] text-[#6e7681]">
        The Unspoken Studio &middot; Grafana-inspired CMS Interface
      </footer>
    </div>
  );
};
