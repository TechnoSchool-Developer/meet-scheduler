"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Calendar,
  CalendarPlus,
  LayoutDashboard,
  LogOut,
  Settings,
  Video,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { NotificationBell } from "@/components/NotificationBell";

interface AppShellProps {
  children: React.ReactNode;
  user: {
    name: string;
    email: string;
    isGoogleConnected: boolean;
  };
}

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/meetings", label: "Meetings", icon: Calendar },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children, user }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200">
        <div className="flex items-center gap-2.5 px-6 h-16 border-b border-slate-100">
          <div className="h-9 w-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
            <Video className="h-5 w-5" />
          </div>
          <div>
            <p className="font-semibold text-slate-900 leading-tight">MeetFlow</p>
            <p className="text-[11px] text-slate-500">Google Meet Scheduler</p>
          </div>
        </div>

        <div className="p-4">
          <Link
            href="/meetings/new"
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2.5 shadow-sm transition-colors"
          >
            <CalendarPlus className="h-4 w-4" />
            Schedule Meeting
          </Link>
        </div>

        <nav className="flex-1 px-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 space-y-3">
          <Link
            href="/settings"
            className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium border transition-colors ${
              user.isGoogleConnected
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
            }`}
          >
            {user.isGoogleConnected ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Google Calendar Connected</span>
              </>
            ) : (
              <>
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Demo Mode · Connect Google</span>
              </>
            )}
          </Link>

          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-8 w-8 rounded-full bg-slate-200 text-slate-700 text-xs font-semibold flex items-center justify-center uppercase shrink-0">
                {user.name.slice(0, 2)}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-900 truncate">
                  {user.name}
                </p>
                <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-white border-b border-slate-200 px-4 h-14 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-blue-600 text-white flex items-center justify-center">
            <Video className="h-4 w-4" />
          </div>
          <span className="font-semibold text-slate-900 text-sm">MeetFlow</span>
        </Link>
        <div className="flex items-center gap-2">
          <NotificationBell />
          <Link
            href="/meetings/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium px-3 py-1.5"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            Schedule
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        {/* Desktop Top Header */}
        <header className="hidden lg:flex sticky top-0 z-20 h-16 bg-white/90 backdrop-blur border-b border-slate-200 px-8 items-center justify-between">
          <p className="text-xs font-medium text-slate-500">
            MeetFlow Workspace
          </p>
          <div className="flex items-center gap-3">
            <NotificationBell />
            <Link
              href="/meetings/new"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium px-3.5 py-2 shadow-sm transition-colors"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              New Meeting
            </Link>
          </div>
        </header>

        <main className="flex-1 pb-20 lg:pb-10">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-cols-3 h-16">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                active ? "text-blue-600" : "text-slate-500"
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
