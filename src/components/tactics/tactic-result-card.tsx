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
  onLogMatch,
}: {
  setup: TacticSetup;
  variant: "conservative" | "offensive";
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
          </div>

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

            {onLogMatch && (
              <button
                type="button"
                onClick={() => onLogMatch(primary, "principal")}
                data-testid="log-match-primary"
                className="osm-pill-amber flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 font-display text-sm font-extrabold tracking-wider uppercase transition"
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
