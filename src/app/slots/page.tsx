"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  FileJson,
  Plus,
  Swords,
  Trophy,
} from "lucide-react";
import { useSlots } from "@/context/slot-context";
import { MAX_SLOTS, type SlotDTO, type SlotPayload } from "@/lib/slot-validation";
import { SlotCard } from "@/components/slots/slot-card";
import { SlotModal } from "@/components/slots/slot-modal";
import {
  ImportSnapshotModal,
  type SnapshotImportSummary,
} from "@/components/slots/import-snapshot-modal";
import { MatchReadinessChecklist } from "@/components/tactics/match-readiness-checklist";
import {
  ClubShield,
  TrainingConeIcon,
  TransferArrowBadge,
} from "@/components/ui/osm-icons";
import {
  evaluateSessionState,
  evaluateSimulationWindow,
} from "@/lib/training-engine";
import { computeMetaAnalytics } from "@/lib/meta-analytics";
import { computeFlippingAnalytics } from "@/lib/market-engine";
import type { TrainingSessionDTO } from "@/lib/training-validation";
import type { MatchLogDTO } from "@/lib/match-validation";
import type { TransferTradeDTO } from "@/lib/transfer-validation";

const SLOT_POSITIONS = [1, 2, 3, 4] as const;

function formatObjective(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "—";
  if (/^\d+$/.test(trimmed)) return `${trimmed}º`;
  if (trimmed.endsWith("°")) return `${trimmed.slice(0, -1)}º`;
  return trimmed;
}

