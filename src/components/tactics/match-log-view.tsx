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
import { CloseResultModal } from "@/components/tactics/close-result-modal";

interface MatchLogViewProps {
  matches: MatchLogDTO[];
  loading: boolean;
  activeSlot: SlotDTO | null;
  onRefresh: () => Promise<void>;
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
      className: "border-amber-500/40 bg-amber-500/15 text-amber-300",
    };
  }
  if (match.goalsFor > match.goalsAgainst) {
    return {
      label: "Vitória",
      className: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
    };
  }
  if (match.goalsFor === match.goalsAgainst) {
    return {
      label: "Empate",
      className: "border-sky-500/40 bg-sky-500/15 text-sky-300",
    };
  }
  return {
    label: "Derrota",
    className: "border-rose-500/40 bg-rose-500/15 text-rose-300",
  };
}

export function MatchLogView({
  matches,
  loading,
  activeSlot,
  onRefresh,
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
      <section className="flex flex-col gap-3 rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Status pills */}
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
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-emerald-500 bg-emerald-500/15 text-emerald-200"
                    : "border-slate-800 bg-[#090F17] text-slate-400 hover:border-slate-700 hover:text-slate-200"
                }`}
              >
                <span>{tab.label}</span>
                <span className="rounded bg-slate-900/90 px-1.5 py-0.5 font-mono-tabular text-[10px]">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Slot vs All Slots toggle */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAllSlots((v) => !v)}
            data-testid="toggle-all-slots"
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              showAllSlots
                ? "border-sky-500/50 bg-sky-500/15 text-sky-200"
                : "border-slate-800 bg-[#090F17] text-slate-300 hover:border-slate-700"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                showAllSlots ? "bg-sky-400" : "bg-emerald-400"
              }`}
            />
            <span>
              {showAllSlots || !activeSlot
                ? "Todos os Slots"
                : `Slot Ativo: ${activeSlot.clubName}`}
            </span>
          </button>
        </div>
      </section>

      {/* Match List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-36 animate-pulse rounded-2xl border border-slate-800/80 bg-[#0D141F]"
            />
          ))}
        </div>
      ) : filteredMatches.length === 0 ? (
        <section className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-[#0B111A] px-6 py-12 text-center">
          <ClipboardList className="h-9 w-9 text-slate-600" />
          <h3 className="mt-3 text-sm font-bold text-slate-200">
            Sem jogos registados neste filtro
          </h3>
          <p className="mt-1 max-w-sm text-xs text-slate-500">
            Calcula uma contra-tática na Calculadora e clica em{" "}
            <strong className="text-slate-300">Agendar / Registar Jogo</strong>{" "}
            para construir o teu histórico real.
          </p>
          <button
            type="button"
            onClick={onGoToCalculator}
            className="mt-4 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
          >
            Ir para Calculadora
          </button>
        </section>
      ) : (
        <section className="space-y-3">
          {filteredMatches.map((match) => {
            const outcome = getOutcomeBadge(match);
            const isPending = match.status === "PENDING";

            return (
              <article
                key={match.id}
                data-testid={`match-card-${match.status.toLowerCase()}`}
                className={`rounded-2xl border p-4 transition sm:p-5 ${
                  isPending
                    ? "border-amber-500/35 bg-[#101622]"
                    : "border-slate-800/90 bg-[#0D141F] hover:border-slate-700"
                }`}
              >
                {/* Header badges + Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${outcome.className}`}
                    >
                      {isPending ? (
                        <Clock className="h-3 w-3" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      {outcome.label}
                    </span>

                    {match.slot && (
                      <span className="rounded-md border border-slate-800 bg-[#090F17] px-2 py-0.5 font-mono-tabular text-[11px] font-semibold text-slate-300">
                        S{match.slot.slotNumber} · {match.slot.clubName}
                      </span>
                    )}

                    <span className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-[#090F17] px-2 py-0.5 text-[11px] text-slate-400">
                      {match.isHome ? (
                        <>
                          <Home className="h-3 w-3 text-emerald-400" />
                          Casa
                        </>
                      ) : (
                        <>
                          <Plane className="h-3 w-3 text-sky-400" />
                          Fora (Nv.{match.stadiumLevel})
                        </>
                      )}
                    </span>

                    <span className="font-mono-tabular text-[11px] text-slate-500">
                      {formatShortDate(match.matchDate)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isPending ? (
                      <button
                        type="button"
                        onClick={() => setClosingMatch(match)}
                        data-testid="close-result-button"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Fechar Resultado
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setClosingMatch(match)}
                        aria-label={`Editar resultado contra ${match.opponentName}`}
                        className="rounded-lg border border-slate-800 bg-slate-900/70 p-2 text-slate-400 transition hover:border-slate-600 hover:text-slate-100"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={deletingId === match.id}
                      onClick={() => void handleDelete(match.id)}
                      aria-label={`Remover jogo contra ${match.opponentName}`}
                      className="rounded-lg border border-slate-800 bg-slate-900/70 p-2 text-slate-400 transition hover:border-rose-500/50 hover:bg-rose-500/10 hover:text-rose-300 disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Matchup Title & Score */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-bold text-slate-100 sm:text-lg">
                      vs {match.opponentName}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-400">
                      <span className="font-mono-tabular font-semibold text-emerald-400">
                        {match.usedFormation}
                      </span>{" "}
                      ({match.usedStyle}) contra{" "}
                      <span className="font-mono-tabular font-semibold text-slate-200">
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
                        className="rounded-xl border border-slate-800 bg-[#090F17] px-3.5 py-2 font-mono-tabular text-xl font-extrabold tracking-wider text-slate-100"
                      >
                        {match.goalsFor}
                        <span className="mx-1.5 text-slate-600">–</span>
                        {match.goalsAgainst}
                      </div>
                    )}
                </div>

                {/* Tactical & Stats Metadata Strip */}
                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                  <span className="rounded-md border border-slate-800 bg-[#090F17] px-2 py-0.5 font-mono-tabular text-slate-300">
                    P:{match.sliderPressing} / E:{match.sliderStyle} / T:
                    {match.sliderTempo}
                  </span>
                  <span className="rounded-md border border-slate-800 bg-[#090F17] px-2 py-0.5 text-slate-300">
                    {match.usedAggression} · {match.usedMarking} · FdJ:{" "}
                    {match.usedOffside ? "Sim" : "Não"}
                  </span>
                  <span className="rounded-md border border-slate-800 bg-[#090F17] px-2 py-0.5 text-slate-400">
                    Preset: {PRESET_BADGE[match.sourcePreset]}
                  </span>
                  <span className="rounded-md border border-slate-800 bg-[#090F17] px-2 py-0.5 text-slate-400">
                    Árbitro: {match.refereeColor}
                  </span>
                  {match.usedCamp && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
                      <Flame className="h-3 w-3" />
                      Meu Estágio
                    </span>
                  )}
                  {match.opponentCamp && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-amber-300">
                      <Flame className="h-3 w-3" />
                      Estágio Rival
                    </span>
                  )}
                  {match.shotsFor !== null && match.shotsAgainst !== null && (
                    <span className="rounded-md border border-slate-800 bg-[#090F17] px-2 py-0.5 font-mono-tabular text-sky-300">
                      Remates: {match.shotsFor}-{match.shotsAgainst}
                    </span>
                  )}
                  {match.possessionFor !== null && (
                    <span className="rounded-md border border-slate-800 bg-[#090F17] px-2 py-0.5 font-mono-tabular text-sky-300">
                      Posse: {match.possessionFor}%
                    </span>
                  )}
                </div>

                {match.notes && (
                  <p className="mt-2.5 border-t border-slate-800/70 pt-2 text-xs text-slate-400">
                    {match.notes}
                  </p>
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
