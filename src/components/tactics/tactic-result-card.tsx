"use client";

import Link from "next/link";
import {
  AlertTriangle,
  Award,
  CalendarPlus,
  CheckCircle2,
  Flame,
  History,
  Info,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Swords,
  Users,
} from "lucide-react";
import {
  evaluateTacticCoherence,
  getSliderDescriptor,
  type CoherenceGrade,
  type TacticCoherenceResult,
} from "@/lib/tactics-engine";
import type {
  LearningLoopResult,
  PresetProvenance,
} from "@/lib/meta-analytics";
import {
  getTacticHistoryBadge,
  type RuleUnderReviewAlert,
  type TacticHistoryBadge,
} from "@/lib/learning-loop";
import {
  getFormationVariantSuggestions,
  optimizeLineupForFormation,
  validateForwardsSupportRule,
} from "@/lib/squad-optimizer";
import type { SquadPlayerDTO } from "@/lib/squad-validation";
import type { MatchLogDTO, SourcePreset } from "@/lib/match-validation";
import type {
  AggressionLevel,
  TacticalRecommendation,
  TacticSetup,
} from "@/lib/tactics-types";
import { PitchPreview } from "@/components/tactics/pitch-preview";

function getCoherenceBadgeClass(grade: CoherenceGrade): string {
  switch (grade) {
    case "OTIMO":
      return "border-[#4CC827]/60 bg-[#4CC827]/15 text-[#9CF881]";
    case "ATENCAO":
      return "border-[#FFB020]/65 bg-[#FFB020]/15 text-amber-200";
    case "CRITICO":
      return "border-rose-400/70 bg-rose-600/25 text-rose-100";
  }
}

function getCoherenceGradeLabel(grade: CoherenceGrade): string {
  switch (grade) {
    case "OTIMO":
      return "ÓTIMO";
    case "ATENCAO":
      return "ATENÇÃO";
    case "CRITICO":
      return "CRÍTICO";
  }
}

function CoherenceBadge({
  coherence,
  testId,
}: {
  coherence: TacticCoherenceResult;
  testId?: string;
}) {
  return (
    <span
      data-testid={testId}
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-display text-[11px] font-extrabold tracking-wider font-mono-tabular uppercase ${getCoherenceBadgeClass(
        coherence.grade
      )}`}
    >
      <ShieldCheck className="h-3 w-3 shrink-0" />
      <span>
        Coerência {coherence.score}/100 ·{" "}
        {getCoherenceGradeLabel(coherence.grade)}
      </span>
    </span>
  );
}

function ProvenanceBadge({
  provenance,
  testId,
}: {
  provenance?: PresetProvenance;
  testId?: string;
}) {
  if (!provenance) return null;
  const cls = provenance.isPromoted
    ? "border-[#F5B82E]/80 bg-[#F5B82E]/20 text-[#FFE17D]"
    : provenance.isValidated
      ? "border-[#4CC827]/60 bg-[#4CC827]/15 text-[#9CF881]"
      : "border-[#3589B8]/45 bg-[#051B2D]/85 text-sky-200/85";

  return (
    <span
      data-testid={testId}
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-display text-[10px] font-extrabold tracking-wider uppercase ${cls}`}
    >
      {provenance.isPromoted ? (
        <Award className="h-3 w-3 shrink-0 text-[#F5B82E]" />
      ) : provenance.isValidated ? (
        <Sparkles className="h-3 w-3 shrink-0 text-[#4CC827]" />
      ) : null}
      <span className="truncate">{provenance.badgeText}</span>
    </span>
  );
}

