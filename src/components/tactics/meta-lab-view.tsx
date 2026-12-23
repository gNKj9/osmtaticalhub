"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Flame,
  FlaskConical,
  Home,
  Plane,
  Sliders,
  Sparkles,
  TrendingDown,
  Trophy,
} from "lucide-react";
import type { MatchLogDTO } from "@/lib/match-validation";
import type { SlotDTO } from "@/lib/slot-validation";
import {
  computeMetaAnalytics,
  filterMatchesForMeta,
  type ConfidenceLevel,
} from "@/lib/meta-analytics";
import { OPPONENT_FORMATIONS } from "@/lib/tactics-types";

interface MetaLabViewProps {
  matches: MatchLogDTO[];
  loading: boolean;
  activeSlot: SlotDTO | null;
}

function getConfidenceBadgeClass(level: ConfidenceLevel): string {
  switch (level) {
    case "Alta":
      return "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
    case "Média":
      return "border-sky-500/40 bg-sky-500/15 text-sky-300";
    case "Baixa":
      return "border-slate-700 bg-slate-800/90 text-slate-400";
  }
}

export function MetaLabView({
  matches,
  loading,
  activeSlot,
}: MetaLabViewProps) {
  const [showAllSlots, setShowAllSlots] = useState(true);
  const [opponentFormation, setOpponentFormation] = useState<string>("ALL");
  const [venue, setVenue] = useState<"all" | "home" | "away">("all");

  const filteredMatches = useMemo(
    () =>
      filterMatchesForMeta(matches, {
        slotId: showAllSlots ? null : activeSlot?.id ?? null,
        opponentFormation,
        venue,
      }),
    [matches, showAllSlots, activeSlot, opponentFormation, venue]
  );

  const analytics = useMemo(
    () => computeMetaAnalytics(filteredMatches),
    [filteredMatches]
  );

  const {
    summary,
    matchups,
    hotTactics,
    lowPerformanceAlerts,
    calibrationSuggestions,
  } = analytics;

  return (
    <div className="space-y-5" data-testid="meta-lab-view">
      {/* Filter Controls */}
      <section className="flex flex-col gap-3 rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAllSlots((v) => !v)}
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              showAllSlots
                ? "border-sky-500/50 bg-sky-500/15 text-sky-200"
                : "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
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
                : `Slot: ${activeSlot.clubName}`}
            </span>
          </button>

          <select
            aria-label="Filtrar por formação adversária"
            value={opponentFormation}
            onChange={(e) => setOpponentFormation(e.target.value)}
            className="rounded-xl border border-slate-700 bg-[#090F17] px-3 py-1.5 font-mono-tabular text-xs font-semibold text-slate-200 focus:border-emerald-500 focus:outline-none"
          >
            <option value="ALL" className="bg-[#0D141F]">
              Todas Formações Rivais
            </option>
            {OPPONENT_FORMATIONS.map((f) => (
              <option key={f} value={f} className="bg-[#0D141F]">
                vs {f}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          {(
            [
              { id: "all", label: "Casa & Fora", icon: null },
              { id: "home", label: "Casa", icon: Home },
              { id: "away", label: "Fora", icon: Plane },
            ] as const
          ).map((opt) => {
            const Icon = opt.icon;
            const selected = venue === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setVenue(opt.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  selected
                    ? "border-emerald-500 bg-emerald-500/15 text-emerald-200"
                    : "border-slate-800 bg-[#090F17] text-slate-400 hover:border-slate-700"
                }`}
              >
                {Icon && <Icon className="h-3 w-3" />}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Global KPI Cards */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div
          data-testid="kpi-win-rate"
          className="rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4"
        >
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
            <Trophy className="h-3.5 w-3.5 text-emerald-400" />
            Win Rate
          </span>
          <p className="mt-1.5 font-mono-tabular text-2xl font-extrabold text-emerald-400">
            {summary.winRate.toFixed(1)}%
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-slate-500">
            {summary.wins}V · {summary.draws}E · {summary.losses}D
          </p>
        </div>

        <div
          data-testid="kpi-completed-matches"
          className="rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4"
        >
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
            <BarChart3 className="h-3.5 w-3.5 text-sky-400" />
            Jogos Analisados
          </span>
          <p className="mt-1.5 font-mono-tabular text-2xl font-extrabold text-slate-100">
            {summary.completedMatches}
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-slate-500">
            {summary.pendingMatches} pendentes ignorados
          </p>
        </div>

        <div
          data-testid="kpi-goal-diff"
          className="rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4"
        >
          <span className="text-[11px] font-medium text-slate-400">
            Diferença de Golos
          </span>
          <p
            className={`mt-1.5 font-mono-tabular text-2xl font-extrabold ${
              summary.goalDifference > 0
                ? "text-emerald-400"
                : summary.goalDifference < 0
                  ? "text-rose-400"
                  : "text-slate-100"
            }`}
          >
            {summary.goalDifference > 0
              ? `+${summary.goalDifference}`
              : summary.goalDifference}
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-slate-500">
            GM {summary.avgGoalsFor.toFixed(1)} · GS{" "}
            {summary.avgGoalsAgainst.toFixed(1)} /jogo
          </p>
        </div>

        <div
          data-testid="kpi-possession"
          className="rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4"
        >
          <span className="text-[11px] font-medium text-slate-400">
            Posse Média
          </span>
          <p className="mt-1.5 font-mono-tabular text-2xl font-extrabold text-sky-300">
            {summary.avgPossessionFor !== null
              ? `${summary.avgPossessionFor.toFixed(1)}%`
              : "—"}
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-slate-500">
            {summary.avgShotsFor !== null && summary.avgShotsAgainst !== null
              ? `Remates ${summary.avgShotsFor.toFixed(1)} – ${summary.avgShotsAgainst.toFixed(1)}`
              : "Sem dados de remates"}
          </p>
        </div>
      </section>

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl border border-slate-800 bg-[#0D141F]" />
      ) : summary.completedMatches === 0 ? (
        <section className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-[#0B111A] px-6 py-12 text-center">
          <FlaskConical className="h-9 w-9 text-slate-600" />
          <h3 className="mt-3 text-sm font-bold text-slate-200">
            Ainda sem jogos concluídos para este filtro
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            Fecha o resultado dos teus jogos pendentes no Match Log para veres o
            win rate por matchup, táticas quentes e sugestões de calibração da
            matriz JSON.
          </p>
        </section>
      ) : (
        <>
          {/* Hot Tactics & Low Performance Alerts */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-emerald-500/30 bg-[#0D141F] p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-100">
                  Táticas Quentes do Meta
                </h3>
                <span className="ml-auto font-mono-tabular text-[10px] text-slate-500">
                  &ge; 2 jogos
                </span>
              </div>

              {hotTactics.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">
                  Regista pelo menos 2 jogos concluídos no mesmo matchup para
                  destacar táticas quentes.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {hotTactics.map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#090F17] px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-emerald-300">
                          {item.usedFormation} · {item.usedStyle}
                        </p>
                        <p className="truncate text-[11px] text-slate-400">
                          vs {item.opponentFormation} ({item.opponentStyle}) ·{" "}
                          {item.matches} jogos
                        </p>
                      </div>
                      <span className="shrink-0 font-mono-tabular text-sm font-extrabold text-emerald-400">
                        {item.winRate.toFixed(0)}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-rose-500/30 bg-[#0D141F] p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <TrendingDown className="h-4 w-4 text-rose-400" />
                <h3 className="text-sm font-bold text-slate-100">
                  Alertas de Baixo Rendimento
                </h3>
                <span className="ml-auto font-mono-tabular text-[10px] text-slate-500">
                  &lt; 40% vitórias
                </span>
              </div>

              {lowPerformanceAlerts.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">
                  Nenhum matchup abaixo de 40% vitórias neste momento.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {lowPerformanceAlerts.map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/20 bg-[#090F17] px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-rose-300">
                          {item.usedFormation} · {item.usedStyle}
                        </p>
                        <p className="truncate text-[11px] text-slate-400">
                          vs {item.opponentFormation} ({item.opponentStyle}) ·{" "}
                          {item.wins}V-{item.draws}E-{item.losses}D
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${getConfidenceBadgeClass(
                            item.confidence
                          )}`}
                        >
                          {item.confidence}
                        </span>
                        <span className="font-mono-tabular text-sm font-extrabold text-rose-400">
                          {item.winRate.toFixed(0)}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Matchup Effectiveness Table (Desktop) + Cards (Mobile) */}
          <section className="rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-100">
                Eficácia por Matchup
              </h3>
              <span className="font-mono-tabular text-[11px] text-slate-500">
                {matchups.length} combinações
              </span>
            </div>

            {/* Desktop Table */}
            <div className="mt-4 hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    <th className="pb-2.5 pr-3">Tática Aplicada</th>
                    <th className="pb-2.5 pr-3">Adversário</th>
                    <th className="pb-2.5 pr-3 text-right">Jogos</th>
                    <th className="pb-2.5 pr-3 text-right">V-E-D</th>
                    <th className="pb-2.5 pr-3 text-right">Win Rate</th>
                    <th className="pb-2.5 pr-3 text-right">GM / GS</th>
                    <th className="pb-2.5 pr-3 text-right">Posse</th>
                    <th className="pb-2.5 text-right">Confiança</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {matchups.map((row) => (
                    <tr key={row.key} className="hover:bg-slate-900/40">
                      <td className="py-3 pr-3">
                        <span className="font-mono-tabular font-bold text-emerald-400">
                          {row.usedFormation}
                        </span>
                        <span className="ml-1.5 text-slate-300">
                          {row.usedStyle}
                        </span>
                      </td>
                      <td className="py-3 pr-3">
                        <span className="font-mono-tabular font-semibold text-slate-200">
                          {row.opponentFormation}
                        </span>
                        <span className="ml-1.5 text-slate-400">
                          {row.opponentStyle}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-right font-mono-tabular font-semibold text-slate-200">
                        {row.matches}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono-tabular text-slate-400">
                        {row.wins}-{row.draws}-{row.losses}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono-tabular font-bold text-slate-100">
                        {row.winRate.toFixed(1)}%
                      </td>
                      <td className="py-3 pr-3 text-right font-mono-tabular text-slate-300">
                        {row.avgGoalsFor.toFixed(1)} /{" "}
                        {row.avgGoalsAgainst.toFixed(1)}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono-tabular text-sky-300">
                        {row.avgPossessionFor !== null
                          ? `${row.avgPossessionFor.toFixed(0)}%`
                          : "—"}
                      </td>
                      <td className="py-3 text-right">
                        <span
                          className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-semibold ${getConfidenceBadgeClass(
                            row.confidence
                          )}`}
                        >
                          {row.confidence}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="mt-3 space-y-2.5 md:hidden">
              {matchups.map((row) => (
                <div
                  key={row.key}
                  className="rounded-xl border border-slate-800 bg-[#090F17] p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-emerald-400">
                        {row.usedFormation} · {row.usedStyle}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        vs {row.opponentFormation} · {row.opponentStyle}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${getConfidenceBadgeClass(
                        row.confidence
                      )}`}
                    >
                      {row.confidence}
                    </span>
                  </div>

                  <div className="mt-2.5 grid grid-cols-3 gap-2 border-t border-slate-800/70 pt-2 text-[11px]">
                    <div>
                      <span className="block text-[10px] text-slate-500">
                        Win Rate
                      </span>
                      <span className="font-mono-tabular font-bold text-slate-100">
                        {row.winRate.toFixed(1)}%
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">
                        V-E-D ({row.matches}J)
                      </span>
                      <span className="font-mono-tabular text-slate-300">
                        {row.wins}-{row.draws}-{row.losses}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">
                        GM/GS · Posse
                      </span>
                      <span className="font-mono-tabular text-sky-300">
                        {row.avgGoalsFor.toFixed(1)}/{row.avgGoalsAgainst.toFixed(1)}
                        {row.avgPossessionFor !== null
                          ? ` · ${row.avgPossessionFor.toFixed(0)}%`
                          : ""}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Calibration Suggestions vs tactics-matrix.json */}
          <section className="rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-100">
                  Sugestões de Calibração da Matriz
                </h3>
              </div>
              <code className="rounded-md border border-slate-800 bg-[#090F17] px-2 py-0.5 font-mono-tabular text-[10px] text-slate-400">
                src/config/tactics-matrix.json
              </code>
            </div>

            <div className="mt-3 space-y-2.5">
              {calibrationSuggestions.map((sug) => {
                const style =
                  sug.status === "warning"
                    ? {
                        border: "border-rose-500/35 bg-rose-500/5",
                        icon: AlertTriangle,
                        iconColor: "text-rose-400",
                        tag: "Rever Matriz",
                      }
                    : sug.status === "upgrade"
                      ? {
                          border: "border-amber-500/35 bg-amber-500/5",
                          icon: Sparkles,
                          iconColor: "text-amber-400",
                          tag: "Oportunidade de Calibração",
                        }
                      : {
                          border: "border-emerald-500/30 bg-emerald-500/5",
                          icon: CheckCircle2,
                          iconColor: "text-emerald-400",
                          tag: "Alinhado com Meta",
                        };

                const Icon = style.icon;

                return (
                  <article
                    key={sug.opponentFormation}
                    className={`rounded-xl border p-3.5 ${style.border}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Icon className={`h-4 w-4 shrink-0 ${style.iconColor}`} />
                        <span className="font-mono-tabular text-xs font-bold text-slate-100">
                          vs {sug.opponentFormation}
                        </span>
                        <span className="rounded bg-slate-900/90 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                          {style.tag}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${getConfidenceBadgeClass(
                            sug.confidence
                          )}`}
                        >
                          Confiança {sug.confidence} ({sug.sampleSize}J)
                        </span>
                      </div>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-slate-300">
                      {sug.message}
                    </p>

                    <div className="mt-2.5 flex flex-wrap gap-2 font-mono-tabular text-[11px] text-slate-400">
                      <span className="rounded-md border border-slate-800 bg-[#090F17] px-2 py-0.5">
                        Matriz Favorável: {sug.matrixFavorable}
                      </span>
                      <span className="rounded-md border border-slate-800 bg-[#090F17] px-2 py-0.5">
                        Matriz Underdog: {sug.matrixUnderdog}
                      </span>
                      <span className="rounded-md border border-slate-800 bg-[#090F17] px-2 py-0.5 text-emerald-300">
                        Real: {sug.observedTactic} ({sug.observedWinRate}%)
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
