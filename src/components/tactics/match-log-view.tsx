"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  Flame,
  Home,
  Pencil,
  Plane,
  Trash2,
} from "lucide-react";
import type { MatchLogDTO, SourcePreset } from "@/lib/match-validation";
import type { SlotDTO } from "@/lib/slot-validation";
import { REFEREE_OSM_LABELS, type RefereeSeverity } from "@/lib/tactics-types";
import { CloseResultModal } from "@/components/tactics/close-result-modal";
import { MatchReadinessChecklist } from "@/components/tactics/match-readiness-checklist";

interface MatchLogViewProps {
  matches: MatchLogDTO[];
  slots: SlotDTO[];
  loading: boolean;
  activeSlot: SlotDTO | null;
  onRefresh: () => Promise<void>;
  onMatchUpdated: (updated: MatchLogDTO) => void;
  onDelete: (id: string) => Promise<void>;
  onGoToCalculator: () => void;
}

const PRESET_BADGE: Record<SourcePreset, string> = {
  principal: "Principal",
  conservadora: "Conservadora",
  ofensiva: "Ofensiva",
  manual: "Manual",
};

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("pt-PT", {
    day: "2-digit",
    month: "2-digit",
  });
}

function getOutcomeBadge(match: MatchLogDTO): {
  label: string;
  className: string;
} {
  if (
    match.status === "PENDING" ||
    match.goalsFor === null ||
    match.goalsAgainst === null
  ) {
    return {
      label: "Pendente",
      className: "osm-pill-amber",
    };
  }
  if (match.goalsFor > match.goalsAgainst) {
    return {
      label: "Vitória",
      className: "osm-pill-green",
    };
  }
  if (match.goalsFor === match.goalsAgainst) {
    return {
      label: "Empate",
      className: "osm-pill-cyan",
    };
  }
  return {
    label: "Derrota",
    className: "border border-rose-400/60 bg-rose-600/80 text-white",
  };
}

