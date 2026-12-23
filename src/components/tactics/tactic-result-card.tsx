"use client";

import {
  AlertTriangle,
  CalendarPlus,
  Flame,
  Shield,
  ShieldAlert,
  Sliders,
  Swords,
} from "lucide-react";
import { getSliderDescriptor } from "@/lib/tactics-engine";
import type { SourcePreset } from "@/lib/match-validation";
import type {
  AggressionLevel,
  TacticalRecommendation,
  TacticSetup,
} from "@/lib/tactics-types";
import { PitchPreview } from "@/components/tactics/pitch-preview";

function getAggressionBadgeClass(aggression: AggressionLevel): string {
  switch (aggression) {
    case "Bruto":
      return "border-rose-500/50 bg-rose-500/15 text-rose-300";
    case "Agressivo":
      return "border-amber-500/50 bg-amber-500/15 text-amber-300";
    case "Normal":
      return "border-sky-500/50 bg-sky-500/15 text-sky-300";
    case "Cuidadoso":
      return "border-emerald-500/50 bg-emerald-500/15 text-emerald-300";
  }
}

function SliderBar({
  label,
  value,
  descriptor,
  accent = "emerald",
}: {
  label: string;
  value: number;
  descriptor: string;
  accent?: "emerald" | "sky" | "amber";
}) {
  const barColor =
    accent === "emerald"
      ? "bg-emerald-500"
      : accent === "sky"
        ? "bg-sky-400"
        : "bg-amber-400";

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-slate-300">{label}</span>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-400">{descriptor}</span>
          <span className="font-mono-tabular text-sm font-bold text-slate-100">
            {value}
          </span>
        </div>
      </div>
      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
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
  onLogMatch,
}: {
  setup: TacticSetup;
  variant: "conservative" | "offensive";
  onLogMatch?: (setup: TacticSetup, sourcePreset: SourcePreset) => void;
}) {
  const isConservative = variant === "conservative";
  const accent = isConservative ? "sky" : "amber";
  const sourcePreset: SourcePreset = isConservative
    ? "conservadora"
    : "ofensiva";
  const borderAccent = isConservative
    ? "border-sky-500/30 hover:border-sky-500/50"
    : "border-amber-500/30 hover:border-amber-500/50";
  const pillClass = isConservative
    ? "bg-sky-500/15 text-sky-300 border-sky-500/30"
    : "bg-amber-500/15 text-amber-300 border-amber-500/30";

  return (
    <article
      data-testid={`tactic-${variant}`}
      className={`flex flex-col justify-between rounded-2xl border bg-[#0D141F] p-4 transition sm:p-5 ${borderAccent}`}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${pillClass}`}
          >
            {isConservative ? (
              <Shield className="h-3 w-3" />
            ) : (
              <Flame className="h-3 w-3" />
            )}
            {setup.label}
          </span>

          <span
            className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getAggressionBadgeClass(
              setup.aggression
            )}`}
          >
            {setup.aggression}
          </span>
        </div>

        <div className="mt-3 flex items-baseline justify-between gap-2">
          <h4 className="font-mono-tabular text-2xl font-bold tracking-tight text-slate-100">
            {setup.formation}
          </h4>
          <span className="rounded-lg border border-slate-700 bg-[#090F17] px-2.5 py-1 text-xs font-semibold text-slate-200">
            {setup.playStyle}
          </span>
        </div>

        {/* Sliders compact */}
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

        {/* Line instructions & defensive flags */}
        <div className="mt-4 grid grid-cols-3 gap-1.5 text-[11px]">
          <div className="rounded-lg border border-slate-800 bg-[#090F17] p-2">
            <span className="block text-[10px] text-slate-500 uppercase">
              Ataque
            </span>
            <span className="mt-0.5 block font-medium text-slate-200">
              {setup.lineInstructions.attack}
            </span>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#090F17] p-2">
            <span className="block text-[10px] text-slate-500 uppercase">
              Meio
            </span>
            <span className="mt-0.5 block font-medium text-slate-200">
              {setup.lineInstructions.midfield}
            </span>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#090F17] p-2">
            <span className="block text-[10px] text-slate-500 uppercase">
              Defesa
            </span>
            <span className="mt-0.5 block font-medium text-slate-200">
              {setup.lineInstructions.defense}
            </span>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-2 text-[11px]">
          <span className="rounded-md border border-slate-800 bg-[#090F17] px-2 py-1 text-slate-300">
            Marcação: <strong className="text-slate-100">{setup.marking}</strong>
          </span>
          <span className="rounded-md border border-slate-800 bg-[#090F17] px-2 py-1 text-slate-300">
            Fora de Jogo:{" "}
            <strong className="text-slate-100">
              {setup.offsideTrap ? "Sim" : "Não"}
            </strong>
          </span>
        </div>
      </div>

      <div className="mt-4 space-y-3 border-t border-slate-800/80 pt-3">
        <p className="text-xs leading-relaxed text-slate-400">
          {setup.rationale}
        </p>

        {onLogMatch && (
          <button
            type="button"
            onClick={() => onLogMatch(setup, sourcePreset)}
            data-testid={`log-match-${variant}`}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-[#090F17] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/50 hover:text-emerald-300"
          >
            <CalendarPlus className="h-3.5 w-3.5 text-emerald-400" />
            <span>Agendar / Registar Jogo</span>
          </button>
        )}
      </div>
    </article>
  );
}