function HistoryBadgePill({
  badge,
  testId,
}: {
  badge: TacticHistoryBadge | null;
  testId?: string;
}) {
  if (!badge) return null;
  const cls =
    badge.scope === "matchup"
      ? "border-[#20B0FA]/60 bg-[#20B0FA]/15 text-[#8CE0FF]"
      : "border-[#3589B8]/50 bg-[#051B2D]/85 text-sky-200";

  return (
    <span
      data-testid={testId}
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono-tabular text-[10px] font-bold ${cls}`}
    >
      <History className="h-3 w-3 shrink-0 text-[#38C4FF]" />
      <span>{badge.label}</span>
    </span>
  );
}

function getAggressionBadgeClass(aggression: AggressionLevel): string {
  switch (aggression) {
    case "Bruto":
      return "border-rose-400/60 bg-rose-500/20 text-rose-100";
    case "Agressivo":
      return "border-amber-400/60 bg-amber-500/20 text-amber-100";
    case "Normal":
      return "border-sky-400/60 bg-sky-500/20 text-sky-100";
    case "Cuidadoso":
      return "border-[#4CC827]/60 bg-[#4CC827]/20 text-[#9CF881]";
  }
}

function SliderBar({
  label,
  value,
  descriptor,
  accent = "amber",
}: {
  label: string;
  value: number;
  descriptor: string;
  accent?: "amber" | "cyan" | "green";
}) {
  const barClass =
    accent === "cyan"
      ? "osm-progress-bar-cyan"
      : accent === "green"
        ? "osm-progress-bar-green"
        : "osm-progress-bar-amber";

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-display text-xs font-bold tracking-wider text-sky-100 uppercase">
          {label}
        </span>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-sky-200/75">{descriptor}</span>
          <span className="font-display text-base font-extrabold text-[#F5B82E] font-mono-tabular">
            {value}
          </span>
        </div>
      </div>
      <div className="osm-progress-track mt-1.5 h-2.5 w-full">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barClass}`}
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}

function formatDelta(n: number): string {
  if (n > 0) return `+${n}`;
  return String(n);
}