export function MatchLogView({
  matches,
  slots,
  loading,
  activeSlot,
  onRefresh,
  onMatchUpdated,
  onDelete,
  onGoToCalculator,
}: MatchLogViewProps) {
  const [showAllSlots, setShowAllSlots] = useState(false);
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "PENDING" | "COMPLETED"
  >("ALL");
  const [closingMatch, setClosingMatch] = useState<MatchLogDTO | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filteredMatches = useMemo(() => {
    return matches.filter((m) => {
      if (!showAllSlots && activeSlot && m.slotId !== activeSlot.id) {
        return false;
      }
      if (statusFilter !== "ALL" && m.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [matches, showAllSlots, activeSlot, statusFilter]);

  const counts = useMemo(() => {
    const scoped = matches.filter(
      (m) => showAllSlots || !activeSlot || m.slotId === activeSlot.id
    );
    return {
      all: scoped.length,
      pending: scoped.filter((m) => m.status === "PENDING").length,
      completed: scoped.filter((m) => m.status === "COMPLETED").length,
    };
  }, [matches, showAllSlots, activeSlot]);

  async function handleDelete(id: string) {
    try {
      setDeletingId(id);
      await onDelete(id);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-4" data-testid="match-log-view">
      {/* Filters Bar */}
      <section className="osm-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "ALL", label: "Todos", count: counts.all },
              { id: "PENDING", label: "Pendentes", count: counts.pending },
              { id: "COMPLETED", label: "Concluídos", count: counts.completed },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase transition ${
                  active
                    ? "osm-pill-cyan"
                    : "osm-card-inset text-sky-100/75 hover:border-[#20B0FA]/60 hover:text-white"
                }`}
              >
                <span>{tab.label}</span>
                <span className="rounded bg-[#051828]/80 px-1.5 py-0.5 font-mono-tabular text-[10px] text-[#F5B82E]">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowAllSlots((v) => !v)}
          data-testid="toggle-all-slots"
          className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase transition ${
            showAllSlots ? "osm-pill-amber" : "osm-card-inset text-sky-100"
          }`}
        >
          <span>
            {showAllSlots || !activeSlot
              ? "Todos os Slots"
              : `Slot Ativo: ${activeSlot.clubName}`}
          </span>
        </button>
      </section>

      {/* Match List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div key={n} className="osm-card h-36 animate-pulse" />
          ))}
        </div>
      ) : filteredMatches.length === 0 ? (
        <section className="osm-card flex flex-col items-center justify-center px-6 py-12 text-center">
          <ClipboardList className="h-10 w-10 text-sky-300/60" />
          <h3 className="osm-card-gold-title mt-3 text-lg">
            Sem jogos registados neste filtro
          </h3>
          <p className="mt-1 max-w-sm text-xs text-sky-100/75">
            Calcula uma contra-tática na Calculadora e clica em{" "}
            <strong className="text-white">Agendar / Registar Jogo</strong> para
            construir o teu histórico real.
          </p>
          <button
            type="button"
            onClick={onGoToCalculator}
            className="osm-pill-amber mt-4 rounded-xl px-5 py-2 font-display text-sm font-extrabold tracking-wider uppercase"
          >
            Ir para Calculadora
          </button>
        </section>
      ) : (
        <section className="space-y-3">
          {filteredMatches.map((match, idx) => {
            const outcome = getOutcomeBadge(match);
            const isPending = match.status === "PENDING";

            return (
              <article
                key={match.id}
                data-testid={`match-card-${match.status.toLowerCase()}`}
                className={`osm-card relative p-4 transition sm:p-5 ${
                  isPending
                    ? "ring-1 ring-[#FFB020]/65"
                    : idx % 2 === 0
                      ? "bg-[#0B3552]/80"
                      : "bg-[#07263D]/85"
                }`}
              >
                {isPending && (
                  <span
                    className="osm-badge-alert"
                    title="Resultado pendente"
                  />
                )}

                {/* Header badges + Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-display text-xs font-extrabold tracking-wider uppercase ${outcome.className}`}
                    >
                      {isPending ? (
                        <Clock className="h-3 w-3" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      {outcome.label}
                    </span>

                    {match.slot ? (
                      <span className="osm-card-inset rounded-md px-2 py-0.5 font-display text-xs font-bold text-white uppercase">
                        S{match.slot.slotNumber} · {match.slot.clubName}
                      </span>
                    ) : (
                      <span
                        data-testid="archived-club-badge"
                        className="rounded-md border border-[#3589B8]/40 bg-[#051B2D]/85 px-2 py-0.5 font-display text-xs font-bold text-sky-200/85 uppercase"
                      >
                        Arquivo · {match.clubNameSnapshot ?? "Época anterior"}
                      </span>
                    )}

                    <span className="osm-card-inset inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] text-sky-200">
                      {match.isHome ? (
                        <>
                          <Home className="h-3 w-3 text-[#4CC827]" />
                          Casa
                        </>
                      ) : (
                        <>
                          <Plane className="h-3 w-3 text-[#38C4FF]" />
                          Fora (Nv.{match.stadiumLevel})
                        </>
                      )}
                    </span>

                    <span className="font-mono-tabular text-[11px] text-sky-200/70">
                      {formatShortDate(match.matchDate)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isPending ? (
                      <button
                        type="button"
                        onClick={() => setClosingMatch(match)}
                        data-testid="close-result-button"
                        className="osm-pill-green inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Fechar Resultado
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setClosingMatch(match)}
                        aria-label={`Editar resultado contra ${match.opponentName}`}
                        className="rounded-lg border border-[#3589B8]/40 bg-[#051B2D]/85 p-2 text-sky-200 transition hover:border-[#20B0FA] hover:text-white"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={deletingId === match.id}
                      onClick={() => void handleDelete(match.id)}
                      aria-label={`Remover jogo contra ${match.opponentName}`}
                      className="rounded-lg border border-[#3589B8]/40 bg-[#051B2D]/85 p-2 text-sky-200 transition hover:border-rose-400/70 hover:bg-rose-500/20 hover:text-rose-200 disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Matchup Title & Score */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-xl font-extrabold tracking-wide text-white uppercase sm:text-2xl">
                      vs {match.opponentName}
                    </h3>
                    <p className="mt-0.5 text-xs text-sky-200/80">
                      <span className="font-mono-tabular font-bold text-[#F5B82E]">
                        {match.usedFormation}
                      </span>{" "}
                      ({match.usedStyle}) contra{" "}
                      <span className="font-mono-tabular font-bold text-white">
                        {match.opponentFormation}
                      </span>{" "}
                      ({match.opponentStyle})
                    </p>
                  </div>

                  {!isPending &&
                    match.goalsFor !== null &&
                    match.goalsAgainst !== null && (
                      <div
                        data-testid="match-scoreline"
                        className="osm-card-inset rounded-xl px-4 py-1.5 font-display text-2xl font-extrabold tracking-wider text-white font-mono-tabular"
                      >
                        {match.goalsFor}
                        <span className="mx-1.5 text-sky-400/60">–</span>
                        {match.goalsAgainst}
                      </div>
                    )}
                </div>

                {/* Metadata Strip */}
                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                  <span className="osm-card-inset rounded-md px-2 py-0.5 font-mono-tabular text-sky-100">
                    P:{match.sliderPressing} / E:{match.sliderStyle} / T:
                    {match.sliderTempo}
                  </span>
                  <span className="osm-card-inset rounded-md px-2 py-0.5 text-sky-100">
                    {match.usedAggression} · {match.usedMarking} · FdJ:{" "}
                    {match.usedOffside ? "Sim" : "Não"}
                  </span>
                  <span className="osm-card-inset rounded-md px-2 py-0.5 text-sky-200/85">
                    Preset: {PRESET_BADGE[match.sourcePreset]}
                  </span>
                  <span className="osm-card-inset rounded-md px-2 py-0.5 text-sky-200/85">
                    Árbitro: {match.refereeColor}
                    {REFEREE_OSM_LABELS[match.refereeColor as RefereeSeverity]
                      ? ` · ${REFEREE_OSM_LABELS[match.refereeColor as RefereeSeverity]}`
                      : ""}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                      match.isHumanOpponent === false
                        ? "border border-slate-500/45 bg-slate-800/70 text-slate-300"
                        : "border border-[#20B0FA]/45 bg-[#20B0FA]/15 text-[#7AD8FF]"
                    }`}
                  >
                    {match.isHumanOpponent === false ? "Bot/CPU" : "Humano"}
                  </span>
                  {match.usedCamp && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#4CC827]/45 bg-[#4CC827]/15 px-2 py-0.5 text-[#9CF881]">
                      <Flame className="h-3 w-3" />
                      Meu Estágio
                    </span>
                  )}
                  {match.opponentCamp && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#FFB020]/45 bg-[#FFB020]/15 px-2 py-0.5 text-amber-200">
                      <Flame className="h-3 w-3" />
                      Estágio Rival
                    </span>
                  )}
                  {match.shotsFor !== null && match.shotsAgainst !== null && (
                    <span className="osm-card-inset rounded-md px-2 py-0.5 font-mono-tabular text-[#38C4FF]">
                      Remates: {match.shotsFor}-{match.shotsAgainst}
                    </span>
                  )}
                  {match.possessionFor !== null && (
                    <span className="osm-card-inset rounded-md px-2 py-0.5 font-mono-tabular text-[#38C4FF]">
                      Posse: {match.possessionFor}%
                    </span>
                  )}
                  {match.shotAccuracyFor != null && (
                    <span className="osm-card-inset rounded-md px-2 py-0.5 font-mono-tabular text-[#F5B82E]">
                      Precisão: {match.shotAccuracyFor}%
                    </span>
                  )}
                </div>

                {match.notes && (
                  <p className="mt-2.5 border-t border-[#3589B8]/25 pt-2 text-xs text-sky-100/80">
                    {match.notes}
                  </p>
                )}

                {isPending && (
                  <div className="mt-3">
                    <MatchReadinessChecklist
                      match={match}
                      simulationTime={
                        (match.slotId
                          ? slots.find((s) => s.id === match.slotId)
                              ?.simulationTime
                          : null) ?? activeSlot?.simulationTime
                      }
                      onUpdated={onMatchUpdated}
                    />
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      <CloseResultModal
        match={closingMatch}
        onClose={() => setClosingMatch(null)}
        onSaved={() => {
          void onRefresh();
        }}
      />
    </div>
  );
}
