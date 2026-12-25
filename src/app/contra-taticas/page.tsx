"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Building2,
  Calculator,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Flame,
  FlaskConical,
  Home,
  Lightbulb,
  Package,
  Plane,
  RefreshCw,
  Shield,
  Sliders,
  Swords,
  TrendingDown,
  Trophy,
  Zap,
} from "lucide-react";
import { useSlots } from "@/context/slot-context";
import {
  analyzeSectorMatchup,
  applyMetaOverridesToMatrix,
  calculateCounterTactic,
  DEFAULT_TACTICS_MATRIX,
  estimateSquadStrength,
} from "@/lib/tactics-engine";
import {
  computeRealEffectivenessSummary,
  evaluateLearningLoop,
} from "@/lib/meta-analytics";
import { detectRulesUnderReview } from "@/lib/learning-loop";
import {
  findNextPendingMatchForSlot,
  mapPendingMatchToTacticsContext,
} from "@/lib/pending-match-context";
import type { TacticMetaOverrideDTO } from "@/lib/meta-pack-schema";
import {
  OPPONENT_FORMATIONS,
  PLAY_STYLES,
  REFEREE_OSM_LABELS,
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
import type { SquadPlayerDTO } from "@/lib/squad-validation";
import { TacticResultCard } from "@/components/tactics/tactic-result-card";
import { TacticCoherenceSandbox } from "@/components/tactics/tactic-coherence-sandbox";
import { MetaPackModal } from "@/components/tactics/meta-pack-modal";
import { MatrixInspectorButton } from "@/components/tactics/matrix-inspector";
import {
  LogMatchModal,
  type MatchDraft,
} from "@/components/tactics/log-match-modal";
import { MatchLogView } from "@/components/tactics/match-log-view";
import { MetaLabView } from "@/components/tactics/meta-lab-view";
import { ClubShield, RefereeSeverityIcon } from "@/components/ui/osm-icons";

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
    dot: "bg-[#4CC827]",
    activeBorder: "border-[#4CC827] bg-[#4CC827]/20 text-white",
  },
  Azul: {
    dot: "bg-[#20B0FA]",
    activeBorder: "border-[#20B0FA] bg-[#20B0FA]/20 text-white",
  },
  Amarelo: {
    dot: "bg-yellow-400",
    activeBorder: "border-yellow-400 bg-yellow-400/20 text-white",
  },
  Laranja: {
    dot: "bg-orange-500",
    activeBorder: "border-orange-500 bg-orange-500/20 text-white",
  },
  Vermelho: {
    dot: "bg-rose-500",
    activeBorder: "border-rose-500 bg-rose-500/20 text-white",
  },
};

