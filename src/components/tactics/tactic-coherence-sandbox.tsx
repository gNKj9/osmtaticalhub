"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BookmarkPlus,
  CalendarPlus,
  CheckCircle2,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import {
  evaluateTacticCoherence,
  getSliderDescriptor,
} from "@/lib/tactics-engine";
import {
  OPPONENT_FORMATIONS,
  PLAY_STYLES,
  type AggressionLevel,
  type AttackInstruction,
  type DefenseInstruction,
  type Formation,
  type MarkingType,
  type MidfieldInstruction,
  type PlayStyle,
  type TacticalInput,
  type TacticSetup,
} from "@/lib/tactics-types";
import type { OverrideStrengthTier } from "@/lib/meta-pack-schema";
import type { SourcePreset } from "@/lib/match-validation";

interface TacticCoherenceSandboxProps {
  baseSetup: TacticSetup;
  contextInput: TacticalInput;
  ownDefRating?: number | null;
  opponentAttRating?: number | null;
  onLogManual: (setup: TacticSetup, sourcePreset: SourcePreset) => void;
  onOverrideSaved: () => Promise<void>;
}

const ATTACK_OPTIONS: AttackInstruction[] = [
  "Apenas Ataque",
  "Apoiar Meio-Campo",
  "Defender Profundo",
];
const MIDFIELD_OPTIONS: MidfieldInstruction[] = [
  "Avançar",
  "Manter Posição",
  "Proteger a Defesa",
];
const DEFENSE_OPTIONS: DefenseInstruction[] = [
  "Defender Profundo",
  "Apoiar Meio-Campo",
  "Laterais Ofensivos",
];
const AGGRESSION_OPTIONS: AggressionLevel[] = [
  "Cuidadoso",
  "Normal",
  "Agressivo",
  "Bruto",
];

