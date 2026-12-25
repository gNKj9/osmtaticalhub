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
  ShieldAlert,
  Sliders,
  Sparkles,
  TrendingDown,
  Trophy,
} from "lucide-react";
import type { MatchLogDTO } from "@/lib/match-validation";
import type { TacticMetaOverrideDTO } from "@/lib/meta-pack-schema";
import type { SlotDTO } from "@/lib/slot-validation";
import {
  computeExtraMetaStats,
  computeMetaAnalytics,
  filterMatchesForMeta,
  type ConfidenceLevel,
} from "@/lib/meta-analytics";
import {
  computeFormationStyleEffectiveness,
  computeRefereeDisciplineMatrix,
  detectRulesUnderReview,
  type DisciplineRiskLevel,
} from "@/lib/learning-loop";
import { OPPONENT_FORMATIONS } from "@/lib/tactics-types";
import { RankBadge } from "@/components/ui/osm-icons";

interface MetaLabViewProps {
  matches: MatchLogDTO[];
  loading: boolean;
  activeSlot: SlotDTO | null;
  overrides?: TacticMetaOverrideDTO[];
  onGoToCalculator?: () => void;
}

function getRiskBadgeClass(risk: DisciplineRiskLevel): string {
  switch (risk) {
    case "Alto":
      return "border-rose-400/60 bg-rose-600/25 text-rose-100";
    case "Moderado":
      return "border-[#FFB020]/60 bg-[#FFB020]/15 text-amber-200";
    case "Baixo":
      return "border-[#4CC827]/55 bg-[#4CC827]/15 text-[#9CF881]";
  }
}

function getConfidenceBadgeClass(level: ConfidenceLevel): string {
  switch (level) {
    case "Alta":
      return "border-[#4CC827]/55 bg-[#4CC827]/15 text-[#9CF881]";
    case "Média":
      return "border-[#20B0FA]/55 bg-[#20B0FA]/15 text-[#7AD8FF]";
    case "Baixa":
      return "border-[#3589B8]/45 bg-[#051B2D]/85 text-sky-200/80";
  }
}