export default function ContraTaticasPage() {
  const { slots, activeSlot } = useSlots();

  const [subView, setSubView] = useState<SubView>("calculator");
  const [learningScope, setLearningScope] = useState<"global" | "slot">(
    "global"
  );
  const [matches, setMatches] = useState<MatchLogDTO[]>([]);
  const [matchesLoading, setMatchesLoading] = useState(true);
  const [squadPlayers, setSquadPlayers] = useState<SquadPlayerDTO[]>([]);
  const [overrides, setOverrides] = useState<TacticMetaOverrideDTO[]>([]);
  const [metaPackModalOpen, setMetaPackModalOpen] = useState(false);
  const [openNogueiraDirectly, setOpenNogueiraDirectly] = useState(false);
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

  // Optional Auto-Strength Comparator (Own vs Opponent Rating / Squad Value)
  const [ownRatingInput, setOwnRatingInput] = useState<string>("");
  const [oppRatingInput, setOppRatingInput] = useState<string>("");
  const [ownValueInput, setOwnValueInput] = useState<string>("");
  const [oppValueInput, setOppValueInput] = useState<string>("");

  // Optional Sector-by-Sector Opponent Ratings (GR, DEF, MÉD, ATA)
  const [oppGkInput, setOppGkInput] = useState<string>("");
  const [oppDefInput, setOppDefInput] = useState<string>("");
  const [oppMidInput, setOppMidInput] = useState<string>("");
  const [oppAttInput, setOppAttInput] = useState<string>("");

  // Auto-loaded PENDING match context state
  const [activeInput, setActiveInput] = useState<TacticalInput>(INITIAL_INPUT);
  const [contextMode, setContextMode] = useState<"pending" | "free">("free");
  const [loadedMatchKey, setLoadedMatchKey] = useState<string | null>(null);

  const nextPendingMatch = useMemo(
    () => findNextPendingMatchForSlot(matches, activeSlot?.id ?? null),
    [matches, activeSlot]
  );

  const applyPendingMatchContext = useCallback(
    (match: MatchLogDTO, slot: typeof activeSlot) => {
      const ctx = mapPendingMatchToTacticsContext(match, slot);
      setOpponentFormation(ctx.input.opponentFormation);
      setOpponentStyle(ctx.input.opponentStyle);
      setVenue(ctx.input.venue);
      setOpponentStadiumLevel(ctx.input.opponentStadiumLevel);
      setSquadStrength(ctx.input.squadStrength);
      setRefereeSeverity(ctx.input.refereeSeverity);
      setOpponentTrainingCamp(ctx.input.opponentTrainingCamp);
      setOwnRatingInput(ctx.comparator.ownRating);
      setOppRatingInput(ctx.comparator.oppRating);
      setOwnValueInput(ctx.comparator.ownValue);
      setOppValueInput(ctx.comparator.oppValue);
      setOppGkInput(ctx.comparator.oppGk);
      setOppDefInput(ctx.comparator.oppDef);
      setOppMidInput(ctx.comparator.oppMid);
      setOppAttInput(ctx.comparator.oppAtt);
      setActiveInput(ctx.input);
      setContextMode("pending");
    },
    []
  );

  const switchToFreeSimulation = useCallback(() => {
    setContextMode("free");
    setOpponentFormation(INITIAL_INPUT.opponentFormation);
    setOpponentStyle(INITIAL_INPUT.opponentStyle);
    setVenue(INITIAL_INPUT.venue);
    setOpponentStadiumLevel(INITIAL_INPUT.opponentStadiumLevel);
    setSquadStrength(INITIAL_INPUT.squadStrength);
    setRefereeSeverity(INITIAL_INPUT.refereeSeverity);
    setOpponentTrainingCamp(INITIAL_INPUT.opponentTrainingCamp);
    setOwnRatingInput(
      activeSlot?.overallRating != null ? String(activeSlot.overallRating) : ""
    );
    setOppRatingInput("");
    setOwnValueInput(activeSlot ? String(activeSlot.squadValue) : "");
    setOppValueInput("");
    setOppGkInput("");
    setOppDefInput("");
    setOppMidInput("");
    setOppAttInput("");
    setActiveInput(INITIAL_INPUT);
  }, [activeSlot]);

  useEffect(() => {
    if (matchesLoading) return;
    if (!nextPendingMatch) {
      setContextMode("free");
      setLoadedMatchKey(null);
      if (activeSlot) {
        if (activeSlot.overallRating != null) {
          setOwnRatingInput(String(activeSlot.overallRating));
        }
        setOwnValueInput(String(activeSlot.squadValue));
      }
      return;
    }

    const nextKey = `${activeSlot?.id ?? "global"}:${nextPendingMatch.id}`;
    if (loadedMatchKey !== nextKey) {
      applyPendingMatchContext(nextPendingMatch, activeSlot);
      setLoadedMatchKey(nextKey);
    }
  }, [
    matchesLoading,
    nextPendingMatch,
    activeSlot,
    loadedMatchKey,
    applyPendingMatchContext,
  ]);

  const strengthEstimate = useMemo(() => {
    const parseNum = (v: string): number | null => {
      const t = v.trim().replace(",", ".");
      if (!t) return null;
      const n = Number(t);
      return Number.isFinite(n) && n > 0 ? n : null;
    };
    return estimateSquadStrength({
      ownRating: parseNum(ownRatingInput),
      opponentRating: parseNum(oppRatingInput),
      ownValue: parseNum(ownValueInput),
      opponentValue: parseNum(oppValueInput),
    });
  }, [ownRatingInput, oppRatingInput, ownValueInput, oppValueInput]);

  const sectorAnalysis = useMemo(() => {
    const parseIntOpt = (v: string): number | null => {
      const t = v.trim();
      if (!t) return null;
      const n = Number(t);
      return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
    };
    const fallbackOwn = parseIntOpt(ownRatingInput);
    return analyzeSectorMatchup(
      {
        gk: activeSlot?.gkRating ?? fallbackOwn,
        def: activeSlot?.defRating ?? fallbackOwn,
        mid: activeSlot?.midRating ?? fallbackOwn,
        att: activeSlot?.attRating ?? fallbackOwn,
      },
      {
        gk: parseIntOpt(oppGkInput),
        def: parseIntOpt(oppDefInput),
        mid: parseIntOpt(oppMidInput),
        att: parseIntOpt(oppAttInput),
      }
    );
  }, [
    activeSlot,
    ownRatingInput,
    oppGkInput,
    oppDefInput,
    oppMidInput,
    oppAttInput,
  ]);

  useEffect(() => {
    if (strengthEstimate) {
      setSquadStrength(strengthEstimate.strength);
    }
  }, [strengthEstimate]);

  const mergedMatrix = useMemo(
    () => applyMetaOverridesToMatrix(DEFAULT_TACTICS_MATRIX, overrides),
    [overrides]
  );

  const resolvedOwnDefRating = useMemo(() => {
    if (activeSlot?.defRating != null) return activeSlot.defRating;
    const parsed = Number(ownRatingInput.trim());
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null;
  }, [activeSlot, ownRatingInput]);

  const resolvedOppAttRating = useMemo(() => {
    const parsed = Number(oppAttInput.trim());
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null;
  }, [oppAttInput]);

  const effectiveCalcInput = useMemo<TacticalInput>(
    () => ({
      ...activeInput,
      ownDefRating: resolvedOwnDefRating,
      opponentAttRating: resolvedOppAttRating,
    }),
    [activeInput, resolvedOwnDefRating, resolvedOppAttRating]
  );

  const baseRecommendation = useMemo<TacticalRecommendation>(
    () => calculateCounterTactic(effectiveCalcInput, mergedMatrix),
    [effectiveCalcInput, mergedMatrix]
  );

  const scopedLearningMatches = useMemo(() => {
    if (learningScope === "slot" && activeSlot) {
      return matches.filter((m) => m.slotId === activeSlot.id);
    }
    return matches;
  }, [matches, learningScope, activeSlot]);

  const learningLoop = useMemo(
    () =>
      evaluateLearningLoop(
        scopedLearningMatches,
        {
          opponentFormation: activeInput.opponentFormation,
          squadStrength: activeInput.squadStrength,
          isHome: activeInput.venue === "Casa",
        },
        baseRecommendation
      ),
    [scopedLearningMatches, activeInput, baseRecommendation]
  );

  const recommendation = learningLoop.effectiveRecommendation;

  const hasActiveOverride = useMemo(
    () =>
      overrides.some(
        (ov) =>
          ov.rivalFormation === activeInput.opponentFormation &&
          (ov.strengthTier === "all" ||
            ov.strengthTier === baseRecommendation.profileUsed)
      ),
    [overrides, activeInput.opponentFormation, baseRecommendation.profileUsed]
  );

  const realEffectiveness = useMemo(
    () => computeRealEffectivenessSummary(scopedLearningMatches),
    [scopedLearningMatches]
  );

  const rulesUnderReview = useMemo(
    () => detectRulesUnderReview(scopedLearningMatches, overrides),
    [scopedLearningMatches, overrides]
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

  const refreshOverrides = useCallback(async () => {
    try {
      const res = await fetch("/api/tactics/overrides", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { overrides: TacticMetaOverrideDTO[] };
      setOverrides(data.overrides);
    } catch {
      // Non-blocking overrides load
    }
  }, []);

  useEffect(() => {
    void refreshMatches();
    void refreshOverrides();
  }, [refreshMatches, refreshOverrides]);

  useEffect(() => {
    if (!activeSlot) {
      setSquadPlayers([]);
      return;
    }
    let cancelled = false;
    fetch(`/api/slots/${activeSlot.id}/squad`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { players?: SquadPlayerDTO[] } | null) => {
        if (!cancelled && data?.players) {
          setSquadPlayers(data.players);
        }
      })
      .catch(() => {
        // Non-blocking squad load
      });
    return () => {
      cancelled = true;
    };
  }, [activeSlot]);

  const pendingCount = useMemo(
    () => matches.filter((m) => m.status === "PENDING").length,
    [matches]
  );
  const completedCount = useMemo(
    () => matches.filter((m) => m.status === "COMPLETED").length,
    [matches]
  );

  function computeNow(nextInput: TacticalInput) {
    setActiveInput(nextInput);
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
      {/* Broadcast Matchup Hero + Sub-Navigation */}
      <section className="osm-card space-y-4 p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          {/* Matchup Confrontation Strip */}
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <div className="flex items-center gap-2.5">
              <ClubShield
                clubName={activeSlot?.clubName ?? "OSM"}
                size="md"
              />
              <div>
                <p className="font-display text-lg leading-tight font-extrabold tracking-wide text-white uppercase">
                  {activeSlot?.clubName ?? "Meu Clube"}
                </p>
                <p className="font-mono-tabular text-[11px] font-semibold text-[#38C4FF]">
                  {recommendation.primary.formation} ·{" "}
                  {recommendation.primary.playStyle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-[#3589B8]/40 bg-[#051B2D]/85 px-3 py-1.5">
              <span className="font-display text-xl font-extrabold tracking-widest text-[#F5B82E]">
                VS
              </span>
              <RefereeSeverityIcon
                severity={refereeSeverity}
                className="h-8 w-5"
              />
            </div>

            <div className="flex items-center gap-2.5">
              <ClubShield
                clubName={
                  contextMode === "pending" && nextPendingMatch
                    ? nextPendingMatch.opponentName
                    : "ADV"
                }
                size="md"
                opponent
              />
              <div>
                <p className="font-display text-lg leading-tight font-extrabold tracking-wide text-sky-100 uppercase">
                  {contextMode === "pending" && nextPendingMatch
                    ? `${nextPendingMatch.opponentName} (${opponentFormation})`
                    : `Adversário (${opponentFormation})`}
                </p>
                <p className="text-[11px] text-sky-200/75">
                  {opponentStyle} · {venue}
                  {venue === "Fora" ? ` (Nv.${opponentStadiumLevel})` : ""}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="quick-nogueira-pack-button"
              onClick={() => {
                setOpenNogueiraDirectly(true);
                setMetaPackModalOpen(true);
              }}
              className="osm-pill-amber inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase"
            >
              <Trophy className="h-3.5 w-3.5" />
              <span>Pack Nogueira</span>
            </button>
            <button
              type="button"
              data-testid="open-meta-pack-button"
              onClick={() => {
                setOpenNogueiraDirectly(false);
                setMetaPackModalOpen(true);
              }}
              className="osm-pill-cyan inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase"
            >
              <Package className="h-3.5 w-3.5" />
              <span>
                Pacotes de Meta
                {overrides.length > 0 ? ` (${overrides.length})` : ""}
              </span>
            </button>
            <MatrixInspectorButton />
          </div>
        </div>

        {/* 3-Tab Glossy Sub-Navigation */}
        <div
          role="tablist"
          aria-label="Vistas de Contra-Táticas"
          className="osm-card-inset grid grid-cols-3 gap-1.5 rounded-xl p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subView === "calculator"}
            data-testid="subtab-calculator"
            onClick={() => setSubView("calculator")}
            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 font-display text-xs font-extrabold tracking-wider uppercase transition sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm ${
              subView === "calculator"
                ? "osm-pill-amber"
                : "text-sky-100/75 hover:bg-white/5 hover:text-white"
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
            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 font-display text-xs font-extrabold tracking-wider uppercase transition sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm ${
              subView === "match-log"
                ? "osm-pill-amber"
                : "text-sky-100/75 hover:bg-white/5 hover:text-white"
            }`}
          >
            <span className="flex items-center gap-1">
              <ClipboardList className="h-3.5 w-3.5 shrink-0" />
              {pendingCount > 0 && (
                <span className="rounded-full bg-[#051828]/80 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-[#F5B82E] sm:hidden">
                  {pendingCount}
                </span>
              )}
            </span>
            <span className="truncate">Match Log</span>
            {pendingCount > 0 && (
              <span className="hidden rounded-full bg-[#051828]/80 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-[#F5B82E] sm:inline-block">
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
            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 font-display text-xs font-extrabold tracking-wider uppercase transition sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm ${
              subView === "meta-lab"
                ? "osm-pill-amber"
                : "text-sky-100/75 hover:bg-white/5 hover:text-white"
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate sm:hidden">Lab. Meta</span>
            <span className="hidden truncate sm:inline">Laboratório Meta</span>
            {completedCount > 0 && (
              <span className="hidden rounded-full bg-[#051828]/80 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-[#38C4FF] sm:inline-block">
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
          className="osm-card flex flex-wrap items-center justify-between gap-2 border-[#4CC827]/60 px-4 py-3 text-xs text-white"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4CC827]" />
            <span>{savedNotice}</span>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSavedNotice(null);
                setSubView("match-log");
              }}
              className="osm-pill-green rounded-lg px-3 py-1 font-display text-xs font-extrabold tracking-wider uppercase"
            >
              Abrir Match Log
            </button>
            <button
              type="button"
              onClick={() => setSavedNotice(null)}
              className="text-sky-200/80 hover:text-white"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {/* VIEW 1: CALCULADORA */}
      {subView === "calculator" && (
        <div className="space-y-4">
          {/* Discrete Next Pending Match Context Banner */}
          {nextPendingMatch && (
            <div
              data-testid="pending-context-banner"
              className={`osm-card flex flex-col justify-between gap-2.5 px-4 py-3 text-xs sm:flex-row sm:items-center ${
                contextMode === "pending"
                  ? "border-[#20B0FA]/55 bg-[#083350]/85"
                  : "border-[#3589B8]/40 bg-[#051B2D]/80"
              }`}
            >
              <div className="flex items-center gap-2 text-sky-100">
                <CalendarClock
                  className={`h-4 w-4 shrink-0 ${
                    contextMode === "pending"
                      ? "text-[#38C4FF]"
                      : "text-sky-300/70"
                  }`}
                />
                {contextMode === "pending" ? (
                  <span>
                    Contexto carregado do próximo jogo:{" "}
                    <strong className="font-display text-sm tracking-wide text-white uppercase">
                      vs {nextPendingMatch.opponentName}
                    </strong>
                    {activeSlot?.simulationTime
                      ? ` (${activeSlot.simulationTime})`
                      : ""}
                  </span>
                ) : (
                  <span className="text-sky-200/85">
                    Modo <strong className="text-white">Simulação livre</strong>{" "}
                    ativo · Próximo jogo agendado: vs{" "}
                    <strong className="text-[#F5B82E]">
                      {nextPendingMatch.opponentName}
                    </strong>
                    {activeSlot?.simulationTime
                      ? ` (${activeSlot.simulationTime})`
                      : ""}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="reload-pending-context-button"
                  onClick={() =>
                    applyPendingMatchContext(nextPendingMatch, activeSlot)
                  }
                  className="osm-pill-cyan inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-display text-[11px] font-extrabold tracking-wider uppercase"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Recarregar próximo jogo</span>
                </button>
                {contextMode === "pending" && (
                  <button
                    type="button"
                    data-testid="free-simulation-button"
                    onClick={switchToFreeSimulation}
                    className="osm-card-inset inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-display text-[11px] font-bold tracking-wider text-sky-200 uppercase hover:border-[#FFB020] hover:text-white"
                  >
                    <Sliders className="h-3 w-3" />
                    <span>Simulação livre</span>
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[400px_1fr]">
          {/* Input Form Panel */}
          <form
            onSubmit={handleSubmit}
            className="osm-card h-fit space-y-5 p-4 sm:p-5"
          >
            <div className="flex items-center gap-2 border-b border-[#3589B8]/30 pb-3">
              <Swords className="h-4 w-4 text-[#F5B82E]" />
              <h3 className="osm-card-gold-title text-base">
                Raio-X do Adversário
              </h3>
            </div>

            {/* Opponent Formation */}
            <div>
              <label
                htmlFor="opponentFormation"
                className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase"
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
                className="osm-input mt-2 w-full rounded-xl px-3.5 py-2.5 font-display text-base font-extrabold tracking-wider font-mono-tabular"
              >
                {OPPONENT_FORMATIONS.map((f) => (
                  <option key={f} value={f} className="bg-[#062338]">
                    {f}
                  </option>
                ))}
              </select>
            </div>

            {/* Opponent Style */}
            <div>
              <span className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase">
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
                      className={`rounded-xl px-3 py-2 text-left text-xs font-bold transition ${
                        selected
                          ? "osm-pill-cyan"
                          : "osm-card-inset text-sky-100/80 hover:border-[#20B0FA]/60 hover:text-white"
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
                <span className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase">
                  Local do Jogo
                </span>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setVenue("Casa")}
                    className={`flex items-center justify-center gap-2 rounded-xl py-2.5 font-display text-sm font-extrabold tracking-wider uppercase transition ${
                      venue === "Casa"
                        ? "osm-pill-cyan"
                        : "osm-card-inset text-sky-100/80 hover:border-[#20B0FA]/60"
                    }`}
                  >
                    <Home className="h-3.5 w-3.5" />
                    Casa
                  </button>
                  <button
                    type="button"
                    onClick={() => setVenue("Fora")}
                    className={`flex items-center justify-center gap-2 rounded-xl py-2.5 font-display text-sm font-extrabold tracking-wider uppercase transition ${
                      venue === "Fora"
                        ? "osm-pill-cyan"
                        : "osm-card-inset text-sky-100/80 hover:border-[#20B0FA]/60"
                    }`}
                  >
                    <Plane className="h-3.5 w-3.5" />
                    Fora
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 font-display text-xs font-bold tracking-wider text-sky-200 uppercase">
                    <Building2 className="h-3.5 w-3.5 text-[#F5B82E]" />
                    Estádio Adversário
                  </span>
                  <span className="text-[11px] text-sky-200/65">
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
                        className={`rounded-xl py-2 font-display text-sm font-extrabold font-mono-tabular transition disabled:cursor-not-allowed disabled:opacity-40 ${
                          selected && venue === "Fora"
                            ? "osm-pill-amber"
                            : "osm-card-inset text-sky-100/80 hover:border-[#20B0FA]/60"
                        }`}
                      >
                        Nv.{lvl}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Optional Auto-Strength Comparator (Rating / Value) */}
            <div className="osm-card-inset space-y-2.5 rounded-xl p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-xs font-bold tracking-wider text-[#F5B82E] uppercase">
                  Auto-Força (Nota / Valor Rival)
                </span>
                {strengthEstimate && (
                  <span
                    data-testid="auto-strength-badge"
                    className="rounded bg-[#20B0FA]/20 px-2 py-0.5 font-display text-[10px] font-extrabold tracking-wider text-[#38C4FF] uppercase"
                  >
                    Auto: {strengthEstimate.strength}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="cmp-own-rating"
                    className="block text-[10px] font-semibold text-sky-200/75"
                  >
                    Minha Nota (OVR)
                  </label>
                  <input
                    id="cmp-own-rating"
                    type="number"
                    min="1"
                    max="150"
                    placeholder="79"
                    value={ownRatingInput}
                    onChange={(e) => setOwnRatingInput(e.target.value)}
                    className="osm-input mt-1 w-full rounded-lg px-2.5 py-1.5 font-mono-tabular text-xs"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cmp-opp-rating"
                    className="block text-[10px] font-semibold text-sky-200/75"
                  >
                    Nota Rival (OVR)
                  </label>
                  <input
                    id="cmp-opp-rating"
                    data-testid="opp-rating-input"
                    type="number"
                    min="1"
                    max="150"
                    placeholder="87"
                    value={oppRatingInput}
                    onChange={(e) => setOppRatingInput(e.target.value)}
                    className="osm-input mt-1 w-full rounded-lg px-2.5 py-1.5 font-mono-tabular text-xs"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cmp-own-value"
                    className="block text-[10px] font-semibold text-sky-200/75"
                  >
                    Meu Valor (M€)
                  </label>
                  <input
                    id="cmp-own-value"
                    type="number"
                    step="0.1"
                    min="0"
                    placeholder="124.0"
                    value={ownValueInput}
                    onChange={(e) => setOwnValueInput(e.target.value)}
                    className="osm-input mt-1 w-full rounded-lg px-2.5 py-1.5 font-mono-tabular text-xs"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cmp-opp-value"
                    className="block text-[10px] font-semibold text-sky-200/75"
                  >
                    Valor Rival (M€)
                  </label>
                  <input
                    id="cmp-opp-value"
                    data-testid="opp-value-input"
                    type="number"
                    step="0.1"
                    min="0"
                    placeholder="201.0"
                    value={oppValueInput}
                    onChange={(e) => setOppValueInput(e.target.value)}
                    className="osm-input mt-1 w-full rounded-lg px-2.5 py-1.5 font-mono-tabular text-xs"
                  />
                </div>
              </div>

              {strengthEstimate && (
                <p className="font-mono-tabular text-[11px] text-sky-200/80">
                  {strengthEstimate.basis}
                </p>
              )}

              {/* Optional Sector-by-Sector Opponent Ratings */}
              <div className="border-t border-[#3589B8]/30 pt-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-[11px] font-bold tracking-wider text-sky-200 uppercase">
                    Notas por Setor Rival (Opcional)
                  </span>
                  {activeSlot &&
                    (activeSlot.gkRating != null ||
                      activeSlot.defRating != null) && (
                      <span className="font-mono-tabular text-[10px] text-sky-200/70">
                        Teus: GR {activeSlot.gkRating ?? "—"} · DEF{" "}
                        {activeSlot.defRating ?? "—"} · MÉD{" "}
                        {activeSlot.midRating ?? "—"} · ATA{" "}
                        {activeSlot.attRating ?? "—"}
                      </span>
                    )}
                </div>

                <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                  {[
                    {
                      id: "opp-sector-gk",
                      label: "GR",
                      placeholder: "80",
                      value: oppGkInput,
                      setter: setOppGkInput,
                    },
                    {
                      id: "opp-sector-def",
                      label: "DEF",
                      placeholder: "90",
                      value: oppDefInput,
                      setter: setOppDefInput,
                    },
                    {
                      id: "opp-sector-mid",
                      label: "MÉD",
                      placeholder: "79",
                      value: oppMidInput,
                      setter: setOppMidInput,
                    },
                    {
                      id: "opp-sector-att",
                      label: "ATA",
                      placeholder: "93",
                      value: oppAttInput,
                      setter: setOppAttInput,
                    },
                  ].map((s) => (
                    <div key={s.id}>
                      <label
                        htmlFor={s.id}
                        className="block text-[10px] font-bold tracking-wider text-sky-200/75 uppercase"
                      >
                        {s.label}
                      </label>
                      <input
                        id={s.id}
                        data-testid={s.id}
                        type="number"
                        min="1"
                        max="150"
                        placeholder={s.placeholder}
                        value={s.value}
                        onChange={(e) => s.setter(e.target.value)}
                        className="osm-input mt-1 w-full rounded-lg px-2 py-1.5 font-mono-tabular text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Squad Strength Delta */}
            <div>
              <span className="flex items-center gap-1.5 font-display text-xs font-bold tracking-wider text-sky-200 uppercase">
                <Shield className="h-3.5 w-3.5 text-[#F5B82E]" />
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
                      className={`rounded-xl px-3 py-2 text-left text-xs font-bold transition ${
                        selected
                          ? "osm-pill-cyan"
                          : "osm-card-inset text-sky-100/80 hover:border-[#20B0FA]/60 hover:text-white"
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
              <span className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase">
                Severidade do Árbitro
              </span>
              <div
                data-testid="referee-severity-grid"
                className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-5"
              >
                {REFEREE_SEVERITIES.map((color) => {
                  const selected = refereeSeverity === color;
                  const styles = REFEREE_STYLE[color];
                  return (
                    <button
                      key={color}
                      type="button"
                      data-testid={`referee-btn-${color.toLowerCase()}`}
                      onClick={() => setRefereeSeverity(color)}
                      className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-[11px] font-bold transition last:col-span-2 sm:last:col-span-1 ${
                        selected
                          ? styles.activeBorder
                          : "osm-card-inset text-sky-100/75 hover:border-[#20B0FA]/60"
                      }`}
                    >
                      <span className={`h-3.5 w-3.5 shrink-0 rounded-full ${styles.dot} shadow`} />
                      <span className="leading-tight">{color}</span>
                      <span
                        data-testid={`referee-sublabel-${color.toLowerCase()}`}
                        className="text-center text-[10px] leading-tight font-medium whitespace-normal text-sky-200/80"
                      >
                        {REFEREE_OSM_LABELS[color]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Opponent Training Camp Toggle */}
            <div className="osm-card-inset flex items-center justify-between gap-3 rounded-xl px-3.5 py-3">
              <div className="flex items-center gap-2.5">
                <Flame
                  className={`h-4 w-4 ${
                    opponentTrainingCamp ? "text-[#FFB020]" : "text-sky-300/60"
                  }`}
                />
                <div>
                  <p className="text-xs font-bold text-white">
                    Estágio Adversário Ativo
                  </p>
                  <p className="text-[11px] text-sky-200/70">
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
                    ? "border-amber-300 bg-[#FFB020]"
                    : "border-[#3589B8]/50 bg-[#051828]"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                    opponentTrainingCamp ? "translate-x-5" : "translate-x-1"
                  }`}
                />
              </button>
            </div>

            <button
              type="submit"
              data-testid="calculate-tactics-button"
              className="osm-pill-amber flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 font-display text-base font-extrabold tracking-wider uppercase transition"
            >
              <Zap className="h-4 w-4" />
              <span>Calcular Contra-Tática</span>
            </button>
          </form>

          {/* Results Panel + Sector-by-Sector Matchup Card */}
          <div className="space-y-4">
            {sectorAnalysis && (
              <section
                data-testid="sector-matchup-card"
                className="osm-card space-y-3 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="osm-card-gold-title text-sm">
                    Comparador Setor-a-Setor
                  </span>
                  <span className="font-mono-tabular text-[11px] text-sky-200/80">
                    {activeSlot?.clubName ?? "Teu Clube"} vs Adversário
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {sectorAnalysis.sectors.map((item) => {
                    const badgeClass =
                      item.status === "advantage"
                        ? "border-[#4CC827]/55 bg-[#4CC827]/15 text-[#9CF881]"
                        : item.status === "critical"
                          ? "border-rose-400/65 bg-rose-950/55 text-rose-200"
                          : item.status === "danger"
                            ? "border-[#FFB020]/60 bg-[#FFB020]/15 text-amber-200"
                            : "border-[#20B0FA]/50 bg-[#20B0FA]/15 text-[#7AD8FF]";

                    return (
                      <div
                        key={item.sector}
                        className={`rounded-xl border px-3 py-2 ${badgeClass}`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-display text-xs font-extrabold tracking-wider uppercase">
                            {item.sector}
                          </span>
                          <span className="font-mono-tabular text-xs font-extrabold">
                            {item.delta > 0 ? `+${item.delta}` : item.delta}
                          </span>
                        </div>
                        <p className="mt-0.5 font-mono-tabular text-sm font-extrabold text-white">
                          {item.own}{" "}
                          <span className="text-xs font-normal text-sky-200/75">
                            vs
                          </span>{" "}
                          {item.opponent}
                        </p>
                        <p className="truncate text-[10px] opacity-90">
                          {item.label}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {sectorAnalysis.alerts.length > 0 && (
                  <div className="space-y-2">
                    {sectorAnalysis.alerts.map((alert, idx) => (
                      <div
                        key={`${alert.title}-${idx}`}
                        data-testid={`sector-alert-${alert.severity}`}
                        className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-xs ${
                          alert.severity === "critical"
                            ? "border-rose-400/60 bg-rose-950/45 text-rose-100"
                            : alert.severity === "warning"
                              ? "border-[#FFB020]/55 bg-[#FFB020]/12 text-amber-100"
                              : "border-[#20B0FA]/45 bg-[#20B0FA]/10 text-sky-100"
                        }`}
                      >
                        {alert.severity === "tip" ? (
                          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#38C4FF]" />
                        ) : (
                          <AlertTriangle
                            className={`mt-0.5 h-4 w-4 shrink-0 ${
                              alert.severity === "critical"
                                ? "text-rose-400"
                                : "text-[#FFB020]"
                            }`}
                          />
                        )}
                        <div className="min-w-0">
                          <p className="font-display text-xs font-extrabold tracking-wider uppercase">
                            {alert.title}
                          </p>
                          <p className="mt-0.5 text-[11px] leading-relaxed opacity-90">
                            {alert.detail}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            <TacticResultCard
              recommendation={recommendation}
              learningLoop={learningLoop}
              matches={scopedLearningMatches}
              rulesUnderReview={rulesUnderReview}
              squadPlayers={squadPlayers}
              hasActiveOverride={hasActiveOverride}
              sectorContext={{
                ownDefRating:
                  activeSlot?.defRating ??
                  (ownRatingInput.trim() ? Number(ownRatingInput) : null),
                opponentAttRating: oppAttInput.trim()
                  ? Number(oppAttInput)
                  : null,
              }}
              onLogMatch={handleOpenLogModal}
            />

            {/* Compact Real Effectiveness & Meta Evolution Panel */}
            <section
              data-testid="real-effectiveness-panel"
              className="osm-card space-y-3 p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-[#F5B82E]" />
                  <h3 className="osm-card-gold-title text-base">
                    Eficácia Real & Evolução do Meta
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="learning-scope-toggle"
                    onClick={() =>
                      setLearningScope((s) =>
                        s === "global" ? "slot" : "global"
                      )
                    }
                    className={`rounded-lg px-2.5 py-1 font-display text-[11px] font-extrabold tracking-wider uppercase transition ${
                      learningScope === "global"
                        ? "osm-pill-cyan"
                        : "osm-pill-amber"
                    }`}
                  >
                    {learningScope === "global" || !activeSlot
                      ? "Global (Todas as Épocas)"
                      : `Clube atual: ${activeSlot.clubName}`}
                  </button>
                  <span className="font-mono-tabular text-[11px] text-sky-200/75">
                    {realEffectiveness.totalCompleted} jogos concluídos no Log
                  </span>
                </div>
              </div>

              {realEffectiveness.totalCompleted === 0 ? (
                <p className="text-xs text-sky-200/75">
                  Regista resultados no Match Log para ativar o Learning Loop
                  (validação automática a partir de 3 jogos e auto-promoção por
                  PPG).
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="osm-card-inset rounded-xl p-3">
                    <span className="flex items-center gap-1.5 font-display text-xs font-extrabold tracking-wider text-[#9CF881] uppercase">
                      <Trophy className="h-3.5 w-3.5" />
                      Top Formações por PPG
                    </span>
                    <div className="mt-2 space-y-1.5">
                      {realEffectiveness.topFormations.map((f) => (
                        <div
                          key={`${f.usedFormation}|${f.usedStyle}`}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="truncate font-semibold text-white">
                            {f.usedFormation} · {f.usedStyle}
                          </span>
                          <span className="shrink-0 font-mono-tabular font-bold text-[#4CC827]">
                            {f.ppg.toFixed(2)} PPG ({f.wins}V-{f.draws}E-
                            {f.losses}D)
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="osm-card-inset rounded-xl p-3">
                    <span className="flex items-center gap-1.5 font-display text-xs font-extrabold tracking-wider text-rose-300 uppercase">
                      <TrendingDown className="h-3.5 w-3.5" />
                      Matchups Críticos (&lt; 1.2 PPG)
                    </span>
                    {realEffectiveness.criticalMatchups.length === 0 ? (
                      <p className="mt-2 text-[11px] text-sky-200/75">
                        Sem matchups críticos no teu histórico atual.
                      </p>
                    ) : (
                      <div className="mt-2 space-y-1.5">
                        {realEffectiveness.criticalMatchups.map((m) => (
                          <div
                            key={`${m.opponentFormation}|${m.usedFormation}|${m.usedStyle}`}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="truncate text-rose-100">
                              {m.usedFormation} vs {m.opponentFormation}
                            </span>
                            <span className="shrink-0 font-mono-tabular font-bold text-rose-400">
                              {m.ppg.toFixed(2)} PPG ({m.wins}V-{m.draws}E-
                              {m.losses}D)
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>

            {/* Quick Tactic Simulator & Coherence Validator */}
            <TacticCoherenceSandbox
              key={`${recommendation.primary.formation}-${recommendation.primary.playStyle}-${activeInput.opponentFormation}-${activeInput.refereeSeverity}`}
              baseSetup={recommendation.primary}
              contextInput={activeInput}
              ownDefRating={
                activeSlot?.defRating ??
                (ownRatingInput.trim() ? Number(ownRatingInput) : null)
              }
              opponentAttRating={
                oppAttInput.trim() ? Number(oppAttInput) : null
              }
              onLogManual={handleOpenLogModal}
              onOverrideSaved={refreshOverrides}
            />
          </div>
        </div>
        </div>
      )}

      {/* VIEW 2: MATCH LOG */}
      {subView === "match-log" && (
        <MatchLogView
          matches={matches}
          slots={slots}
          loading={matchesLoading}
          activeSlot={activeSlot}
          onRefresh={refreshMatches}
          onMatchUpdated={(updated) => {
            setMatches((prev) =>
              prev.map((m) => (m.id === updated.id ? updated : m))
            );
          }}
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
          overrides={overrides}
          onGoToCalculator={() => setSubView("calculator")}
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

      {/* Persistent Meta Packs (Import/Export JSON) Modal */}
      <MetaPackModal
        key={`meta-pack-${metaPackModalOpen}-${openNogueiraDirectly}`}
        open={metaPackModalOpen}
        initialShowNogueiraPreview={openNogueiraDirectly}
        overrides={overrides}
        currentRecommendation={recommendation}
        onClose={() => {
          setMetaPackModalOpen(false);
          setOpenNogueiraDirectly(false);
        }}
        onChanged={refreshOverrides}
      />
    </div>
  );
}
