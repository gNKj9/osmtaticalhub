"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Shield, Swords } from "lucide-react";
import { useSlots } from "@/context/slot-context";
import { TopSlotSelector } from "@/components/layout/top-slot-selector";
import {
  OsmHubLogo,
  TrainingConeIcon,
  TransferArrowBadge,
} from "@/components/ui/osm-icons";
import type { TrainingSessionDTO } from "@/lib/training-validation";

const NAV_ITEMS = [
  {
    href: "/slots",
    label: "SLOTS",
    shortLabel: "SLOTS",
    kind: "slots",
  },
  {
    href: "/contra-taticas",
    label: "CONTRA-TÁTICAS",
    shortLabel: "TÁTICAS",
    kind: "tactics",
  },
  {
    href: "/mercado",
    label: "MERCADO",
    shortLabel: "MERCADO",
    kind: "market",
  },
  {
    href: "/treinos",
    label: "TREINOS",
    shortLabel: "TREINOS",
    kind: "training",
  },
] as const;

function NavTabIcon({
  kind,
  active,
}: {
  kind: (typeof NAV_ITEMS)[number]["kind"];
  active: boolean;
}) {
  switch (kind) {
    case "slots":
      return (
        <Shield
          className={`h-4 w-4 shrink-0 ${
            active ? "text-[#F5B82E]" : "text-amber-300/80"
          }`}
        />
      );
    case "tactics":
      return (
        <Swords
          className={`h-4 w-4 shrink-0 ${
            active ? "text-[#38C4FF]" : "text-sky-300/80"
          }`}
        />
      );
    case "market":
      return <TransferArrowBadge className="h-4 w-4" />;
    case "training":
      return <TrainingConeIcon className="h-4 w-4" />;
  }
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { slots, activeSlot } = useSlots();
  const [activeSessions, setActiveSessions] = useState<TrainingSessionDTO[]>(
    []
  );
  const [expiredCount, setExpiredCount] = useState(0);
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
      // Silent retry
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
      const count = activeSessions.filter(
        (s) => s.status === "ACTIVE" && nowMs >= new Date(s.endsAt).getTime()
      ).length;
      setExpiredCount(count);
    }
    recomputeExpired();
    const timer = setInterval(recomputeExpired, 5000);
    return () => clearInterval(timer);
  }, [isLoginRoute, activeSessions]);

  const hasExpiredTraining = expiredCount > 0;
  const activeTrainingsCount = activeSessions.length;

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
    return (
      <div className="relative min-h-screen">
        <div className="osm-stadium-backdrop" aria-hidden="true" />
        <div className="relative z-10">{children}</div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen text-slate-100">
      {/* Fixed Night Stadium Backdrop */}
      <div className="osm-stadium-backdrop" aria-hidden="true" />

      {/* Desktop Broadcast Top-Bar Shell (>= 1024px) */}
      <header className="sticky top-0 z-30 hidden lg:block">
        {/* Row 1: Top Header Bar with Diagonal Marble Wings */}
        <div className="relative flex h-[68px] w-full items-stretch justify-between border-b border-[#3589B8]/45 bg-gradient-to-b from-[#0A3857]/95 to-[#062238]/95 shadow-lg backdrop-blur-md">
          {/* Left Diagonal Light Wing — Active Club Selector */}
          <div className="osm-header-wing-left flex w-[315px] shrink-0 items-center pl-5 pr-10 xl:w-[355px]">
            <TopSlotSelector variant="wing" />
          </div>

          {/* Center Dark Petrol Hub — Logo + Quick Tactical Icons */}
          <div className="flex flex-1 items-center justify-center gap-5 px-4">
            <div className="flex items-center gap-2">
              <Link
                href="/treinos"
                title="Gestor de Treinos Zero Downtime"
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#3589B8]/45 bg-[#051B2D]/80 transition hover:border-[#20B0FA] hover:bg-[#0A3352]"
              >
                <TrainingConeIcon className="h-5 w-5" />
                {hasExpiredTraining && (
                  <span className="osm-badge-alert-danger animate-pulse" />
                )}
              </Link>
              <Link
                href="/mercado"
                title="Assistente de Mercado"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#3589B8]/45 bg-[#051B2D]/80 transition hover:border-[#FFB020] hover:bg-[#0A3352]"
              >
                <TransferArrowBadge className="h-5 w-5" />
              </Link>
            </div>

            <Link
              href="/slots"
              aria-label="OSM Tactical Hub Home"
              className="transition hover:scale-[1.03]"
            >
              <OsmHubLogo size="md" />
            </Link>

            <button
              type="button"
              disabled={loggingOut}
              onClick={() => void handleLogout()}
              title="Terminar sessão"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#3589B8]/40 bg-[#051B2D]/80 px-3 font-display text-xs font-bold tracking-wider text-sky-200/85 uppercase transition hover:border-rose-400/60 hover:text-white disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{loggingOut ? "..." : "Sair"}</span>
            </button>
          </div>

          {/* Right Diagonal Light Wing — Manager Profile */}
          <div className="osm-header-wing-right flex w-[275px] shrink-0 items-center justify-end gap-3 pl-10 pr-5 xl:w-[310px]">
            <div className="min-w-0 text-right">
              <p className="truncate font-display text-lg leading-tight font-extrabold tracking-wide text-[#07263D] uppercase">
                AziaOnFire
              </p>
              <div className="mt-0.5 flex items-center justify-end gap-1.5">
                <span className="rounded bg-[#083350] px-1.5 py-0.5 font-display text-[10px] font-bold tracking-wider text-white">
                  PT
                </span>
                <span className="text-[11px] font-semibold text-slate-600">
                  Manager Pro
                </span>
              </div>
            </div>
            {/* Level 9 Metallic Shield */}
            <div
              title="Nível de Treinador 9"
              className="flex h-10 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-[#F5B82E] bg-gradient-to-b from-[#0E4A73] to-[#062338] font-display text-lg font-extrabold text-[#FFE17D] shadow"
            >
              9
            </div>
          </div>
        </div>

        {/* Row 2: Glossy Navy Nav Strip */}
        <div className="border-b border-[#3589B8]/50 bg-[#083350]/95 shadow-[0_6px_20px_rgba(0,0,0,0.42)] backdrop-blur-md">
          <div className="mx-auto flex h-12 max-w-7xl items-center justify-between px-6">
            <nav
              aria-label="Navegação principal"
              className="flex h-full items-stretch gap-1"
            >
              {NAV_ITEMS.map((item) => {
                const active = pathname.startsWith(item.href);
                const showAlertDot =
                  item.href === "/treinos" && hasExpiredTraining;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative flex items-center gap-2 border-b-[3px] px-4 font-display text-sm font-bold tracking-wider uppercase transition ${
                      active
                        ? "border-[#FFB020] bg-gradient-to-t from-[#20B0FA]/20 to-transparent text-white"
                        : "border-transparent text-sky-100/80 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <NavTabIcon kind={item.kind} active={active} />
                    <span>{item.label}</span>

                    {item.href === "/slots" && (
                      <span className="rounded bg-[#051B2D]/90 px-1.5 py-0.5 font-mono-tabular text-[11px] font-bold text-[#F5B82E]">
                        {slots.length}/4
                      </span>
                    )}

                    {showAlertDot && (
                      <span
                        data-testid="training-expired-dot"
                        title="Existe pelo menos um treino terminado e parado"
                        className="relative ml-0.5 flex h-2.5 w-2.5"
                      >
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-500" />
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Right Broadcast Status Pills */}
            <div className="flex items-center gap-2.5">
              <Link
                href="/treinos"
                className="osm-pill-amber inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 font-display text-xs font-extrabold tracking-wider uppercase transition"
              >
                <TrainingConeIcon className="h-3.5 w-3.5" />
                <span className="font-mono-tabular">
                  {hasExpiredTraining
                    ? `${expiredCount} PARADO${expiredCount > 1 ? "S" : ""}`
                    : `${activeTrainingsCount} TREINOS`}
                </span>
              </Link>

              <Link
                href="/slots"
                className="osm-pill-cyan inline-flex items-center gap-1 rounded-full px-3.5 py-1 font-display text-xs font-extrabold tracking-wider uppercase transition"
              >
                <span className="font-mono-tabular">
                  {activeSlot
                    ? `${activeSlot.squadValue.toFixed(1)}M€`
                    : "0.0M€"}
                </span>
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Compact Broadcast Top Header (< 1024px) */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-[#3589B8]/50 bg-gradient-to-b from-[#0E3F5E]/95 to-[#062338]/98 px-3 shadow-lg backdrop-blur-md lg:hidden">
        <div className="min-w-0 shrink">
          <TopSlotSelector variant="mobile" />
        </div>

        <Link
          href="/slots"
          aria-label="OSM Tactical Hub"
          className="hidden shrink-0 xs:block sm:block"
        >
          <OsmHubLogo compact size="sm" />
        </Link>

        <div className="flex shrink-0 items-center gap-1.5">
          {activeSlot && (
            <span className="osm-pill-cyan rounded-full px-2.5 py-1 font-display text-xs font-extrabold tracking-wide font-mono-tabular">
              {activeSlot.squadValue.toFixed(1)}M€
            </span>
          )}
          <button
            type="button"
            disabled={loggingOut}
            onClick={() => void handleLogout()}
            aria-label="Sair da sessão"
            title="Sair"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#3589B8]/45 bg-[#051B2D]/85 text-sky-200 transition hover:border-rose-400/60 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="relative z-10 mx-auto w-full max-w-7xl px-3.5 pt-4 pb-24 sm:px-5 lg:px-6 lg:pt-6 lg:pb-12">
        {children}
      </main>

      {/* Mobile Fixed Glossy Bottom Navigation (< 1024px) */}
      <nav
        aria-label="Navegação mobile"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#3589B8]/55 bg-gradient-to-b from-[#0B3957]/96 to-[#051D30]/98 shadow-[0_-6px_22px_rgba(0,0,0,0.5)] backdrop-blur-md lg:hidden"
      >
        <div className="grid grid-cols-4 px-1 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {NAV_ITEMS.map((item) => {
            const active = pathname.startsWith(item.href);
            const showAlertDot =
              item.href === "/treinos" && hasExpiredTraining;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 transition ${
                  active
                    ? "text-[#FFB020]"
                    : "text-sky-100/75 hover:text-white"
                }`}
              >
                {active && (
                  <span className="absolute top-0 left-3 right-3 h-[3px] rounded-full bg-[#FFB020]" />
                )}
                <span className="relative flex h-6 w-10 items-center justify-center">
                  <NavTabIcon kind={item.kind} active={active} />
                  {showAlertDot && (
                    <span className="absolute top-0 right-1.5 flex h-2.5 w-2.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-500" />
                    </span>
                  )}
                </span>
                <span className="w-full truncate text-center font-display text-[11px] font-bold tracking-wider uppercase">
                  {item.shortLabel}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
