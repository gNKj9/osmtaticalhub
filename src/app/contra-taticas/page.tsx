"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Building2,
  Calculator,
  CheckCircle2,
  ClipboardList,
  Flame,
  FlaskConical,
  Home,
  Plane,
  Shield,
  Swords,
  Zap,
} from "lucide-react";
import { useSlots } from "@/context/slot-context";
import { calculateCounterTactic } from "@/lib/tactics-engine";
import {
  OPPONENT_FORMATIONS,
  PLAY_STYLES,
  REFEREE_SEVERITIES,
  SQUAD_STRENGTHS,
  STADIUM_LEVELS,
  type Formation,
  type PlayStyle,
  type RefereeSeverity,
  type SquadStrength,
  type StadiumLevel,
  type TacticalInput,
  type TacticalRecommendation,
  type TacticSetup,
  type Venue,
} from "@/lib/tactics-types";
import type { MatchLogDTO, SourcePreset } from "@/lib/match-validation";
import { TacticResultCard } from "@/components/tactics/tactic-result-card";
import { MatrixInspectorButton } from "@/components/tactics/matrix-inspector";
import {
  LogMatchModal,
  type MatchDraft,
} from "@/components/tactics/log-match-modal";
import { MatchLogView } from "@/components/tactics/match-log-view";
import { MetaLabView } from "@/components/tactics/meta-lab-view";

type SubView = "calculator" | "match-log" | "meta-lab";

const INITIAL_INPUT: TacticalInput = {
  opponentFormation: "4-3-3A",
  opponentStyle: "Pelas Alas",
  venue: "Fora",
  opponentStadiumLevel: 2,
  squadStrength: "Equilibrado",
  refereeSeverity: "Amarelo",
  opponentTrainingCamp: false,
};

const REFEREE_STYLE: Record<
  RefereeSeverity,
  { dot: string; activeBorder: string }
> = {
  Verde: {
    dot: "bg-emerald-400",
    activeBorder: "border-emerald-500 bg-emerald-500/15 text-emerald-200",
  },
  Azul: {
    dot: "bg-sky-400",
    activeBorder: "border-sky-500 bg-sky-500/15 text-sky-200",
  },
  Amarelo: {
    dot: "bg-amber-300",
    activeBorder: "border-amber-400 bg-amber-400/15 text-amber-200",
  },
  Laranja: {
    dot: "bg-orange-500",
    activeBorder: "border-orange-500 bg-orange-500/15 text-orange-200",
  },
  Vermelho: {
    dot: "bg-rose-500",
    activeBorder: "border-rose-500 bg-rose-500/15 text-rose-200",
  },
};

