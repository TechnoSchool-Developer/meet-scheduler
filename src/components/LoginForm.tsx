"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Copy,
  Check,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Video,
} from "lucide-react";

const DEMO_EMAIL = "admin@meetflow.app";
const DEMO_PASS = "MeetFlow@123";

export function LoginForm({ oauthConfigured }: { oauthConfigured: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState(DEMO_EMAIL);
  const [password, setPassword] = useState(DEMO_PASS);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<"email" | "pass" | null>(null);

  async function handleCopy(value: string, field: "email" | "pass") {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1500);
    } catch {
      // ignore
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/40 to-slate-100 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-8 shadow-sm space-y-6">
        {/* Brand */}
        <div className="flex flex-col items-center text-center">
          <div className="h-12 w-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
            <Video className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-4">
            Welcome to MeetFlow
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Sign in to schedule and manage your Google Meet calls.
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@meetflow.app"
                className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                required
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full rounded-lg border border-slate-200 pl-9 pr-10 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium px-4 py-2.5 shadow-sm transition-colors cursor-pointer"
          >
            {loading ? "Signing in..." : "Sign In"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        {oauthConfigured && (
          <>
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-[11px] uppercase">
                <span className="bg-white px-2 text-slate-400">Or</span>
              </div>
            </div>

            <a
              href="/api/auth/google"
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium px-4 py-2.5 transition-colors"
            >
              Continue with Google
            </a>
          </>
        )}

        {/* Demo Login Credentials */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
          <p className="text-xs font-semibold text-slate-700">
            Login Credentials (Demo)
          </p>
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2 bg-white rounded-lg border border-slate-200 px-3 py-1.5">
              <span className="text-slate-600 truncate">
                <strong className="text-slate-800">Email:</strong> {DEMO_EMAIL}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(DEMO_EMAIL, "email")}
                className="text-slate-400 hover:text-blue-600 shrink-0 cursor-pointer"
                title="Copy email"
              >
                {copiedField === "email" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
            <div className="flex items-center justify-between gap-2 bg-white rounded-lg border border-slate-200 px-3 py-1.5">
              <span className="text-slate-600 truncate">
                <strong className="text-slate-800">Password:</strong>{" "}
                {DEMO_PASS}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(DEMO_PASS, "pass")}
                className="text-slate-400 hover:text-blue-600 shrink-0 cursor-pointer"
                title="Copy password"
              >
                {copiedField === "pass" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            You can customize these in <code>.env</code> via{" "}
            <code>ADMIN_EMAIL</code> and <code>ADMIN_PASSWORD</code>.
          </p>
        </div>
      </div>

      {/* Footer Credits */}
      <footer className="mt-6 text-center text-xs text-slate-500 space-y-1">
        <p>
          <span className="font-semibold text-slate-700">MeetFlow</span> · Google
          Meet Scheduling Application
        </p>
        <p className="text-[11px] text-slate-400">
          Built with Next.js, TypeScript, Tailwind CSS, Prisma &amp; Google
          Calendar API
        </p>
      </footer>
    </div>
  );
}