function AlternativeCard({
  setup,
  variant,
  coherence,
  provenance,
  historyBadge,
  reviewAlert,
  onLogMatch,
}: {
  setup: TacticSetup;
  variant: "conservative" | "offensive";
  coherence: TacticCoherenceResult;
  provenance?: PresetProvenance;
  historyBadge?: TacticHistoryBadge | null;
  reviewAlert?: RuleUnderReviewAlert | null;
  onLogMatch?: (setup: TacticSetup, sourcePreset: SourcePreset) => void;
}) {
  const isConservative = variant === "conservative";
  const accent = isConservative ? "cyan" : "amber";
  const sourcePreset: SourcePreset = isConservative
    ? "conservadora"
    : "ofensiva";

  return (
    <article
      data-testid={`tactic-${variant}`}
      className="osm-card flex flex-col justify-between p-4 transition hover:border-[#52B5EB]/80 sm:p-5"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 font-display text-xs font-extrabold tracking-wider uppercase ${
              isConservative ? "osm-pill-cyan" : "osm-pill-amber"
            }`}
          >
            {isConservative ? (
              <Shield className="h-3 w-3" />
            ) : (
              <Flame className="h-3 w-3" />
            )}
            {setup.label}
          </span>

          <span
            className={`rounded-md border px-2 py-0.5 font-display text-xs font-bold tracking-wider uppercase ${getAggressionBadgeClass(
              setup.aggression
            )}`}
          >
            {setup.aggression}
          </span>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <CoherenceBadge
            coherence={coherence}
            testId={`coherence-badge-${variant}`}
          />
          <ProvenanceBadge
            provenance={provenance}
            testId={`provenance-badge-${variant}`}
          />
          <HistoryBadgePill
            badge={historyBadge ?? null}
            testId={`history-badge-${variant}`}
          />
        </div>

        {reviewAlert && (
          <div
            data-testid={`review-alert-${variant}`}
            className="mt-2 flex items-start gap-2 rounded-lg border border-rose-400/55 bg-rose-950/45 px-2.5 py-1.5 text-[11px] text-rose-100"
          >
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
            <span>
              <strong className="font-display tracking-wider uppercase">
                Regra sob revisão:
              </strong>{" "}
              {reviewAlert.reason}.
            </span>
          </div>
        )}

        {coherence.issues.length > 0 && (
          <div className="mt-2 space-y-1">
            {coherence.issues.map((issue) => (
              <p
                key={issue.code}
                className={`rounded-lg border px-2.5 py-1 text-[11px] ${
                  issue.severity === "critical"
                    ? "border-rose-400/55 bg-rose-950/45 text-rose-100"
                    : "border-[#FFB020]/45 bg-[#FFB020]/10 text-amber-100"
                }`}
              >
                <strong className="font-mono-tabular">-{issue.penalty}</strong>{" "}
                {issue.title}
              </p>
            ))}
          </div>
        )}

        <div className="mt-3 flex items-baseline justify-between gap-2">
          <h4 className="font-display text-3xl font-extrabold tracking-wide text-white font-mono-tabular">
            {setup.formation}
          </h4>
          <span className="osm-card-inset rounded-lg px-2.5 py-1 font-display text-xs font-bold tracking-wider text-[#F5B82E] uppercase">
            {setup.playStyle}
          </span>
        </div>

        {/* Sliders */}
        <div className="mt-4 space-y-2.5">
          <SliderBar
            label="Pressão"
            value={setup.sliders.pressing}
            descriptor={getSliderDescriptor("pressing", setup.sliders.pressing)}
            accent={accent}
          />
          <SliderBar
            label="Estilo"
            value={setup.sliders.style}
            descriptor={getSliderDescriptor("style", setup.sliders.style)}
            accent={accent}
          />
          <SliderBar
            label="Tempo"
            value={setup.sliders.tempo}
            descriptor={getSliderDescriptor("tempo", setup.sliders.tempo)}
            accent={accent}
          />
        </div>

        {/* Line instructions */}
        <div className="mt-4 grid grid-cols-3 gap-1.5 text-[11px]">
          <div className="osm-card-inset rounded-lg p-2">
            <span className="block font-display text-[10px] font-bold tracking-wider text-[#F5B82E] uppercase">
              Ataque
            </span>
            <span className="mt-0.5 block font-semibold text-white">
              {setup.lineInstructions.attack}
            </span>
          </div>
          <div className="osm-card-inset rounded-lg p-2">
            <span className="block font-display text-[10px] font-bold tracking-wider text-[#F5B82E] uppercase">
              Meio
            </span>
            <span className="mt-0.5 block font-semibold text-white">
              {setup.lineInstructions.midfield}
            </span>
          </div>
          <div className="osm-card-inset rounded-lg p-2">
            <span className="block font-display text-[10px] font-bold tracking-wider text-[#F5B82E] uppercase">
              Defesa
            </span>
            <span className="mt-0.5 block font-semibold text-white">
              {setup.lineInstructions.defense}
            </span>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-2 text-[11px]">
          <span className="osm-card-inset rounded-md px-2.5 py-1 text-sky-200">
            Marcação: <strong className="text-white">{setup.marking}</strong>
          </span>
          <span className="osm-card-inset rounded-md px-2.5 py-1 text-sky-200">
            Fora de Jogo:{" "}
            <strong className="text-white">
              {setup.offsideTrap ? "Sim" : "Não"}
            </strong>
          </span>
        </div>
      </div>

      <div className="mt-4 space-y-3 border-t border-[#3589B8]/30 pt-3">
        <p className="text-xs leading-relaxed text-sky-100/80">
          {setup.rationale}
        </p>

        {setup.contextualNotes.length > 0 && (
          <div
            data-testid={`contextual-notes-${variant}`}
            className="space-y-1.5"
          >
            {setup.contextualNotes.map((note) => (
              <div
                key={note}
                className="flex items-start gap-2 rounded-lg border border-[#20B0FA]/40 bg-[#051B2D]/85 px-2.5 py-2 text-[11px] leading-snug text-sky-100"
              >
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#38C4FF]" />
                <span>{note}</span>
              </div>
            ))}
          </div>
        )}

        {onLogMatch && (
          <button
            type="button"
            onClick={() => onLogMatch(setup, sourcePreset)}
            data-testid={`log-match-${variant}`}
            className="osm-pill-cyan flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 font-display text-xs font-extrabold tracking-wider uppercase transition"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            <span>Agendar / Registar Jogo</span>
          </button>
        )}
      </div>
    </article>
  );
}

export function TacticResultCard({
  recommendation,
  learningLoop = null,
  matches = [],
  rulesUnderReview = [],
  squadPlayers = [],
  sectorContext,
  hasActiveOverride = false,
  onLogMatch,
}: {
  recommendation: TacticalRecommendation;
  learningLoop?: LearningLoopResult | null;
  matches?: readonly MatchLogDTO[];
  rulesUnderReview?: readonly RuleUnderReviewAlert[];
  squadPlayers?: readonly SquadPlayerDTO[];
  sectorContext?: {
    ownDefRating?: number | null;
    opponentAttRating?: number | null;
  };
  hasActiveOverride?: boolean;
  onLogMatch?: (setup: TacticSetup, sourcePreset: SourcePreset) => void;
}) {
  const { primary, conservative, offensive, alerts, appliedModifiers, profileUsed, input } =
    recommendation;

  const primaryForwardsValidation =
    squadPlayers.length > 0 &&
    primary.lineInstructions.attack === "Apoiar Meio-Campo"
      ? validateForwardsSupportRule(
          optimizeLineupForFormation(squadPlayers, primary.formation, {
            excludeListed: true,
          }).starters
        )
      : null;

  const compareXiHref = `/plantel?formations=${getFormationVariantSuggestions(
    primary.formation
  ).join(",")}`;

  const primaryHistory = getTacticHistoryBadge(matches, {
    usedFormation: primary.formation,
    opponentFormation: input.opponentFormation,
  });
  const conservativeHistory = getTacticHistoryBadge(matches, {
    usedFormation: conservative.formation,
    opponentFormation: input.opponentFormation,
  });
  const offensiveHistory = getTacticHistoryBadge(matches, {
    usedFormation: offensive.formation,
    opponentFormation: input.opponentFormation,
  });

  const findReviewAlert = (formation: string) =>
    rulesUnderReview.find(
      (r) =>
        r.usedFormation === formation &&
        r.opponentFormation === input.opponentFormation
    ) ?? null;

  const primaryReviewAlert = findReviewAlert(primary.formation);
  const conservativeReviewAlert = findReviewAlert(conservative.formation);
  const offensiveReviewAlert = findReviewAlert(offensive.formation);

  const primaryCoherence = evaluateTacticCoherence({
    formation: primary.formation,
    playStyle: primary.playStyle,
    marking: primary.marking,
    offsideTrap: primary.offsideTrap,
    sliders: primary.sliders,
    aggression: primary.aggression,
    lineInstructions: primary.lineInstructions,
    refereeSeverity: input.refereeSeverity,
    squadStrength: input.squadStrength,
    ownDefRating: sectorContext?.ownDefRating,
    opponentAttRating: sectorContext?.opponentAttRating,
  });

  const conservativeCoherence = evaluateTacticCoherence({
    formation: conservative.formation,
    playStyle: conservative.playStyle,
    marking: conservative.marking,
    offsideTrap: conservative.offsideTrap,
    sliders: conservative.sliders,
    aggression: conservative.aggression,
    lineInstructions: conservative.lineInstructions,
    refereeSeverity: input.refereeSeverity,
    squadStrength: input.squadStrength,
    ownDefRating: sectorContext?.ownDefRating,
    opponentAttRating: sectorContext?.opponentAttRating,
  });

  const offensiveCoherence = evaluateTacticCoherence({
    formation: offensive.formation,
    playStyle: offensive.playStyle,
    marking: offensive.marking,
    offsideTrap: offensive.offsideTrap,
    sliders: offensive.sliders,
    aggression: offensive.aggression,
    lineInstructions: offensive.lineInstructions,
    refereeSeverity: input.refereeSeverity,
    squadStrength: input.squadStrength,
    ownDefRating: sectorContext?.ownDefRating,
    opponentAttRating: sectorContext?.opponentAttRating,
  });

  const modifierChips = [
    { label: "Força", delta: appliedModifiers.squadStrength },
    { label: "Local", delta: appliedModifiers.venue },
    { label: "Estádio", delta: appliedModifiers.opponentStadium },
    { label: "Estilo Rival", delta: appliedModifiers.opponentStyle },
    { label: "Estágio", delta: appliedModifiers.trainingCamp },
  ].filter(
    (m) => m.delta.pressing !== 0 || m.delta.style !== 0 || m.delta.tempo !== 0
  );

  return (
    <div className="space-y-5" data-testid="tactic-results">
      {/* Contextual Alerts */}
      {alerts.length > 0 && (
        <div className="space-y-2">
          {alerts.map((alert) => (
            <div
              key={alert}
              className="flex items-start gap-2.5 rounded-xl border border-[#FFB020]/50 bg-[#FFB020]/15 px-3.5 py-2.5 text-xs leading-relaxed text-amber-100 backdrop-blur-sm"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FFB020]" />
              <span>{alert}</span>
            </div>
          ))}
        </div>
      )}

      {/* Primary Recommendation Card */}
      <section
        data-testid="tactic-primary"
        className="osm-card p-4 ring-1 ring-[#F5B82E]/55 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#3589B8]/35 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="osm-pill-amber inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 font-display text-xs font-extrabold tracking-wider uppercase">
              <Swords className="h-3.5 w-3.5" />
              Contra-Tática Principal
            </span>
            <span className="osm-card-inset rounded-md px-2.5 py-0.5 font-display text-xs font-bold tracking-wider text-sky-200 uppercase">
              {profileUsed === "favorable"
                ? "Controlo / Favorito"
                : "Contenção / Underdog"}
            </span>
            {hasActiveOverride && (
              <span
                data-testid="active-override-badge"
                className="rounded-md border border-[#20B0FA]/60 bg-[#20B0FA]/15 px-2 py-0.5 font-display text-[11px] font-extrabold tracking-wider text-[#7AD8FF] uppercase"
              >
                Meta Override Ativo
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CoherenceBadge
              coherence={primaryCoherence}
              testId="coherence-badge-primary"
            />
            <span
              data-testid="primary-aggression"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-display text-xs font-extrabold tracking-wider uppercase ${getAggressionBadgeClass(
                primary.aggression
              )}`}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Agressividade: {primary.aggression}
            </span>
          </div>
        </div>

        {/* Learning Loop Provenance, History Badge & Promotion Strip */}
        {(learningLoop || primaryHistory) && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {learningLoop && (
                <ProvenanceBadge
                  provenance={learningLoop.provenance.primary}
                  testId="provenance-badge-primary"
                />
              )}
              <HistoryBadgePill
                badge={primaryHistory}
                testId="history-badge-primary"
              />
            </div>
            {learningLoop?.promotedFrom && learningLoop.originalPrimaryLabel && (
              <span
                data-testid="promoted-original-note"
                className="font-mono-tabular text-[11px] text-amber-200/90"
              >
                Substituiu heurística {learningLoop.originalPrimaryLabel} (de:{" "}
                {learningLoop.promotedFrom === "conservative"
                  ? "Conservadora"
                  : "Ofensiva"}
                )
              </span>
            )}
          </div>
        )}

        {primaryReviewAlert && (
          <div
            data-testid="review-alert-primary"
            className="mt-3 flex items-start gap-2 rounded-xl border border-rose-400/60 bg-rose-950/50 px-3 py-2 text-xs text-rose-100"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <div>
              <span className="font-display font-extrabold tracking-wider uppercase">
                Regra sob revisão ({primaryReviewAlert.reason})
              </span>
              <p className="mt-0.5 text-[11px] opacity-90">
                {primaryReviewAlert.suggestion}
              </p>
            </div>
          </div>
        )}

        {primaryCoherence.issues.length > 0 && (
          <div className="mt-3 space-y-1.5">
            {primaryCoherence.issues.map((issue) => (
              <div
                key={issue.code}
                data-testid={`primary-coherence-issue-${issue.code}`}
                className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
                  issue.severity === "critical"
                    ? "border-rose-400/60 bg-rose-950/45 text-rose-100"
                    : "border-[#FFB020]/50 bg-[#FFB020]/12 text-amber-100"
                }`}
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <div>
                  <span className="font-display font-extrabold tracking-wider uppercase">
                    -{issue.penalty} pts · {issue.title}
                  </span>
                  <p className="mt-0.5 text-[11px] opacity-90">{issue.detail}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Main Grid */}
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[auto_1fr]">
          <div className="flex flex-row items-center gap-4 lg:flex-col lg:items-stretch">
            <PitchPreview formation={primary.formation} accent="emerald" />

            <div className="flex-1 space-y-2 lg:flex-none">
              <div className="osm-card-inset rounded-xl p-3">
                <span className="font-display text-[11px] font-bold tracking-wider text-[#F5B82E] uppercase">
                  Formação
                </span>
                <p
                  data-testid="primary-formation"
                  className="mt-0.5 font-display text-3xl font-extrabold text-white font-mono-tabular"
                >
                  {primary.formation}
                </p>
              </div>
              <div className="osm-card-inset rounded-xl p-3">
                <span className="font-display text-[11px] font-bold tracking-wider text-[#F5B82E] uppercase">
                  Estilo de Jogo
                </span>
                <p
                  data-testid="primary-style"
                  className="mt-0.5 font-display text-lg font-extrabold text-[#38C4FF] uppercase"
                >
                  {primary.playStyle}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {/* Line Instructions */}
            <div>
              <h3 className="osm-card-gold-title text-sm">
                Instruções por Linha
              </h3>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div className="osm-card-inset rounded-xl p-3">
                  <span className="font-display text-[11px] font-bold tracking-wider text-sky-300/80 uppercase">
                    Ataque
                  </span>
                  <p className="mt-1 text-xs font-bold text-white sm:text-sm">
                    {primary.lineInstructions.attack}
                  </p>
                </div>
                <div className="osm-card-inset rounded-xl p-3">
                  <span className="font-display text-[11px] font-bold tracking-wider text-sky-300/80 uppercase">
                    Meio-Campo
                  </span>
                  <p className="mt-1 text-xs font-bold text-white sm:text-sm">
                    {primary.lineInstructions.midfield}
                  </p>
                </div>
                <div className="osm-card-inset rounded-xl p-3">
                  <span className="font-display text-[11px] font-bold tracking-wider text-sky-300/80 uppercase">
                    Defesa
                  </span>
                  <p className="mt-1 text-xs font-bold text-white sm:text-sm">
                    {primary.lineInstructions.defense}
                  </p>
                </div>
              </div>
            </div>

            {/* Marking & Offside */}
            <div className="grid grid-cols-2 gap-2">
              <div className="osm-card-inset flex items-center justify-between rounded-xl px-3.5 py-2.5">
                <span className="font-display text-xs font-bold tracking-wider text-sky-200/80 uppercase">
                  Marcação
                </span>
                <span className="font-display text-sm font-extrabold text-white uppercase">
                  {primary.marking}
                </span>
              </div>
              <div className="osm-card-inset flex items-center justify-between rounded-xl px-3.5 py-2.5">
                <span className="font-display text-xs font-bold tracking-wider text-sky-200/80 uppercase">
                  Fora de Jogo
                </span>
                <span
                  className={`font-display text-sm font-extrabold uppercase ${
                    primary.offsideTrap ? "text-[#FFB020]" : "text-white"
                  }`}
                >
                  {primary.offsideTrap ? "Sim" : "Não"}
                </span>
              </div>
            </div>

            {/* Dynamic Sliders */}
            <div className="osm-card-inset rounded-xl p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="osm-card-gold-title inline-flex items-center gap-1.5 text-sm">
                  <Sliders className="h-3.5 w-3.5 text-[#F5B82E]" />
                  Sliders Táticos (0–100)
                </span>
              </div>

              <div className="space-y-3">
                <SliderBar
                  label="Pressão"
                  value={primary.sliders.pressing}
                  descriptor={getSliderDescriptor(
                    "pressing",
                    primary.sliders.pressing
                  )}
                  accent="amber"
                />
                <SliderBar
                  label="Estilo"
                  value={primary.sliders.style}
                  descriptor={getSliderDescriptor("style", primary.sliders.style)}
                  accent="cyan"
                />
                <SliderBar
                  label="Tempo"
                  value={primary.sliders.tempo}
                  descriptor={getSliderDescriptor("tempo", primary.sliders.tempo)}
                  accent="green"
                />
              </div>

              {modifierChips.length > 0 && (
                <div className="mt-3.5 flex flex-wrap gap-1.5 border-t border-[#3589B8]/30 pt-3">
                  {modifierChips.map((chip) => (
                    <span
                      key={chip.label}
                      className="rounded-md border border-[#3589B8]/35 bg-[#062338]/90 px-2 py-0.5 font-mono-tabular text-[10px] text-sky-200"
                    >
                      {chip.label}: P{formatDelta(chip.delta.pressing)} / E
                      {formatDelta(chip.delta.style)} / T
                      {formatDelta(chip.delta.tempo)}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Rationale */}
            <div className="rounded-xl border border-[#20B0FA]/35 bg-[#083350]/65 px-3.5 py-3 text-xs leading-relaxed text-sky-100">
              <strong className="font-display text-sm tracking-wider text-[#F5B82E] uppercase">
                Leitura Tática:{" "}
              </strong>
              {primary.rationale}
            </div>

            {/* Fine Sector Contextual Notes */}
            {primary.contextualNotes.length > 0 && (
              <div
                data-testid="contextual-notes-primary"
                className="space-y-1.5"
              >
                {primary.contextualNotes.map((note) => (
                  <div
                    key={note}
                    className="flex items-start gap-2 rounded-xl border border-[#20B0FA]/45 bg-[#051B2D]/90 px-3 py-2 text-xs leading-relaxed text-sky-100"
                  >
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#38C4FF]" />
                    <span>{note}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Real DEF > 20 Validation Badge from /plantel */}
            {primaryForwardsValidation &&
              primaryForwardsValidation.status !== "NO_DATA" && (
                <div
                  data-testid="real-def20-badge-primary"
                  className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs leading-relaxed ${
                    primaryForwardsValidation.status === "VALID"
                      ? "border-[#4CC827]/55 bg-[#4CC827]/12 text-[#B6FBA0]"
                      : "border-[#FFB020]/60 bg-[#FFB020]/15 text-amber-100"
                  }`}
                >
                  {primaryForwardsValidation.status === "VALID" ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4CC827]" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FFB020]" />
                  )}
                  <div>
                    <span className="font-display font-extrabold tracking-wider uppercase">
                      Validação Plantel (DEF &gt; 20):{" "}
                    </span>
                    <span>{primaryForwardsValidation.message}</span>
                  </div>
                </div>
              )}

            <div className="flex flex-col gap-2 sm:flex-row">
              {onLogMatch && (
                <button
                  type="button"
                  onClick={() => onLogMatch(primary, "principal")}
                  data-testid="log-match-primary"
                  className="osm-pill-amber flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 font-display text-sm font-extrabold tracking-wider uppercase transition"
                >
                  <CalendarPlus className="h-4 w-4" />
                  <span>Agendar / Registar Jogo com esta Tática</span>
                </button>
              )}
              <Link
                href={compareXiHref}
                data-testid="compare-xi-plantel-link"
                className="osm-pill-cyan inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-3 font-display text-xs font-extrabold tracking-wider uppercase transition"
              >
                <Users className="h-4 w-4" />
                <span>Comparar XI em /plantel</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Conservative & Offensive Alternatives */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <AlternativeCard
          setup={conservative}
          variant="conservative"
          coherence={conservativeCoherence}
          provenance={learningLoop?.provenance.conservative}
          historyBadge={conservativeHistory}
          reviewAlert={conservativeReviewAlert}
          onLogMatch={onLogMatch}
        />
        <AlternativeCard
          setup={offensive}
          variant="offensive"
          coherence={offensiveCoherence}
          provenance={learningLoop?.provenance.offensive}
          historyBadge={offensiveHistory}
          reviewAlert={offensiveReviewAlert}
          onLogMatch={onLogMatch}
        />
      </section>
    </div>
  );
}