export function TacticResultCard({
  recommendation,
  onLogMatch,
}: {
  recommendation: TacticalRecommendation;
  onLogMatch?: (setup: TacticSetup, sourcePreset: SourcePreset) => void;
}) {
  const { primary, conservative, offensive, alerts, appliedModifiers, profileUsed } =
    recommendation;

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
              className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-amber-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>{alert}</span>
            </div>
          ))}
        </div>
      )}

      {/* Primary Recommendation Card */}
      <section
        data-testid="tactic-primary"
        className="rounded-2xl border border-emerald-500/45 bg-[#0E1722] p-4 shadow-[0_0_32px_rgba(16,185,129,0.08)] sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-4">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-2.5 py-0.5 text-[11px] font-bold text-slate-950">
              <Swords className="h-3 w-3" />
              Contra-Tática Principal
            </span>
            <span className="rounded-md border border-slate-700 bg-slate-900/90 px-2 py-0.5 font-mono-tabular text-[11px] text-slate-400">
              Perfil:{" "}
              {profileUsed === "favorable" ? "Controlo / Favorito" : "Contenção / Underdog"}
            </span>
          </div>

          <span
            data-testid="primary-aggression"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold ${getAggressionBadgeClass(
              primary.aggression
            )}`}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Agressividade: {primary.aggression}
          </span>
        </div>

        {/* Main Grid: Pitch + Core Details & Sliders */}
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[auto_1fr]">
          <div className="flex flex-row items-center gap-4 lg:flex-col lg:items-stretch">
            <PitchPreview formation={primary.formation} accent="emerald" />

            <div className="flex-1 space-y-2 lg:flex-none">
              <div className="rounded-xl border border-slate-800 bg-[#090F17] p-3">
                <span className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                  Formação
                </span>
                <p
                  data-testid="primary-formation"
                  className="mt-0.5 font-mono-tabular text-2xl font-extrabold text-emerald-400"
                >
                  {primary.formation}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#090F17] p-3">
                <span className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                  Estilo de Jogo
                </span>
                <p
                  data-testid="primary-style"
                  className="mt-0.5 text-sm font-bold text-slate-100"
                >
                  {primary.playStyle}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {/* Line Instructions */}
            <div>
              <h3 className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Instruções por Linha
              </h3>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-800 bg-[#090F17] p-3">
                  <span className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                    Ataque
                  </span>
                  <p className="mt-1 text-xs font-bold text-slate-100 sm:text-sm">
                    {primary.lineInstructions.attack}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#090F17] p-3">
                  <span className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                    Meio-Campo
                  </span>
                  <p className="mt-1 text-xs font-bold text-slate-100 sm:text-sm">
                    {primary.lineInstructions.midfield}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#090F17] p-3">
                  <span className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                    Defesa
                  </span>
                  <p className="mt-1 text-xs font-bold text-slate-100 sm:text-sm">
                    {primary.lineInstructions.defense}
                  </p>
                </div>
              </div>
            </div>

            {/* Marking & Offside */}
            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#090F17] px-3.5 py-2.5">
                <span className="text-xs text-slate-400">Marcação</span>
                <span className="font-mono-tabular text-xs font-bold text-slate-100">
                  {primary.marking}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#090F17] px-3.5 py-2.5">
                <span className="text-xs text-slate-400">Fora de Jogo</span>
                <span
                  className={`font-mono-tabular text-xs font-bold ${
                    primary.offsideTrap ? "text-amber-300" : "text-slate-100"
                  }`}
                >
                  {primary.offsideTrap ? "Sim" : "Não"}
                </span>
              </div>
            </div>

            {/* Dynamic Sliders */}
            <div className="rounded-xl border border-slate-800 bg-[#090F17] p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                  <Sliders className="h-3.5 w-3.5 text-emerald-400" />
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
                />
                <SliderBar
                  label="Estilo"
                  value={primary.sliders.style}
                  descriptor={getSliderDescriptor("style", primary.sliders.style)}
                />
                <SliderBar
                  label="Tempo"
                  value={primary.sliders.tempo}
                  descriptor={getSliderDescriptor("tempo", primary.sliders.tempo)}
                />
              </div>

              {modifierChips.length > 0 && (
                <div className="mt-3.5 flex flex-wrap gap-1.5 border-t border-slate-800/80 pt-3">
                  {modifierChips.map((chip) => (
                    <span
                      key={chip.label}
                      className="rounded-md border border-slate-800 bg-[#0E1622] px-2 py-0.5 font-mono-tabular text-[10px] text-slate-400"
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
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3.5 py-3 text-xs leading-relaxed text-slate-300">
              <strong className="text-emerald-300">Leitura Tática: </strong>
              {primary.rationale}
            </div>

            {onLogMatch && (
              <button
                type="button"
                onClick={() => onLogMatch(primary, "principal")}
                data-testid="log-match-primary"
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-500/12 px-4 py-2.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/20"
              >
                <CalendarPlus className="h-4 w-4" />
                <span>Agendar / Registar Jogo com esta Tática</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Conservative & Offensive Alternatives */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <AlternativeCard
          setup={conservative}
          variant="conservative"
          onLogMatch={onLogMatch}
        />
        <AlternativeCard
          setup={offensive}
          variant="offensive"
          onLogMatch={onLogMatch}
        />
      </section>
    </div>
  );
}
