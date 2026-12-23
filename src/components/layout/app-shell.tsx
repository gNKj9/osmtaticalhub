"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Crosshair,
  Dumbbell,
  LogOut,
  Shield,
  Swords,
  TrendingUp,
} from "lucide-react";
import { useSlots } from "@/context/slot-context";
import { TopSlotSelector } from "@/components/layout/top-slot-selector";
import type { TrainingSessionDTO } from "@/lib/training-validation";

const NAV_ITEMS = [
  {
    href: "/slots",
    label: "Slots",
    icon: Shield,
  },
  {
    href: "/contra-taticas",
    label: "Contra-Táticas",
    icon: Swords,
  },
  {
    href: "/mercado",
    label: "Mercado",
    icon: TrendingUp,
  },
  {
    href: "/treinos",
    label: "Treinos",
    icon: Dumbbell,
  },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { slots } = useSlots();
  const [activeSessions, setActiveSessions] = useState<TrainingSessionDTO[]>(
    []
  );
  const [hasExpiredTraining, setHasExpiredTraining] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const isLoginRoute = pathname === "/login";

  const fetchActiveTrainings = useCallback(async () => {
    if (isLoginRoute) return;
    try {
      const res = await fetch("/api/trainings?status=ACTIVE", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { sessions: TrainingSessionDTO[] };
      setActiveSessions(data.sessions);
    } catch {
      // Silent network retry on next poll
    }
  }, [isLoginRoute]);

  useEffect(() => {
    if (isLoginRoute) return;
    void fetchActiveTrainings();
    const poll = setInterval(() => {
      void fetchActiveTrainings();
    }, 30_000);

    function handleTrainingsChanged() {
      void fetchActiveTrainings();
    }
    window.addEventListener("osm:trainings-changed", handleTrainingsChanged);

    return () => {
      clearInterval(poll);
      window.removeEventListener(
        "osm:trainings-changed",
        handleTrainingsChanged
      );
    };
  }, [isLoginRoute, fetchActiveTrainings]);

  useEffect(() => {
    if (isLoginRoute) return;
    function recomputeExpired() {
      const nowMs = Date.now();
      const anyExpired = activeSessions.some(
        (s) => s.status === "ACTIVE" && nowMs >= new Date(s.endsAt).getTime()
      );
      setHasExpiredTraining(anyExpired);
    }
    recomputeExpired();
    const timer = setInterval(recomputeExpired, 5000);
    return () => clearInterval(timer);
  }, [isLoginRoute, activeSessions]);

  async function handleLogout() {
    try {
      setLoggingOut(true);
      await fetch("/api/auth/logout", { method: "POST" });
      router.replace("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  if (isLoginRoute) {
    return <>{children}</>;
  }

  const currentNav =
    NAV_ITEMS.find((item) => pathname.startsWith(item.href)) ?? NAV_ITEMS[0];

  return (
    <div className="flex min-h-screen bg-[#090D12] text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-64 md:flex-col md:border-r md:border-slate-800/80 md:bg-[#0C121B]">
        <div className="flex h-16 items-center gap-3 border-b border-slate-800/80 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/12 text-emerald-400">
            <Crosshair className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight text-slate-100">
              OSM Tactical Hub
            </p>
            <p className="font-mono-tabular text-[10px] tracking-widest text-emerald-400/90 uppercase">
              Command Center v1.0
            </p>
          </div>
        </div>

        <nav
          aria-label="Navegação principal"
          className="flex-1 space-y-1 px-3 py-4"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            const showAlertDot =
              item.href === "/treinos" && hasExpiredTraining;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "border border-emerald-500/30 bg-emerald-500/12 text-emerald-300"
                    : "border border-transparent text-slate-400 hover:bg-slate-800/60 hover:text-slate-100"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 ${
                      active
                        ? "text-emerald-400"
                        : "text-slate-500 group-hover:text-slate-300"
                    }`}
                  />
                  <span>{item.label}</span>
                </span>

                {item.href === "/slots" && (
                  <span className="rounded-md bg-slate-800/90 px-1.5 py-0.5 font-mono-tabular text-[11px] text-slate-300">
                    {slots.length}/4
                  </span>
                )}

                {showAlertDot && (
                  <span
                    data-testid="training-expired-dot"
                    title="Existe pelo menos um treino terminado e parado"
                    className="relative flex h-2.5 w-2.5"
                  >
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-500" />
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="space-y-2.5 border-t border-slate-800/80 p-4">
          <div className="rounded-lg border border-slate-800 bg-[#0F1622] p-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400">Base de Dados</span>
              <span className="inline-flex items-center gap-1.5 font-mono-tabular text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                PostgreSQL
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500">
              Meta calibrável em{" "}
              <code className="font-mono-tabular text-slate-400">
                tactics-matrix.json
              </code>
            </p>
          </div>

          <button
            type="button"
            disabled={loggingOut}
            onClick={() => void handleLogout()}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-800/90 bg-transparent px-3 py-2 text-xs font-medium text-slate-400 transition hover:border-slate-700 hover:bg-slate-800/60 hover:text-slate-200 disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{loggingOut ? "A sair..." : "Sair"}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col md:pl-64">
        {/* Top Bar with Active Slot Quick Selector */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-slate-800/80 bg-[#090D12]/90 px-4 backdrop-blur-md md:h-16 md:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/12 text-emerald-400 md:hidden">
              <Crosshair className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold text-slate-100 md:text-base">
                {currentNav.label}
              </h1>
              <p className="hidden text-xs text-slate-400 md:block">
                OSM Tactical Hub — Painel de Gestão Pessoal
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <TopSlotSelector />
            <button
              type="button"
              disabled={loggingOut}
              onClick={() => void handleLogout()}
              aria-label="Sair da sessão"
              title="Sair"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-[#121A26] text-slate-400 transition hover:border-slate-700 hover:text-slate-200 md:hidden"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-24 md:px-6 md:pt-6 md:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navegação mobile"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-800/90 bg-[#0C121B]/95 backdrop-blur-md md:hidden"
      >
        <div className="grid grid-cols-4 px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            const showAlertDot =
              item.href === "/treinos" && hasExpiredTraining;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 transition ${
                  active
                    ? "text-emerald-400"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <span
                  className={`relative flex h-7 w-11 items-center justify-center rounded-full transition ${
                    active ? "bg-emerald-500/15" : ""
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {showAlertDot && (
                    <span className="absolute top-1 right-2.5 flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500" />
                    </span>
                  )}
                </span>
                <span className="w-full truncate text-center text-[11px] font-medium">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