export function TacticCoherenceSandbox({
  baseSetup,
  contextInput,
  ownDefRating,
  opponentAttRating,
  onLogManual,
  onOverrideSaved,
}: TacticCoherenceSandboxProps) {
  const [formation, setFormation] = useState<Formation>(baseSetup.formation);
  const [playStyle, setPlayStyle] = useState<PlayStyle>(baseSetup.playStyle);
  const [marking, setMarking] = useState<MarkingType>(baseSetup.marking);
  const [offsideTrap, setOffsideTrap] = useState<boolean>(
    baseSetup.offsideTrap
  );
  const [aggression, setAggression] = useState<AggressionLevel>(
    baseSetup.aggression
  );
  const [attackLine, setAttackLine] = useState<AttackInstruction>(
    baseSetup.lineInstructions.attack
  );
  const [midfieldLine, setMidfieldLine] = useState<MidfieldInstruction>(
    baseSetup.lineInstructions.midfield
  );
  const [defenseLine, setDefenseLine] = useState<DefenseInstruction>(
    baseSetup.lineInstructions.defense
  );
  const [pressing, setPressing] = useState<number>(baseSetup.sliders.pressing);
  const [style, setStyle] = useState<number>(baseSetup.sliders.style);
  const [tempo, setTempo] = useState<number>(baseSetup.sliders.tempo);

  const [overrideTier, setOverrideTier] = useState<OverrideStrengthTier>("all");
  const [overrideNotes, setOverrideNotes] = useState("");
  const [savingOverride, setSavingOverride] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const coherence = useMemo(
    () =>
      evaluateTacticCoherence({
        formation,
        playStyle,
        marking,
        offsideTrap,
        aggression,
        lineInstructions: {
          attack: attackLine,
          midfield: midfieldLine,
          defense: defenseLine,
        },
        sliders: { pressing, style, tempo },
        refereeSeverity: contextInput.refereeSeverity,
        squadStrength: contextInput.squadStrength,
        ownDefRating,
        opponentAttRating,
      }),
    [
      formation,
      playStyle,
      marking,
      offsideTrap,
      aggression,
      attackLine,
      midfieldLine,
      defenseLine,
      pressing,
      style,
      tempo,
      contextInput.refereeSeverity,
      contextInput.squadStrength,
      ownDefRating,
      opponentAttRating,
    ]
  );

  function syncFromRecommended() {
    setFormation(baseSetup.formation);
    setPlayStyle(baseSetup.playStyle);
    setMarking(baseSetup.marking);
    setOffsideTrap(baseSetup.offsideTrap);
    setAggression(baseSetup.aggression);
    setAttackLine(baseSetup.lineInstructions.attack);
    setMidfieldLine(baseSetup.lineInstructions.midfield);
    setDefenseLine(baseSetup.lineInstructions.defense);
    setPressing(baseSetup.sliders.pressing);
    setStyle(baseSetup.sliders.style);
    setTempo(baseSetup.sliders.tempo);
    setSaveMessage(null);
    setSaveError(null);
  }

  function handleLogCustom() {
    const customSetup: TacticSetup = {
      label: "Recomendada",
      formation,
      playStyle,
      marking,
      offsideTrap,
      aggression,
      lineInstructions: {
        attack: attackLine,
        midfield: midfieldLine,
        defense: defenseLine,
      },
      sliders: { pressing, style, tempo },
      rationale: `Tática personalizada no Simulador (Coerência ${coherence.score}/100 · ${coherence.grade}).`,
      contextualNotes: [],
    };
    onLogManual(customSetup, "manual");
  }

  async function handleSaveOverride() {
    setSaveMessage(null);
    setSaveError(null);
    try {
      setSavingOverride(true);
      const res = await fetch("/api/tactics/overrides", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rivalFormation: contextInput.opponentFormation,
          strengthTier: overrideTier,
          formation,
          playStyle,
          attackLine,
          midfieldLine,
          defenseLine,
          marking,
          offsideTrap,
          sliderPressing: pressing,
          sliderStyle: style,
          sliderTempo: tempo,
          notes: overrideNotes.trim() || null,
          metaVersion: "custom",
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(body.error ?? "Erro ao guardar override de meta.");
      }
      await onOverrideSaved();
      setSaveMessage(
        `Override guardado para vs ${contextInput.opponentFormation} (${overrideTier}).`
      );
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Erro ao guardar override."
      );
    } finally {
      setSavingOverride(false);
    }
  }

  const gradeBadgeCls =
    coherence.grade === "OTIMO"
      ? "border-[#4CC827]/65 bg-[#4CC827]/20 text-[#9CF881]"
      : coherence.grade === "ATENCAO"
        ? "border-[#FFB020]/65 bg-[#FFB020]/20 text-amber-200"
        : "border-rose-400/75 bg-rose-600/30 text-rose-100";

  const barCls =
    coherence.grade === "OTIMO"
      ? "osm-progress-bar-green"
      : coherence.grade === "ATENCAO"
        ? "osm-progress-bar-amber"
        : "bg-rose-500";

  return (
    <section
      data-testid="tactic-coherence-sandbox"
      className="osm-card space-y-4 p-4 sm:p-5"
    >
      {/* Header & Live Score */}
      <div className="flex flex-col justify-between gap-3 border-b border-[#3589B8]/35 pb-3.5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#F5B82E]" />
          <div>
            <h3 className="osm-card-gold-title text-base">
              Simulador & Validador de Coerência Tática
            </h3>
            <p className="text-[11px] text-sky-200/75">
              Testa ajustes manuais contra {contextInput.opponentFormation}{" "}
              (Árbitro {contextInput.refereeSeverity} ·{" "}
              {contextInput.squadStrength}) ou guarda como Override de Meta.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            data-testid="sandbox-coherence-score"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 font-display text-sm font-extrabold tracking-wider font-mono-tabular uppercase ${gradeBadgeCls}`}
          >
            <ShieldCheck className="h-4 w-4" />
            <span>
              {coherence.score}/100 ·{" "}
              {coherence.grade === "OTIMO"
                ? "ÓTIMO"
                : coherence.grade === "ATENCAO"
                  ? "ATENÇÃO"
                  : "CRÍTICO"}
            </span>
          </span>

          <button
            type="button"
            onClick={syncFromRecommended}
            className="osm-card-inset inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-display text-[11px] font-bold tracking-wider text-sky-200 uppercase hover:border-[#20B0FA] hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Carregar Principal</span>
          </button>
        </div>
      </div>

      {/* Score progress bar */}
      <div className="osm-progress-track h-2.5 w-full">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barCls}`}
          style={{ width: `${coherence.score}%` }}
        />
      </div>

      {/* Controls Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label
            htmlFor="sb-formation"
            className="block text-[10px] font-bold tracking-wider text-sky-200/80 uppercase"
          >
            Formação
          </label>
          <select
            id="sb-formation"
            data-testid="sandbox-formation"
            value={formation}
            onChange={(e) => setFormation(e.target.value as Formation)}
            className="osm-input mt-1 w-full rounded-lg px-2.5 py-2 font-mono-tabular text-xs font-bold"
          >
            {OPPONENT_FORMATIONS.map((f) => (
              <option key={f} value={f} className="bg-[#062338]">
                {f}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="sb-style"
            className="block text-[10px] font-bold tracking-wider text-sky-200/80 uppercase"
          >
            Estilo de Jogo
          </label>
          <select
            id="sb-style"
            data-testid="sandbox-playstyle"
            value={playStyle}
            onChange={(e) => setPlayStyle(e.target.value as PlayStyle)}
            className="osm-input mt-1 w-full rounded-lg px-2.5 py-2 text-xs font-bold"
          >
            {PLAY_STYLES.map((s) => (
              <option key={s} value={s} className="bg-[#062338]">
                {s}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="sb-marking"
            className="block text-[10px] font-bold tracking-wider text-sky-200/80 uppercase"
          >
            Marcação
          </label>
          <select
            id="sb-marking"
            data-testid="sandbox-marking"
            value={marking}
            onChange={(e) => setMarking(e.target.value as MarkingType)}
            className="osm-input mt-1 w-full rounded-lg px-2.5 py-2 text-xs font-bold"
          >
            <option value="Zona" className="bg-[#062338]">
              À Zona
            </option>
            <option value="Homem" className="bg-[#062338]">
              Homem-a-Homem
            </option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label
              htmlFor="sb-offside"
              className="block text-[10px] font-bold tracking-wider text-sky-200/80 uppercase"
            >
              Fora-de-Jogo
            </label>
            <button
              id="sb-offside"
              type="button"
              data-testid="sandbox-offside-toggle"
              onClick={() => setOffsideTrap((v) => !v)}
              className={`mt-1 w-full rounded-lg border py-2 font-display text-xs font-extrabold tracking-wider uppercase transition ${
                offsideTrap
                  ? "border-[#FFB020] bg-[#FFB020]/25 text-[#FFE17D]"
                  : "osm-card-inset text-sky-200"
              }`}
            >
              {offsideTrap ? "Sim" : "Não"}
            </button>
          </div>

          <div>
            <label
              htmlFor="sb-aggression"
              className="block text-[10px] font-bold tracking-wider text-sky-200/80 uppercase"
            >
              Desarme
            </label>
            <select
              id="sb-aggression"
              data-testid="sandbox-aggression"
              value={aggression}
              onChange={(e) => setAggression(e.target.value as AggressionLevel)}
              className="osm-input mt-1 w-full rounded-lg px-2 py-2 text-xs font-bold"
            >
              {AGGRESSION_OPTIONS.map((a) => (
                <option key={a} value={a} className="bg-[#062338]">
                  {a}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Line Instructions */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label
            htmlFor="sb-att"
            className="block text-[10px] font-bold tracking-wider text-sky-200/80 uppercase"
          >
            Linha: Ataque
          </label>
          <select
            id="sb-att"
            value={attackLine}
            onChange={(e) => setAttackLine(e.target.value as AttackInstruction)}
            className="osm-input mt-1 w-full rounded-lg px-2.5 py-1.5 text-xs font-semibold"
          >
            {ATTACK_OPTIONS.map((o) => (
              <option key={o} value={o} className="bg-[#062338]">
                {o}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="sb-mid"
            className="block text-[10px] font-bold tracking-wider text-sky-200/80 uppercase"
          >
            Linha: Meio-Campo
          </label>
          <select
            id="sb-mid"
            data-testid="sandbox-midfield"
            value={midfieldLine}
            onChange={(e) =>
              setMidfieldLine(e.target.value as MidfieldInstruction)
            }
            className="osm-input mt-1 w-full rounded-lg px-2.5 py-1.5 text-xs font-semibold"
          >
            {MIDFIELD_OPTIONS.map((o) => (
              <option key={o} value={o} className="bg-[#062338]">
                {o === "Avançar" ? "Avançar (Apoiar Avançados)" : o}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="sb-def"
            className="block text-[10px] font-bold tracking-wider text-sky-200/80 uppercase"
          >
            Linha: Defesa
          </label>
          <select
            id="sb-def"
            value={defenseLine}
            onChange={(e) =>
              setDefenseLine(e.target.value as DefenseInstruction)
            }
            className="osm-input mt-1 w-full rounded-lg px-2.5 py-1.5 text-xs font-semibold"
          >
            {DEFENSE_OPTIONS.map((o) => (
              <option key={o} value={o} className="bg-[#062338]">
                {o}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Sliders 0-100 */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          {
            id: "sb-pressing",
            label: "Pressão",
            value: pressing,
            set: setPressing,
            desc: getSliderDescriptor("pressing", pressing),
          },
          {
            id: "sb-style-slider",
            label: "Estilo",
            value: style,
            set: setStyle,
            desc: getSliderDescriptor("style", style),
          },
          {
            id: "sb-tempo",
            label: "Tempo",
            value: tempo,
            set: setTempo,
            desc: getSliderDescriptor("tempo", tempo),
          },
        ].map((sl) => (
          <div key={sl.id} className="osm-card-inset rounded-xl p-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <label
                htmlFor={sl.id}
                className="font-display font-bold tracking-wider text-sky-100 uppercase"
              >
                {sl.label}
              </label>
              <span className="font-mono-tabular font-extrabold text-[#F5B82E]">
                {sl.value} · <span className="font-normal text-sky-200/75">{sl.desc}</span>
              </span>
            </div>
            <input
              id={sl.id}
              data-testid={sl.id}
              type="range"
              min={0}
              max={100}
              value={sl.value}
              onChange={(e) => sl.set(Number(e.target.value))}
              className="mt-2 w-full accent-[#FFB020]"
            />
          </div>
        ))}
      </div>

      {/* Live Coherence Issues */}
      {coherence.issues.length === 0 ? (
        <div
          data-testid="sandbox-coherence-ok"
          className="flex items-center gap-2 rounded-xl border border-[#4CC827]/45 bg-[#4CC827]/12 px-3.5 py-2.5 text-xs text-[#B6FBA0]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4CC827]" />
          <span>
            Coerência máxima (100/100): sem contradições entre formação, estilo,
            sliders, marcação e contexto do árbitro.
          </span>
        </div>
      ) : (
        <div className="space-y-1.5" data-testid="sandbox-coherence-issues">
          {coherence.issues.map((issue) => (
            <div
              key={issue.code}
              className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
                issue.severity === "critical"
                  ? "border-rose-400/65 bg-rose-950/50 text-rose-100"
                  : "border-[#FFB020]/55 bg-[#FFB020]/12 text-amber-100"
              }`}
            >
              <AlertTriangle
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  issue.severity === "critical"
                    ? "text-rose-400"
                    : "text-[#FFB020]"
                }`}
              />
              <div>
                <p className="font-display font-extrabold tracking-wider uppercase">
                  -{issue.penalty} pts · {issue.title}
                </p>
                <p className="mt-0.5 text-[11px] opacity-90">{issue.detail}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Save Override + Manual Log Actions */}
      <div className="flex flex-col gap-2.5 border-t border-[#3589B8]/30 pt-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Perfil do Override"
            value={overrideTier}
            onChange={(e) =>
              setOverrideTier(e.target.value as OverrideStrengthTier)
            }
            className="osm-input rounded-lg px-2.5 py-1.5 text-xs font-semibold"
          >
            <option value="all" className="bg-[#062338]">
              vs {contextInput.opponentFormation} (Todos)
            </option>
            <option value="favorable" className="bg-[#062338]">
              vs {contextInput.opponentFormation} (Favorito)
            </option>
            <option value="underdog" className="bg-[#062338]">
              vs {contextInput.opponentFormation} (Underdog)
            </option>
          </select>

          <input
            type="text"
            placeholder="Nota opcional do override..."
            value={overrideNotes}
            onChange={(e) => setOverrideNotes(e.target.value)}
            className="osm-input w-44 rounded-lg px-2.5 py-1.5 text-xs placeholder:text-slate-500 sm:w-52"
          />

          <button
            type="button"
            disabled={savingOverride}
            data-testid="save-meta-override-button"
            onClick={() => void handleSaveOverride()}
            className="osm-pill-cyan inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase disabled:opacity-50"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            <span>{savingOverride ? "A guardar..." : "Guardar Override"}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleLogCustom}
          data-testid="sandbox-log-manual-button"
          className="osm-pill-amber inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 font-display text-xs font-extrabold tracking-wider uppercase"
        >
          <CalendarPlus className="h-3.5 w-3.5" />
          <span>Registar como Manual</span>
        </button>
      </div>

      {saveMessage && (
        <p className="text-xs font-semibold text-[#9CF881]">{saveMessage}</p>
      )}
      {saveError && (
        <p className="text-xs font-semibold text-rose-300">{saveError}</p>
      )}
    </section>
  );
}