export function MetaLabView({
  matches,
  loading,
  activeSlot,
  overrides = [],
  onGoToCalculator,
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

  const extraStats = useMemo(
    () => computeExtraMetaStats(filteredMatches),
    [filteredMatches]
  );

  const formationStyleRows = useMemo(
    () => computeFormationStyleEffectiveness(filteredMatches),
    [filteredMatches]
  );

  const disciplineRows = useMemo(
    () => computeRefereeDisciplineMatrix(filteredMatches),
    [filteredMatches]
  );

  const rulesUnderReview = useMemo(
    () => detectRulesUnderReview(filteredMatches, overrides),
    [filteredMatches, overrides]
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
      <section className="osm-card flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="meta-lab-scope-toggle"
            onClick={() => setShowAllSlots((v) => !v)}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase transition ${
              showAllSlots ? "osm-pill-cyan" : "osm-pill-amber"
            }`}
          >
            <span>
              {showAllSlots || !activeSlot
                ? "Global (Todas as Épocas)"
                : `Clube atual: ${activeSlot.clubName}`}
            </span>
          </button>

          <select
            aria-label="Filtrar por formação adversária"
            value={opponentFormation}
            onChange={(e) => setOpponentFormation(e.target.value)}
            className="osm-input rounded-xl px-3 py-1.5 font-display text-xs font-bold tracking-wider uppercase"
          >
            <option value="ALL" className="bg-[#062338]">
              Todas Formações Rivais
            </option>
            {OPPONENT_FORMATIONS.map((f) => (
              <option key={f} value={f} className="bg-[#062338]">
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
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase transition ${
                  selected
                    ? "osm-pill-amber"
                    : "osm-card-inset text-sky-100/75 hover:border-[#20B0FA]/60"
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
        <div data-testid="kpi-win-rate" className="osm-card p-4">
          <span className="flex items-center gap-1.5 font-display text-xs font-bold tracking-wider text-[#F5B82E] uppercase">
            <Trophy className="h-3.5 w-3.5" />
            Win Rate
          </span>
          <p className="mt-1 font-display text-3xl font-extrabold text-[#4CC827] font-mono-tabular">
            {summary.winRate.toFixed(1)}%
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-sky-200/75">
            {summary.wins}V · {summary.draws}E · {summary.losses}D
            {extraStats.botMatches > 0 && extraStats.humanWinRate !== null
              ? ` · Hum ${extraStats.humanWinRate.toFixed(0)}%`
              : ""}
          </p>
        </div>

        <div data-testid="kpi-completed-matches" className="osm-card p-4">
          <span className="flex items-center gap-1.5 font-display text-xs font-bold tracking-wider text-[#F5B82E] uppercase">
            <BarChart3 className="h-3.5 w-3.5 text-[#38C4FF]" />
            Jogos Analisados
          </span>
          <p className="mt-1 font-display text-3xl font-extrabold text-white font-mono-tabular">
            {summary.completedMatches}
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-sky-200/75">
            {summary.pendingMatches} pendentes ignorados
          </p>
        </div>

        <div data-testid="kpi-goal-diff" className="osm-card p-4">
          <span className="font-display text-xs font-bold tracking-wider text-[#F5B82E] uppercase">
            Diferença de Golos
          </span>
          <p
            className={`mt-1 font-display text-3xl font-extrabold font-mono-tabular ${
              summary.goalDifference > 0
                ? "text-[#4CC827]"
                : summary.goalDifference < 0
                  ? "text-rose-400"
                  : "text-white"
            }`}
          >
            {summary.goalDifference > 0
              ? `+${summary.goalDifference}`
              : summary.goalDifference}
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-sky-200/75">
            GM {summary.avgGoalsFor.toFixed(1)} · GS{" "}
            {summary.avgGoalsAgainst.toFixed(1)} /jogo
          </p>
        </div>

        <div data-testid="kpi-possession" className="osm-card p-4">
          <span className="font-display text-xs font-bold tracking-wider text-[#F5B82E] uppercase">
            Posse Média
          </span>
          <p className="mt-1 font-display text-3xl font-extrabold text-[#38C4FF] font-mono-tabular">
            {summary.avgPossessionFor !== null
              ? `${summary.avgPossessionFor.toFixed(1)}%`
              : "—"}
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-sky-200/75">
            {summary.avgShotsFor !== null && summary.avgShotsAgainst !== null
              ? `Remates ${summary.avgShotsFor.toFixed(1)}–${summary.avgShotsAgainst.toFixed(1)}`
              : "Sem dados de remates"}
            {extraStats.avgShotAccuracyFor !== null
              ? ` · Prec. ${extraStats.avgShotAccuracyFor.toFixed(0)}%`
              : ""}
          </p>
        </div>
      </section>

      {loading ? (
        <div className="osm-card h-48 animate-pulse" />
      ) : summary.completedMatches === 0 ? (
        <section className="osm-card flex flex-col items-center justify-center px-6 py-12 text-center">
          <FlaskConical className="h-10 w-10 text-sky-300/60" />
          <h3 className="osm-card-gold-title mt-3 text-lg">
            Ainda sem jogos concluídos para este filtro
          </h3>
          <p className="mt-1 max-w-md text-xs text-sky-100/75">
            Fecha o resultado dos teus jogos pendentes no Match Log para veres o
            win rate por matchup, táticas quentes e sugestões de calibração da
            matriz JSON.
          </p>
        </section>
      ) : (
        <>
          {/* Hot Tactics & Low Performance Alerts */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="osm-card p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-[#FFB020]" />
                <h3 className="osm-card-gold-title text-base">
                  Táticas Quentes do Meta
                </h3>
                <span className="ml-auto font-mono-tabular text-[11px] text-sky-200/70">
                  &ge; 2 jogos
                </span>
              </div>

              {hotTactics.length === 0 ? (
                <p className="mt-3 text-xs text-sky-200/70">
                  Regista pelo menos 2 jogos concluídos no mesmo matchup para
                  destacar táticas quentes.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {hotTactics.map((item, idx) => (
                    <div
                      key={item.key}
                      className="osm-card-inset flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <RankBadge rank={idx + 1} />
                        <div className="min-w-0">
                          <p className="truncate font-display text-sm font-extrabold tracking-wide text-white uppercase">
                            {item.usedFormation} · {item.usedStyle}
                          </p>
                          <p className="truncate text-[11px] text-sky-200/75">
                            vs {item.opponentFormation} ({item.opponentStyle}) ·{" "}
                            {item.matches} jogos
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 font-display text-lg font-extrabold text-[#4CC827] font-mono-tabular">
                        {item.winRate.toFixed(0)}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="osm-card p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <TrendingDown className="h-4 w-4 text-rose-400" />
                <h3 className="osm-card-gold-title text-base">
                  Alertas de Baixo Rendimento
                </h3>
                <span className="ml-auto font-mono-tabular text-[11px] text-sky-200/70">
                  &lt; 40% vitórias
                </span>
              </div>

              {lowPerformanceAlerts.length === 0 ? (
                <p className="mt-3 text-xs text-sky-200/70">
                  Nenhum matchup abaixo de 40% vitórias neste momento.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {lowPerformanceAlerts.map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-2 rounded-xl border border-rose-400/35 bg-rose-950/35 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-extrabold text-rose-200 uppercase">
                          {item.usedFormation} · {item.usedStyle}
                        </p>
                        <p className="truncate text-[11px] text-sky-200/75">
                          vs {item.opponentFormation} ({item.opponentStyle}) ·{" "}
                          {item.wins}V-{item.draws}E-{item.losses}D
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${getConfidenceBadgeClass(
                            item.confidence
                          )}`}
                        >
                          {item.confidence}
                        </span>
                        <span className="font-display text-lg font-extrabold text-rose-400 font-mono-tabular">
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
          <section className="osm-card p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="osm-card-gold-title text-base">
                Eficácia por Matchup
              </h3>
              <span className="font-mono-tabular text-[11px] text-sky-200/75">
                {matchups.length} combinações
              </span>
            </div>

            {/* Desktop Broadcast Table with Alternating Translucent Rows */}
            <div className="mt-4 hidden overflow-x-auto rounded-xl border border-[#3589B8]/35 md:block">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-[#051B2D]/90 font-display text-xs font-bold tracking-wider text-[#F5B82E] uppercase">
                    <th className="px-3 py-2.5">#</th>
                    <th className="px-3 py-2.5">Tática Aplicada</th>
                    <th className="px-3 py-2.5">Adversário</th>
                    <th className="px-3 py-2.5 text-right">Jogos</th>
                    <th className="px-3 py-2.5 text-right">V-E-D</th>
                    <th className="px-3 py-2.5 text-right">Win Rate</th>
                    <th className="px-3 py-2.5 text-right">GM / GS</th>
                    <th className="px-3 py-2.5 text-right">Posse</th>
                    <th className="px-3 py-2.5 text-right">Confiança</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#3589B8]/20">
                  {matchups.map((row, idx) => (
                    <tr
                      key={row.key}
                      className={
                        idx % 2 === 0
                          ? "bg-[#0B3552]/40 hover:bg-[#144F75]/55"
                          : "bg-[#062236]/55 hover:bg-[#144F75]/55"
                      }
                    >
                      <td className="px-3 py-2.5">
                        <RankBadge rank={idx + 1} />
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="font-display text-sm font-extrabold text-[#F5B82E] font-mono-tabular">
                          {row.usedFormation}
                        </span>
                        <span className="ml-1.5 text-white">
                          {row.usedStyle}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="font-display text-sm font-bold text-white font-mono-tabular">
                          {row.opponentFormation}
                        </span>
                        <span className="ml-1.5 text-sky-200/80">
                          {row.opponentStyle}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-tabular font-bold text-white">
                        {row.matches}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-tabular text-sky-200">
                        {row.wins}-{row.draws}-{row.losses}
                      </td>
                      <td className="px-3 py-2.5 text-right font-display text-base font-extrabold text-[#4CC827] font-mono-tabular">
                        {row.winRate.toFixed(1)}%
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-tabular text-white">
                        {row.avgGoalsFor.toFixed(1)} /{" "}
                        {row.avgGoalsAgainst.toFixed(1)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono-tabular text-[#38C4FF]">
                        {row.avgPossessionFor !== null
                          ? `${row.avgPossessionFor.toFixed(0)}%`
                          : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <span
                          className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-bold ${getConfidenceBadgeClass(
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
              {matchups.map((row, idx) => (
                <div
                  key={row.key}
                  className="osm-card-inset rounded-xl p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <RankBadge rank={idx + 1} />
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-extrabold text-[#F5B82E] uppercase">
                          {row.usedFormation} · {row.usedStyle}
                        </p>
                        <p className="truncate text-[11px] text-sky-200/80">
                          vs {row.opponentFormation} · {row.opponentStyle}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold ${getConfidenceBadgeClass(
                        row.confidence
                      )}`}
                    >
                      {row.confidence}
                    </span>
                  </div>

                  <div className="mt-2.5 grid grid-cols-3 gap-2 border-t border-[#3589B8]/25 pt-2 text-[11px]">
                    <div>
                      <span className="block text-[10px] text-sky-200/70">
                        Win Rate
                      </span>
                      <span className="font-display text-base font-extrabold text-[#4CC827] font-mono-tabular">
                        {row.winRate.toFixed(1)}%
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-sky-200/70">
                        V-E-D ({row.matches}J)
                      </span>
                      <span className="font-mono-tabular font-bold text-white">
                        {row.wins}-{row.draws}-{row.losses}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-sky-200/70">
                        GM/GS · Posse
                      </span>
                      <span className="font-mono-tabular text-[#38C4FF]">
                        {row.avgGoalsFor.toFixed(1)}/
                        {row.avgGoalsAgainst.toFixed(1)}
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

          {/* Analytics & Learning Loop Section (v1.6.0) */}
          <section
            data-testid="learning-loop-analytics-section"
            className="space-y-4"
          >
            {/* Pack Review Flag Banner */}
            {rulesUnderReview.length > 0 && (
              <div
                data-testid="rules-under-review-panel"
                className="osm-card space-y-2.5 border-rose-400/60 bg-rose-950/35 p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-rose-400" />
                    <h3 className="font-display text-base font-extrabold tracking-wider text-rose-200 uppercase">
                      Regras sob Revisão ({rulesUnderReview.length})
                    </h3>
                  </div>
                  {onGoToCalculator && (
                    <button
                      type="button"
                      onClick={onGoToCalculator}
                      className="osm-pill-amber rounded-lg px-3 py-1 font-display text-xs font-extrabold tracking-wider uppercase"
                    >
                      Testar no Sandbox
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {rulesUnderReview.map((rule) => (
                    <div
                      key={rule.key}
                      className="rounded-xl border border-rose-400/40 bg-[#051B2D]/85 p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-display text-sm font-extrabold text-white uppercase">
                          {rule.usedFormation} vs {rule.opponentFormation}
                          {rule.isPackRule && (
                            <span className="ml-2 rounded bg-[#F5B82E]/20 px-1.5 py-0.5 text-[10px] text-[#FFE17D]">
                              Pack Ativo
                            </span>
                          )}
                        </span>
                        <span className="font-mono-tabular font-bold text-rose-300">
                          {rule.reason}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-sky-100/85">
                        {rule.suggestion}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Formation + Style Effectiveness & Referee Discipline Grid */}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {/* Formation & Style Effectiveness */}
              <div className="osm-card p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-[#38C4FF]" />
                    <h3 className="osm-card-gold-title text-base">
                      Eficácia por Formação & Estilo
                    </h3>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-sky-200/75">
                    {formationStyleRows.length} tática(s)
                  </span>
                </div>

                <div className="mt-3 space-y-2">
                  {formationStyleRows.map((row) => (
                    <div
                      key={row.key}
                      className="osm-card-inset rounded-xl p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-display text-sm font-extrabold text-white uppercase">
                          <span className="text-[#F5B82E]">
                            {row.usedFormation}
                          </span>{" "}
                          · {row.usedStyle}
                        </span>
                        <span className="font-display text-base font-extrabold text-[#4CC827] font-mono-tabular">
                          {row.winRate.toFixed(1)}% ({row.wins}V-{row.draws}E-
                          {row.losses}D)
                        </span>
                      </div>

                      <div className="mt-2 grid grid-cols-3 gap-2 font-mono-tabular text-[11px] text-sky-200/85">
                        <div>
                          <span className="block text-[10px] text-sky-300/70">
                            Posse Média
                          </span>
                          <strong className="text-[#38C4FF]">
                            {row.avgPossession !== null
                              ? `${row.avgPossession.toFixed(0)}%`
                              : "—"}
                          </strong>
                        </div>
                        <div>
                          <span className="block text-[10px] text-sky-300/70">
                            Remates (F/C)
                          </span>
                          <strong className="text-white">
                            {row.avgShotsFor !== null &&
                            row.avgShotsAgainst !== null
                              ? `${row.avgShotsFor.toFixed(1)} / ${row.avgShotsAgainst.toFixed(1)}`
                              : "—"}
                          </strong>
                        </div>
                        <div>
                          <span className="block text-[10px] text-sky-300/70">
                            Conversão Média
                          </span>
                          <strong className="text-[#F5B82E]">
                            {row.avgConversionRate !== null
                              ? `${row.avgConversionRate.toFixed(0)}%`
                              : "—"}
                          </strong>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Referee + Tackling Discipline Matrix */}
              <div className="osm-card p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-[#FFB020]" />
                    <h3 className="osm-card-gold-title text-base">
                      Disciplina por Árbitro & Desarme
                    </h3>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-sky-200/75">
                    {disciplineRows.length} par(es)
                  </span>
                </div>

                <div className="mt-3 space-y-2">
                  {disciplineRows.map((row) => (
                    <div
                      key={row.key}
                      className="osm-card-inset rounded-xl p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-display text-sm font-extrabold text-white uppercase">
                          Árbitro{" "}
                          <span className="text-[#F5B82E]">
                            {row.refereeColor}
                          </span>{" "}
                          + {row.usedAggression}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-tabular text-[11px] text-sky-200/75">
                            {row.matches}J
                          </span>
                          <span
                            className={`rounded-md border px-2 py-0.5 font-display text-[10px] font-extrabold tracking-wider uppercase ${getRiskBadgeClass(
                              row.riskLevel
                            )}`}
                          >
                            Risco {row.riskLevel}
                          </span>
                        </div>
                      </div>

                      <div className="mt-2 grid grid-cols-3 gap-2 font-mono-tabular text-[11px] text-sky-200/85">
                        <div>
                          <span className="block text-[10px] text-sky-300/70">
                            Faltas / jogo
                          </span>
                          <strong className="text-white">
                            {row.avgFouls !== null
                              ? row.avgFouls.toFixed(1)
                              : "—"}
                          </strong>
                        </div>
                        <div>
                          <span className="block text-[10px] text-sky-300/70">
                            Amarelos / jogo
                          </span>
                          <strong className="text-yellow-300">
                            {row.avgYellows !== null
                              ? row.avgYellows.toFixed(2)
                              : "—"}
                          </strong>
                        </div>
                        <div>
                          <span className="block text-[10px] text-sky-300/70">
                            Vermelhos / jogo
                          </span>
                          <strong
                            className={
                              row.avgReds !== null && row.avgReds > 0
                                ? "text-rose-400"
                                : "text-[#9CF881]"
                            }
                          >
                            {row.avgReds !== null
                              ? row.avgReds.toFixed(2)
                              : "—"}
                          </strong>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Calibration Suggestions */}
          <section className="osm-card p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-[#F5B82E]" />
                <h3 className="osm-card-gold-title text-base">
                  Sugestões de Calibração da Matriz
                </h3>
              </div>
              <code className="osm-card-inset rounded-md px-2 py-0.5 font-mono-tabular text-[10px] text-sky-200">
                src/config/tactics-matrix.json
              </code>
            </div>

            <div className="mt-3 space-y-2.5">
              {calibrationSuggestions.map((sug) => {
                const style =
                  sug.status === "warning"
                    ? {
                        border: "border-rose-400/45 bg-rose-950/35",
                        icon: AlertTriangle,
                        iconColor: "text-rose-400",
                        tag: "Rever Matriz",
                      }
                    : sug.status === "upgrade"
                      ? {
                          border: "border-[#FFB020]/50 bg-[#FFB020]/10",
                          icon: Sparkles,
                          iconColor: "text-[#FFB020]",
                          tag: "Oportunidade de Calibração",
                        }
                      : {
                          border: "border-[#4CC827]/40 bg-[#4CC827]/10",
                          icon: CheckCircle2,
                          iconColor: "text-[#4CC827]",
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
                        <Icon
                          className={`h-4 w-4 shrink-0 ${style.iconColor}`}
                        />
                        <span className="font-display text-sm font-extrabold text-white uppercase font-mono-tabular">
                          vs {sug.opponentFormation}
                        </span>
                        <span className="rounded bg-[#051B2D]/90 px-2 py-0.5 font-display text-[11px] font-bold tracking-wider text-sky-100 uppercase">
                          {style.tag}
                        </span>
                      </div>

                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${getConfidenceBadgeClass(
                          sug.confidence
                        )}`}
                      >
                        Confiança {sug.confidence} ({sug.sampleSize}J)
                      </span>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-sky-100/85">
                      {sug.message}
                    </p>

                    <div className="mt-2.5 flex flex-wrap gap-2 font-mono-tabular text-[11px] text-sky-200">
                      <span className="osm-card-inset rounded-md px-2 py-0.5">
                        Matriz Favorável: {sug.matrixFavorable}
                      </span>
                      <span className="osm-card-inset rounded-md px-2 py-0.5">
                        Matriz Underdog: {sug.matrixUnderdog}
                      </span>
                      <span className="osm-card-inset rounded-md px-2 py-0.5 font-bold text-[#4CC827]">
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