export default function SlotsPage() {
  const {
    slots,
    activeSlot,
    loading,
    error,
    refreshSlots,
    createSlot,
    updateSlot,
    deleteSlot,
    selectActiveSlot,
  } = useSlots();

  const [modalOpen, setModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [editingSlot, setEditingSlot] = useState<SlotDTO | null>(null);
  const [targetSlotNumber, setTargetSlotNumber] = useState<number | undefined>(
    undefined
  );
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Live Matchday Hero summary data
  const [now, setNow] = useState<Date>(() => new Date());
  const [sessions, setSessions] = useState<TrainingSessionDTO[]>([]);
  const [matches, setMatches] = useState<MatchLogDTO[]>([]);
  const [trades, setTrades] = useState<TransferTradeDTO[]>([]);

  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(tick);
  }, []);

  const loadDashboardSummaries = useCallback(async () => {
    try {
      const [trRes, mRes, tfRes] = await Promise.all([
        fetch("/api/trainings?status=ACTIVE", { cache: "no-store" }),
        fetch("/api/matches", { cache: "no-store" }),
        fetch("/api/transfers", { cache: "no-store" }),
      ]);
      if (trRes.ok) {
        const d = (await trRes.json()) as { sessions: TrainingSessionDTO[] };
        setSessions(d.sessions);
      }
      if (mRes.ok) {
        const d = (await mRes.json()) as { matches: MatchLogDTO[] };
        setMatches(d.matches);
      }
      if (tfRes.ok) {
        const d = (await tfRes.json()) as { trades: TransferTradeDTO[] };
        setTrades(d.trades);
      }
    } catch {
      // Non-blocking dashboard summary fetch
    }
  }, []);

  useEffect(() => {
    void loadDashboardSummaries();
  }, [loadDashboardSummaries]);

  const slotMap = new Map(slots.map((s) => [s.slotNumber, s]));
  const totalSquadValue = slots.reduce((sum, s) => sum + s.squadValue, 0);

  const simWindow = useMemo(
    () =>
      activeSlot
        ? evaluateSimulationWindow(activeSlot.simulationTime, 240, now)
        : null,
    [activeSlot, now]
  );

  // Active slot training status for Hero card #1
  const trainingSummary = useMemo(() => {
    const scoped = activeSlot
      ? sessions.filter((s) => s.slotId === activeSlot.id)
      : sessions;
    let expired = 0;
    let soonestMs = Number.POSITIVE_INFINITY;
    let soonestFormatted = "00:00:00";

    for (const s of scoped) {
      const ev = evaluateSessionState(s, now, 5);
      if (ev.runtimeState === "IDLE_EXPIRED") {
        expired += 1;
      } else if (ev.remainingMs < soonestMs) {
        soonestMs = ev.remainingMs;
        soonestFormatted = ev.remainingFormatted;
      }
    }

    const hasUniversal = scoped.some((s) => s.sector === "UNIVERSAL");
    const coreCount = scoped.filter((s) => s.sector !== "UNIVERSAL").length;

    return {
      activeCount: scoped.length,
      coreCount,
      hasUniversal,
      maxDisplay: hasUniversal ? 5 : 4,
      expiredCount: expired,
      hasIdle: coreCount < 4 || expired > 0,
      soonestFormatted:
        soonestMs < Number.POSITIVE_INFINITY ? soonestFormatted : null,
    };
  }, [sessions, activeSlot, now]);

  // Meta Win Rate for Hero card #2
  const metaSummary = useMemo(() => {
    const scoped = activeSlot
      ? matches.filter((m) => m.slotId === activeSlot.id)
      : matches;
    const stats = computeMetaAnalytics(scoped.length > 0 ? scoped : matches);
    return stats.summary;
  }, [matches, activeSlot]);

  // Next scheduled PENDING match for active slot (Hero right side)
  const nextPendingMatch = useMemo(() => {
    const pending = matches
      .filter(
        (m) =>
          m.status === "PENDING" && (!activeSlot || m.slotId === activeSlot.id)
      )
      .sort(
        (a, b) =>
          new Date(a.matchDate).getTime() - new Date(b.matchDate).getTime()
      );
    return pending[0] ?? null;
  }, [matches, activeSlot]);

  // Market status for Hero card #3
  const marketSummary = useMemo(
    () =>
      computeFlippingAnalytics(trades, {
        slotId: activeSlot?.id ?? null,
        now,
      }),
    [trades, activeSlot, now]
  );

  function openCreateModal(slotNum?: number) {
    setEditingSlot(null);
    setTargetSlotNumber(slotNum);
    setModalOpen(true);
  }

  function openEditModal(slot: SlotDTO) {
    setEditingSlot(slot);
    setTargetSlotNumber(slot.slotNumber);
    setModalOpen(true);
  }

  async function handleSave(payload: SlotPayload, editingId?: string) {
    setActionError(null);
    if (editingId) {
      await updateSlot(editingId, payload);
    } else {
      await createSlot(payload);
    }
  }

  async function handleActivate(id: string) {
    try {
      setActionBusy(true);
      setActionError(null);
      await selectActiveSlot(id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Erro ao ativar slot.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleImported(summary: SnapshotImportSummary) {
    await Promise.all([refreshSlots(), loadDashboardSummaries()]);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("osm:trainings-changed"));
    }
    const parts = [
      `${summary.clubName} (Slot ${summary.slotNumber})`,
      `${summary.trainingsCount} treinos`,
      `${summary.queueCount} na fila`,
      `${summary.transfersCount} mercado`,
    ];
    if (summary.nextMatchScheduled && summary.nextMatchOpponent) {
      parts.push(`Próx. jogo vs ${summary.nextMatchOpponent}`);
    }
    setImportNotice(`Snapshot importado: ${parts.join(" · ")}.`);
  }

  async function handleDelete(slot: SlotDTO) {
    try {
      setActionBusy(true);
      setActionError(null);
      await deleteSlot(slot.id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Erro ao remover slot.");
    } finally {
      setActionBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* HERO MATCHDAY BROADCAST SECTION */}
      <section className="relative overflow-hidden rounded-2xl border border-[#3589B8]/45 bg-gradient-to-b from-[#072B44]/65 via-[#062238]/55 to-[#051B2D]/85 p-4 shadow-[0_14px_38px_rgba(0,0,0,0.48)] backdrop-blur-sm sm:p-6">
        {/* Top Broadcast Matchday Confrontation */}
        <div className="flex flex-col items-center justify-between gap-4 md:flex-row md:px-4">
          {/* Active Club Left */}
          <div className="flex items-center gap-3.5">
            <ClubShield
              clubName={activeSlot?.clubName ?? "OSM"}
              size="xl"
            />
            <div>
              <span className="osm-pill-amber inline-block rounded px-2 py-0.5 font-display text-[11px] font-extrabold tracking-widest uppercase">
                {activeSlot
                  ? `SLOT ${activeSlot.slotNumber} ATIVO`
                  : "SEM CLUBE ATIVO"}
              </span>
              <h2 className="mt-1 font-display text-2xl leading-none font-extrabold tracking-wide text-white uppercase drop-shadow sm:text-3xl">
                {activeSlot?.clubName ?? "OSM Tactical Hub"}
              </h2>
              <p className="mt-1 text-xs italic text-sky-200/85">
                {activeSlot
                  ? `${activeSlot.league} · Objetivo ${formatObjective(activeSlot.objective)}`
                  : "Cria o teu primeiro clube para ativar o painel Matchday"}
              </p>
              {activeSlot &&
                (activeSlot.clubFunds != null ||
                  activeSlot.overallRating != null ||
                  activeSlot.gkRating != null) && (
                  <div
                    data-testid="hero-club-ratings"
                    className="mt-2 flex flex-wrap items-center gap-1.5 font-mono-tabular text-[11px]"
                  >
                    {activeSlot.clubFunds != null && (
                      <span className="rounded-md border border-[#4CC827]/50 bg-[#4CC827]/15 px-2 py-0.5 font-bold text-[#9CF881]">
                        Fundos {activeSlot.clubFunds.toFixed(1)}M€
                      </span>
                    )}
                    {activeSlot.overallRating != null && (
                      <span className="rounded-md border border-[#F5B82E]/55 bg-[#F5B82E]/15 px-2 py-0.5 font-bold text-[#F5B82E]">
                        OVR {activeSlot.overallRating}
                      </span>
                    )}
                    {activeSlot.gkRating != null && (
                      <span className="rounded bg-[#051828]/85 px-1.5 py-0.5 text-sky-200">
                        GR {activeSlot.gkRating}
                      </span>
                    )}
                    {activeSlot.defRating != null && (
                      <span className="rounded bg-[#051828]/85 px-1.5 py-0.5 text-sky-200">
                        DEF {activeSlot.defRating}
                      </span>
                    )}
                    {activeSlot.midRating != null && (
                      <span className="rounded bg-[#051828]/85 px-1.5 py-0.5 text-sky-200">
                        MÉD {activeSlot.midRating}
                      </span>
                    )}
                    {activeSlot.attRating != null && (
                      <span className="rounded bg-[#051828]/85 px-1.5 py-0.5 text-sky-200">
                        ATA {activeSlot.attRating}
                      </span>
                    )}
                  </div>
                )}
            </div>
          </div>

          {/* Center Big Broadcast Countdown */}
          <div className="flex flex-col items-center text-center">
            <span className="font-display text-xs font-bold tracking-[0.2em] text-[#F5B82E] uppercase">
              Próxima Simulação
            </span>
            <p className="mt-0.5 font-display text-4xl leading-none font-extrabold tracking-wider text-white drop-shadow-[0_3px_10px_rgba(0,0,0,0.75)] font-mono-tabular sm:text-5xl">
              {simWindow ? simWindow.countdownFormatted : "--:--:--"}
            </p>
            <span className="mt-1.5 rounded-full border border-[#3589B8]/45 bg-[#051828]/80 px-3 py-0.5 font-mono-tabular text-[11px] font-semibold text-sky-200">
              {activeSlot
                ? `Kickoff diário às ${activeSlot.simulationTime}`
                : "Configura um slot abaixo"}
            </span>
          </div>

          {/* Right Opponent — Linked to Next PENDING Match Log */}
          <div
            data-testid="hero-next-match"
            className="flex items-center gap-3"
          >
            <div className="text-right">
              {nextPendingMatch ? (
                <>
                  <span className="osm-pill-cyan inline-block rounded px-2 py-0.5 font-display text-[10px] font-extrabold tracking-widest uppercase">
                    Próximo Adversário
                  </span>
                  <p className="mt-1 font-display text-xl leading-tight font-extrabold tracking-wide text-white uppercase">
                    {nextPendingMatch.opponentName}
                  </p>
                  <p className="font-mono-tabular text-[11px] text-sky-200/80">
                    {nextPendingMatch.opponentFormation} ·{" "}
                    {nextPendingMatch.isHome ? "Casa" : "Fora"}
                  </p>
                  <Link
                    href="/contra-taticas"
                    className="mt-1 inline-flex items-center gap-1 font-display text-xs font-bold tracking-wider text-[#F5B82E] uppercase hover:text-amber-300"
                  >
                    <Swords className="h-3 w-3" />
                    <span>Abrir Contra-Tática</span>
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </>
              ) : (
                <>
                  <p className="font-display text-base font-extrabold tracking-wide text-sky-100/90 uppercase">
                    Sem jogo agendado
                  </p>
                  <Link
                    href="/contra-taticas"
                    className="mt-1 inline-flex items-center gap-1 font-display text-xs font-bold tracking-wider text-[#F5B82E] uppercase hover:text-amber-300"
                  >
                    <Swords className="h-3.5 w-3.5" />
                    <span>Registar em Contra-Táticas</span>
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </>
              )}
            </div>
            <ClubShield
              clubName={nextPendingMatch ? nextPendingMatch.opponentName : "ADV"}
              size="xl"
              opponent
            />
          </div>
        </div>

        {/* Pre-Match Readiness Checklist for Next PENDING Match */}
        {nextPendingMatch && (
          <div className="mt-5">
            <MatchReadinessChecklist
              match={nextPendingMatch}
              simulationTime={activeSlot?.simulationTime}
              now={now}
              compact
              onUpdated={(updated) => {
                setMatches((prev) =>
                  prev.map((m) => (m.id === updated.id ? updated : m))
                );
              }}
            />
          </div>
        )}

        {/* 3 OSM-Style Bottom Status Cards inside Hero */}
        <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-3">
          {/* Card 1: TREINO */}
          <Link
            href="/treinos"
            className="osm-card group relative flex items-center gap-3.5 p-3.5 transition hover:border-[#20B0FA]"
          >
            {trainingSummary.expiredCount > 0 ? (
              <span
                className="osm-badge-alert-danger animate-pulse"
                title="Treinos terminados e parados"
              />
            ) : trainingSummary.hasIdle ? (
              <span
                className="osm-badge-alert"
                title="Setores disponíveis para treinar"
              />
            ) : null}

            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#3589B8]/40 bg-[#051B2D]/80">
              <TrainingConeIcon className="h-8 w-8" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="osm-card-gold-title text-sm">Treino</p>
              <p className="mt-0.5 font-display text-xl leading-tight font-extrabold text-white font-mono-tabular">
                {trainingSummary.expiredCount > 0
                  ? `${trainingSummary.expiredCount} PARADO${trainingSummary.expiredCount > 1 ? "S" : ""}`
                  : trainingSummary.soonestFormatted ?? `${trainingSummary.activeCount}/${trainingSummary.maxDisplay} ATIVOS`}
              </p>
              <p className="truncate text-[11px] text-sky-200/75">
                {trainingSummary.activeCount}/{trainingSummary.maxDisplay}{" "}
                {trainingSummary.hasUniversal
                  ? "setores (+Universal)"
                  : "setores em curso"}{" "}
                · Zero Downtime
              </p>
            </div>
          </Link>

          {/* Card 2: PREPARAÇÃO / META */}
          <Link
            href="/contra-taticas"
            className="osm-card group relative flex flex-col justify-between p-3.5 transition hover:border-[#20B0FA]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="osm-card-gold-title text-sm">
                Preparação / Meta
              </span>
              <span className="font-display text-lg font-extrabold text-[#FFB020] font-mono-tabular">
                {metaSummary.completedMatches > 0
                  ? `${metaSummary.winRate.toFixed(0)}% WIN`
                  : "SEM JOGOS"}
              </span>
            </div>
            <div className="osm-progress-track mt-2 h-2.5 w-full">
              <div
                className="osm-progress-bar-amber h-full rounded-full transition-all"
                style={{
                  width: `${
                    metaSummary.completedMatches > 0
                      ? Math.max(8, metaSummary.winRate)
                      : 0
                  }%`,
                }}
              />
            </div>
            <p className="mt-2 flex items-center justify-between text-[11px] text-sky-200/75 font-mono-tabular">
              <span>
                {metaSummary.wins}V · {metaSummary.draws}E · {metaSummary.losses}D
              </span>
              <span className="text-[#38C4FF]">
                {metaSummary.pendingMatches} pendente
                {metaSummary.pendingMatches === 1 ? "" : "s"}
              </span>
            </p>
          </Link>

          {/* Card 3: MERCADO */}
          <Link
            href="/mercado"
            className="osm-card group relative flex items-center gap-3.5 p-3.5 transition hover:border-[#FFB020]"
          >
            {marketSummary.availableSlots > 0 && (
              <span
                className="osm-badge-alert"
                title="Vagas livres na lista de vendas"
              />
            )}
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#3589B8]/40 bg-[#051B2D]/80">
              <TransferArrowBadge className="h-8 w-8" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="osm-card-gold-title text-sm">Mercado</p>
              <div className="mt-0.5 flex items-baseline gap-2">
                <span className="font-display text-xl leading-tight font-extrabold text-white font-mono-tabular">
                  {marketSummary.listedCount}/{marketSummary.maxSlots} EM VENDA
                </span>
              </div>
              <p className="truncate font-mono-tabular text-[11px] text-sky-200/75">
                Lucro acumulado:{" "}
                <strong className="text-[#4CC827]">
                  +{marketSummary.totalProfit.toFixed(1)}M€
                </strong>
              </p>
            </div>
          </Link>
        </div>
      </section>

      {/* Section Header + Add Club CTA */}
      <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="osm-card-gold-title flex items-center gap-2 text-xl">
            <Trophy className="h-5 w-5 text-[#F5B82E]" />
            <span>
              Gestão de Slots ({slots.length}/{MAX_SLOTS})
            </span>
          </h3>
          <span className="osm-pill-cyan rounded-full px-3 py-0.5 font-display text-xs font-extrabold tracking-wider font-mono-tabular uppercase">
            Valor Global: {totalSquadValue.toFixed(1)}M€
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            data-testid="open-import-snapshot-button"
            className="osm-pill-cyan inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-display text-sm font-extrabold tracking-wider uppercase transition"
          >
            <FileJson className="h-4 w-4" />
            <span>Importar Snapshot</span>
          </button>

          <button
            type="button"
            disabled={slots.length >= MAX_SLOTS}
            onClick={() => openCreateModal()}
            data-testid="add-slot-button"
            className="osm-pill-amber inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-display text-sm font-extrabold tracking-wider uppercase transition disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
            <span>Adicionar Clube</span>
          </button>
        </div>
      </section>

      {importNotice && (
        <div
          data-testid="snapshot-import-notice"
          className="osm-card flex flex-wrap items-center justify-between gap-2 border-[#4CC827]/60 px-4 py-3 text-xs text-white"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4CC827]" />
            <span>{importNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setImportNotice(null)}
            className="text-sky-200/80 hover:text-white"
          >
            Fechar
          </button>
        </div>
      )}

      {(error || actionError) && (
        <div className="rounded-xl border border-rose-400/50 bg-rose-950/60 px-4 py-3 text-xs text-rose-100">
          {error ?? actionError}
        </div>
      )}

      {/* 4-Slot Tactical Broadcast Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {SLOT_POSITIONS.map((n) => (
            <div
              key={n}
              className="osm-card h-56 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {SLOT_POSITIONS.map((slotNum) => {
            const slot = slotMap.get(slotNum);
            if (slot) {
              return (
                <SlotCard
                  key={slot.id}
                  slot={slot}
                  busy={actionBusy}
                  onActivate={handleActivate}
                  onEdit={openEditModal}
                  onDelete={handleDelete}
                />
              );
            }

            return (
              <button
                key={slotNum}
                type="button"
                onClick={() => openCreateModal(slotNum)}
                data-testid={`empty-slot-${slotNum}`}
                className="group flex min-h-[218px] flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#3589B8]/45 bg-[#062338]/65 p-6 text-center backdrop-blur-sm transition hover:border-[#F5B82E]/80 hover:bg-[#0B3552]/75"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#3589B8]/50 bg-[#051B2D]/90 text-sky-300 transition group-hover:border-[#FFB020] group-hover:bg-[#FFB020]/20 group-hover:text-[#F5B82E]">
                  <Plus className="h-6 w-6" />
                </span>
                <span className="mt-3 font-display text-base font-extrabold tracking-wider text-sky-100 uppercase group-hover:text-[#F5B82E]">
                  Slot {slotNum} Disponível
                </span>
                <span className="mt-1 text-xs text-sky-200/65">
                  Adicionar clube, liga, objetivo e hora de simulação
                </span>
              </button>
            );
          })}
        </section>
      )}

      <SlotModal
        open={modalOpen}
        editingSlot={editingSlot}
        defaultSlotNumber={targetSlotNumber}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSave}
      />

      <ImportSnapshotModal
        open={importModalOpen}
        slots={slots}
        activeSlot={activeSlot}
        onClose={() => setImportModalOpen(false)}
        onImported={handleImported}
      />
    </div>
  );
}