export default function ContraTaticasPage() {
  const { slots, activeSlot } = useSlots();

  const [subView, setSubView] = useState<SubView>("calculator");
  const [matches, setMatches] = useState<MatchLogDTO[]>([]);
  const [matchesLoading, setMatchesLoading] = useState(true);
  const [matchDraft, setMatchDraft] = useState<MatchDraft | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [opponentFormation, setOpponentFormation] = useState<Formation>(
    INITIAL_INPUT.opponentFormation
  );
  const [opponentStyle, setOpponentStyle] = useState<PlayStyle>(
    INITIAL_INPUT.opponentStyle
  );
  const [venue, setVenue] = useState<Venue>(INITIAL_INPUT.venue);
  const [opponentStadiumLevel, setOpponentStadiumLevel] =
    useState<StadiumLevel>(INITIAL_INPUT.opponentStadiumLevel);
  const [squadStrength, setSquadStrength] = useState<SquadStrength>(
    INITIAL_INPUT.squadStrength
  );
  const [refereeSeverity, setRefereeSeverity] = useState<RefereeSeverity>(
    INITIAL_INPUT.refereeSeverity
  );
  const [opponentTrainingCamp, setOpponentTrainingCamp] = useState<boolean>(
    INITIAL_INPUT.opponentTrainingCamp
  );

  const [recommendation, setRecommendation] = useState<TacticalRecommendation>(
    () => calculateCounterTactic(INITIAL_INPUT)
  );

  const refreshMatches = useCallback(async () => {
    try {
      const res = await fetch("/api/matches", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { matches: MatchLogDTO[] };
      setMatches(data.matches);
    } finally {
      setMatchesLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshMatches();
  }, [refreshMatches]);

  const pendingCount = useMemo(
    () => matches.filter((m) => m.status === "PENDING").length,
    [matches]
  );
  const completedCount = useMemo(
    () => matches.filter((m) => m.status === "COMPLETED").length,
    [matches]
  );

  function computeNow(nextInput: TacticalInput) {
    setRecommendation(calculateCounterTactic(nextInput));
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    computeNow({
      opponentFormation,
      opponentStyle,
      venue,
      opponentStadiumLevel,
      squadStrength,
      refereeSeverity,
      opponentTrainingCamp,
    });
  }

  function handleOpenLogModal(setup: TacticSetup, sourcePreset: SourcePreset) {
    setMatchDraft({
      input: recommendation.input,
      setup,
      sourcePreset,
    });
  }

  function handleMatchSaved(saved: MatchLogDTO) {
    setMatches((prev) => [saved, ...prev]);
    setSavedNotice(
      saved.status === "PENDING"
        ? `Jogo contra ${saved.opponentName} agendado como Pendente no Match Log.`
        : `Resultado contra ${saved.opponentName} (${saved.goalsFor}–${saved.goalsAgainst}) registado.`
    );
    void refreshMatches();
  }

  async function handleDeleteMatch(id: string) {
    const res = await fetch(`/api/matches/${id}`, { method: "DELETE" });
    if (res.ok) {
      setMatches((prev) => prev.filter((m) => m.id !== id));
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Banner + Sub-navigation */}
      <section className="space-y-4 rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Swords className="h-4 w-4 text-emerald-400" />
              <span className="font-mono-tabular text-xs font-semibold tracking-wider text-emerald-400 uppercase">
                Motor Dinâmico & Laboratório Meta
              </span>
            </div>
            <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-100 sm:text-xl">
              Centro Tático
              {activeSlot ? (
                <span className="ml-2 text-sm font-medium text-slate-400">
                  — {activeSlot.clubName} ({activeSlot.squadValue.toFixed(1)}M€)
                </span>
              ) : null}
            </h2>
          </div>

          <MatrixInspectorButton />
        </div>

        {/* 3-Tab Sub-Navigation */}
        <div
          role="tablist"
          aria-label="Vistas de Contra-Táticas"
          className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-800 bg-[#090F17] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subView === "calculator"}
            data-testid="subtab-calculator"
            onClick={() => setSubView("calculator")}
            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-[11px] font-semibold transition sm:flex-row sm:gap-1.5 sm:px-2 sm:text-xs ${
              subView === "calculator"
                ? "bg-emerald-500 text-slate-950 shadow"
                : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
            }`}
          >
            <Calculator className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Calculadora</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subView === "match-log"}
            data-testid="subtab-match-log"
            onClick={() => setSubView("match-log")}
            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-[11px] font-semibold transition sm:flex-row sm:gap-1.5 sm:px-2 sm:text-xs ${
              subView === "match-log"
                ? "bg-emerald-500 text-slate-950 shadow"
                : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
            }`}
          >
            <span className="flex items-center gap-1">
              <ClipboardList className="h-3.5 w-3.5 shrink-0" />
              {pendingCount > 0 && (
                <span
                  className={`shrink-0 rounded-full px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold sm:hidden ${
                    subView === "match-log"
                      ? "bg-slate-950/20 text-slate-950"
                      : "bg-amber-500/20 text-amber-300"
                  }`}
                >
                  {pendingCount}
                </span>
              )}
            </span>
            <span className="truncate">Match Log</span>
            {pendingCount > 0 && (
              <span
                className={`hidden shrink-0 rounded-full px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold sm:inline-block ${
                  subView === "match-log"
                    ? "bg-slate-950/20 text-slate-950"
                    : "bg-amber-500/20 text-amber-300"
                }`}
              >
                {pendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subView === "meta-lab"}
            data-testid="subtab-meta-lab"
            onClick={() => setSubView("meta-lab")}
            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-[11px] font-semibold transition sm:flex-row sm:gap-1.5 sm:px-2 sm:text-xs ${
              subView === "meta-lab"
                ? "bg-emerald-500 text-slate-950 shadow"
                : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate sm:hidden">Lab. Meta</span>
            <span className="hidden truncate sm:inline">Laboratório Meta</span>
            {completedCount > 0 && (
              <span
                className={`hidden shrink-0 rounded-full px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold sm:inline-block ${
                  subView === "meta-lab"
                    ? "bg-slate-950/20 text-slate-950"
                    : "bg-emerald-500/20 text-emerald-300"
                }`}
              >
                {completedCount}
              </span>
            )}
          </button>
        </div>
      </section>

      {/* Saved Feedback Banner */}
      {savedNotice && subView === "calculator" && (
        <div
          data-testid="match-saved-notice"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{savedNotice}</span>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSavedNotice(null);
                setSubView("match-log");
              }}
              className="rounded-lg bg-emerald-500 px-3 py-1 font-bold text-slate-950 hover:bg-emerald-400"
            >
              Abrir Match Log
            </button>
            <button
              type="button"
              onClick={() => setSavedNotice(null)}
              className="text-slate-400 hover:text-slate-200"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {/* VIEW 1: CALCULADORA */}
      {subView === "calculator" && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[400px_1fr]">
          {/* Input Form Panel */}
          <form
            onSubmit={handleSubmit}
            className="h-fit space-y-5 rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4 sm:p-5"
          >
            {/* Opponent Formation */}
            <div>
              <label
                htmlFor="opponentFormation"
                className="block text-xs font-semibold tracking-wide text-slate-300 uppercase"
              >
                Formação Adversária
              </label>
              <select
                id="opponentFormation"
                name="opponentFormation"
                value={opponentFormation}
                onChange={(e) => {
                  const val = e.target.value as Formation;
                  setOpponentFormation(val);
                }}
                className="mt-2 w-full rounded-xl border border-slate-700 bg-[#090F17] px-3.5 py-2.5 font-mono-tabular text-sm font-semibold text-slate-100 focus:border-emerald-500 focus:outline-none"
              >
                {OPPONENT_FORMATIONS.map((f) => (
                  <option key={f} value={f} className="bg-[#0D141F]">
                    {f}
                  </option>
                ))}
              </select>
            </div>

            {/* Opponent Style */}
            <div>
              <span className="block text-xs font-semibold tracking-wide text-slate-300 uppercase">
                Estilo Adversário
              </span>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {PLAY_STYLES.map((style) => {
                  const selected = opponentStyle === style;
                  return (
                    <button
                      key={style}
                      type="button"
                      onClick={() => setOpponentStyle(style)}
                      className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                        selected
                          ? "border-emerald-500 bg-emerald-500/15 text-emerald-200"
                          : "border-slate-800 bg-[#090F17] text-slate-400 hover:border-slate-700 hover:text-slate-200"
                      }`}
                    >
                      {style}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Venue + Opponent Stadium Level */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-1">
              <div>
                <span className="block text-xs font-semibold tracking-wide text-slate-300 uppercase">
                  Local do Jogo
                </span>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setVenue("Casa")}
                    className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition ${
                      venue === "Casa"
                        ? "border-emerald-500 bg-emerald-500/15 text-emerald-200"
                        : "border-slate-800 bg-[#090F17] text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    <Home className="h-3.5 w-3.5" />
                    Casa
                  </button>
                  <button
                    type="button"
                    onClick={() => setVenue("Fora")}
                    className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition ${
                      venue === "Fora"
                        ? "border-emerald-500 bg-emerald-500/15 text-emerald-200"
                        : "border-slate-800 bg-[#090F17] text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    <Plane className="h-3.5 w-3.5" />
                    Fora
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold tracking-wide text-slate-300 uppercase">
                    <Building2 className="h-3.5 w-3.5 text-slate-500" />
                    Estádio Adversário
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {venue === "Fora" ? "Ativo fora" : "Sem efeito em casa"}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {STADIUM_LEVELS.map((lvl) => {
                    const selected = opponentStadiumLevel === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        disabled={venue === "Casa"}
                        onClick={() => setOpponentStadiumLevel(lvl)}
                        className={`rounded-xl border py-2 font-mono-tabular text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                          selected && venue === "Fora"
                            ? "border-emerald-500 bg-emerald-500/15 text-emerald-200"
                            : "border-slate-800 bg-[#090F17] text-slate-400 hover:border-slate-700"
                        }`}
                      >
                        Nv.{lvl}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Squad Strength Delta */}
            <div>
              <span className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-300 uppercase">
                <Shield className="h-3.5 w-3.5 text-slate-500" />
                Força do Meu Plantel vs Adversário
              </span>
              <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {SQUAD_STRENGTHS.map((strength) => {
                  const selected = squadStrength === strength;
                  return (
                    <button
                      key={strength}
                      type="button"
                      onClick={() => setSquadStrength(strength)}
                      className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                        selected
                          ? "border-emerald-500 bg-emerald-500/15 text-emerald-200"
                          : "border-slate-800 bg-[#090F17] text-slate-400 hover:border-slate-700 hover:text-slate-200"
                      }`}
                    >
                      {strength}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Referee Severity */}
            <div>
              <span className="block text-xs font-semibold tracking-wide text-slate-300 uppercase">
                Severidade do Árbitro
              </span>
              <div className="mt-2 grid grid-cols-5 gap-1.5">
                {REFEREE_SEVERITIES.map((color) => {
                  const selected = refereeSeverity === color;
                  const styles = REFEREE_STYLE[color];
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setRefereeSeverity(color)}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border px-1 py-2 text-[11px] font-semibold transition ${
                        selected
                          ? styles.activeBorder
                          : "border-slate-800 bg-[#090F17] text-slate-400 hover:border-slate-700"
                      }`}
                    >
                      <span className={`h-3 w-3 rounded-full ${styles.dot}`} />
                      <span className="truncate">{color}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Opponent Training Camp Toggle */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#090F17] px-3.5 py-3">
              <div className="flex items-center gap-2.5">
                <Flame
                  className={`h-4 w-4 ${
                    opponentTrainingCamp ? "text-amber-400" : "text-slate-500"
                  }`}
                />
                <div>
                  <p className="text-xs font-semibold text-slate-200">
                    Estágio Adversário Ativo
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Aplica ajuste defensivo (+25% rival)
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={opponentTrainingCamp}
                aria-label="Estágio adversário ativo"
                data-testid="training-camp-toggle"
                onClick={() => setOpponentTrainingCamp((v) => !v)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition ${
                  opponentTrainingCamp
                    ? "border-amber-400 bg-amber-500"
                    : "border-slate-700 bg-slate-800"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-slate-950 transition-transform ${
                    opponentTrainingCamp ? "translate-x-5" : "translate-x-1"
                  }`}
                />
              </button>
            </div>

            <button
              type="submit"
              data-testid="calculate-tactics-button"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/15 transition hover:bg-emerald-400"
            >
              <Zap className="h-4 w-4" />
              <span>Calcular Contra-Tática</span>
            </button>
          </form>

          {/* Results Panel */}
          <TacticResultCard
            recommendation={recommendation}
            onLogMatch={handleOpenLogModal}
          />
        </div>
      )}

      {/* VIEW 2: MATCH LOG */}
      {subView === "match-log" && (
        <MatchLogView
          matches={matches}
          loading={matchesLoading}
          activeSlot={activeSlot}
          onRefresh={refreshMatches}
          onDelete={handleDeleteMatch}
          onGoToCalculator={() => setSubView("calculator")}
        />
      )}

      {/* VIEW 3: LABORATÓRIO META */}
      {subView === "meta-lab" && (
        <MetaLabView
          matches={matches}
          loading={matchesLoading}
          activeSlot={activeSlot}
        />
      )}

      {/* Quick Schedule / Log Match Modal */}
      <LogMatchModal
        open={matchDraft !== null}
        draft={matchDraft}
        slots={slots}
        activeSlot={activeSlot}
        onClose={() => setMatchDraft(null)}
        onSaved={handleMatchSaved}
      />
    </div>
  );
}
