"use client";

import { useState } from "react";
import { CheckCircle2, AlertCircle, ExternalLink, Save } from "lucide-react";
import { COMMON_TIMEZONES, DAY_NAMES, DURATION_PRESETS } from "@/lib/timezones";

interface Rule {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  isActive: boolean;
}

export function SettingsClient({
  initialUser,
  oauthConfigured,
  initialRules,
  statusMessage,
  errorMessage,
}: {
  initialUser: {
    name: string;
    email: string;
    timezone: string;
    defaultDuration: number;
    isGoogleConnected: boolean;
  };
  oauthConfigured: boolean;
  initialRules: Rule[];
  statusMessage?: string | null;
  errorMessage?: string | null;
}) {
  const [name, setName] = useState(initialUser.name);
  const [timezone, setTimezone] = useState(initialUser.timezone);
  const [defaultDuration, setDefaultDuration] = useState(
    initialUser.defaultDuration
  );
  const [isConnected, setIsConnected] = useState(initialUser.isGoogleConnected);
  const [rules, setRules] = useState<Rule[]>(initialRules);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedBanner(false);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          timezone,
          defaultDuration,
          availabilityRules: rules,
        }),
      });
      if (res.ok) {
        setSavedBanner(true);
        setTimeout(() => setSavedBanner(false), 3000);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDisconnect() {
    if (!confirm("Disconnect Google Calendar? New meetings will use demo links until you reconnect.")) {
      return;
    }
    const res = await fetch("/api/auth/disconnect", { method: "POST" });
    if (res.ok) {
      setIsConnected(false);
    }
  }

  function updateRule(dayOfWeek: number, patch: Partial<Rule>) {
    setRules((prev) =>
      prev.map((r) => (r.dayOfWeek === dayOfWeek ? { ...r, ...patch } : r))
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Settings
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Connect Google Calendar, set your default meeting preferences, and
          configure working hours.
        </p>
      </div>

      {statusMessage && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-sm text-red-800 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {errorMessage}
        </div>
      )}

      {/* Google Calendar Connection */}
      <section className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              Google Calendar &amp; Meet Integration
              {isConnected ? (
                <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium">
                  Connected
                </span>
              ) : (
                <span className="rounded-full bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-0.5 text-[11px] font-medium">
                  Not Connected
                </span>
              )}
            </h2>
            <p className="text-xs text-slate-500">
              {isConnected
                ? `Connected as ${initialUser.email}. Every new meeting creates a real Google Meet link and sends invites.`
                : "Connect your Google account to automatically generate real Google Meet links, check free/busy conflicts, and send calendar invites."}
            </p>
          </div>

          <div className="shrink-0">
            {isConnected ? (
              <button
                type="button"
                onClick={handleDisconnect}
                className="rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-600 text-xs font-medium px-4 py-2 cursor-pointer"
              >
                Disconnect
              </button>
            ) : oauthConfigured ? (
              <a
                href="/api/auth/google"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium px-4 py-2.5 shadow-sm"
              >
                Connect Google Calendar
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : (
              <span className="inline-block rounded-lg bg-slate-100 text-slate-600 text-xs font-medium px-3 py-2">
                Add credentials to .env
              </span>
            )}
          </div>
        </div>

        {!oauthConfigured && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600 space-y-2">
            <p className="font-semibold text-slate-800">
              How to enable real Google Meet links:
            </p>
            <ol className="list-decimal list-inside space-y-1">
              <li>
                Create a project in Google Cloud Console and enable the{" "}
                <strong>Google Calendar API</strong>.
              </li>
              <li>
                Create an <strong>OAuth 2.0 Client ID (Web application)</strong>{" "}
                with redirect URI:{" "}
                <code className="bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[11px]">
                  http://localhost:3000/api/auth/google/callback
                </code>
              </li>
              <li>
                Copy your Client ID &amp; Secret into{" "}
                <code className="bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[11px]">
                  .env
                </code>{" "}
                as <code>GOOGLE_CLIENT_ID</code> and{" "}
                <code>GOOGLE_CLIENT_SECRET</code>, then restart the server.
              </li>
            </ol>
          </div>
        )}
      </section>

      {/* Preferences & Working Hours */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-white border border-slate-200 p-6 shadow-xs space-y-6"
      >
        <div className="space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            Host Preferences
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Display Name
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Default Timezone
              </label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {COMMON_TIMEZONES.map((tz) => (
                  <option key={tz.value} value={tz.value}>
                    {tz.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Default Meeting Duration
            </label>
            <div className="flex flex-wrap gap-2">
              {DURATION_PRESETS.map((min) => (
                <button
                  key={min}
                  type="button"
                  onClick={() => setDefaultDuration(min)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    defaultDuration === min
                      ? "border-blue-600 bg-blue-50 text-blue-700"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {min} min
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">
            Working Hours
          </h2>
          <div className="divide-y divide-slate-100">
            {rules.map((rule) => (
              <div
                key={rule.dayOfWeek}
                className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
              >
                <label className="inline-flex items-center gap-2.5 text-sm text-slate-800 cursor-pointer w-36">
                  <input
                    type="checkbox"
                    checked={rule.isActive}
                    onChange={(e) =>
                      updateRule(rule.dayOfWeek, { isActive: e.target.checked })
                    }
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  {DAY_NAMES[rule.dayOfWeek]}
                </label>

                {rule.isActive ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      value={rule.startTime}
                      onChange={(e) =>
                        updateRule(rule.dayOfWeek, {
                          startTime: e.target.value,
                        })
                      }
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                    />
                    <span className="text-xs text-slate-400">to</span>
                    <input
                      type="time"
                      value={rule.endTime}
                      onChange={(e) =>
                        updateRule(rule.dayOfWeek, { endTime: e.target.value })
                      }
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                ) : (
                  <span className="text-xs text-slate-400">Unavailable</span>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-slate-100">
          {savedBanner ? (
            <span className="text-xs font-medium text-emerald-600 flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" />
              Settings saved
            </span>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium px-5 py-2 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </form>
    </div>
  );
}
