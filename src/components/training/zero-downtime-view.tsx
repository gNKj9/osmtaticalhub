"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Timer,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import type { SlotDTO } from "@/lib/slot-validation";
import {
  ALL_TRAINING_SECTORS,
  evaluateSessionState,
  evaluateSimulationWindow,
  getTrainingGroundBonusLabel,
  isNearLevelUp,
  recommendRotationBySector,
  recommendUniversalCandidate,
  TRAINING_SECTORS,
  UNIVERSAL_SECTOR,
  type TrainingSector,
} from "@/lib/training-engine";
import type {
  TrainingQueuePlayerDTO,
  TrainingSessionDTO,
} from "@/lib/training-validation";
import {
  SyncTrainingModal,
  type SyncModalContext,
} from "@/components/training/sync-training-modal";
import { ClubShield, TrainingConeIcon } from "@/components/ui/osm-icons";

interface ZeroDowntimeViewProps {
  slots: SlotDTO[];
  activeSlot: SlotDTO | null;
  showAllSlots: boolean;
  sessions: TrainingSessionDTO[];
  queue: TrainingQueuePlayerDTO[];
  durationMinutes: number;
  alertLeadMinutes: number;
  loading: boolean;
  error: string | null;
  onRefresh: () => Promise<void>;
  onGoToRotation: () => void;
}

const DEFAULT_QUICK_NAMES: Record<TrainingSector, string> = {
  ATA: "Avançado Jovem",
  MED: "Médio Jovem",
  DEF: "Defesa Jovem",
  GR: "Guarda-Redes Jovem",
};

export function ZeroDowntimeView({
  slots,
  activeSlot,
  showAllSlots,
  sessions,
  queue,
  durationMinutes,
  alertLeadMinutes,
  loading,
  error,
  onRefresh,
  onGoToRotation,
}: ZeroDowntimeViewProps) {
  const [now, setNow] = useState<Date>(() => new Date());
  const [busySlotId, setBusySlotId] = useState<string | null>(null);
  const [busySessionId, setBusySessionId] = useState<string | null>(null);
  const [modalContext, setModalContext] = useState<SyncModalContext | null>(
    null
  );

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const visibleSlots = useMemo(() => {
    if (showAllSlots || !activeSlot) return slots;
    return slots.filter((s) => s.id === activeSlot.id);
  }, [slots, activeSlot, showAllSlots]);

  const activeBySlotSector = useMemo(() => {
    const map = new Map<string, TrainingSessionDTO>();
    for (const s of sessions) {
      if (s.status !== "ACTIVE") continue;
      const key = `${s.slotId}:${s.sector}`;
      if (!map.has(key)) {
        map.set(key, s);
      }
    }
    return map;
  }, [sessions]);

  const counters = useMemo(() => {
    let running = 0;
    let endingSoon = 0;
    let idleOrExpired = 0;

    for (const slot of visibleSlots) {
      for (const sector of TRAINING_SECTORS) {
        const sess = activeBySlotSector.get(`${slot.id}:${sector}`);
        if (!sess) {
          idleOrExpired += 1;
          continue;
        }
        const evalState = evaluateSessionState(sess, now, alertLeadMinutes);
        if (evalState.runtimeState === "IDLE_EXPIRED") {
          idleOrExpired += 1;
        } else if (evalState.runtimeState === "ENDING_SOON") {
          endingSoon += 1;
          running += 1;
        } else {
          running += 1;
        }
      }
      // Optional 5th slot: UNIVERSAL only counts when active (or expired)
      const uniSess = activeBySlotSector.get(`${slot.id}:${UNIVERSAL_SECTOR}`);
      if (uniSess) {
        const evalState = evaluateSessionState(uniSess, now, alertLeadMinutes);
        if (evalState.runtimeState === "IDLE_EXPIRED") {
          idleOrExpired += 1;
        } else if (evalState.runtimeState === "ENDING_SOON") {
          endingSoon += 1;
          running += 1;
        } else {
          running += 1;
        }
      }
    }

    return { running, endingSoon, idleOrExpired };
  }, [visibleSlots, activeBySlotSector, now, alertLeadMinutes]);

  async function handleStartAll4(slot: SlotDTO) {
    try {
      setBusySlotId(slot.id);
      const simWindow = evaluateSimulationWindow(
        slot.simulationTime,
        durationMinutes,
        now
      );
      const slotQueue = queue.filter((q) => q.slotId === slot.id);
      const recommendations = recommendRotationBySector(
        slotQueue,
        simWindow.safeForStarters
      );

      const batch = TRAINING_SECTORS.map((sector) => {
        const rec = recommendations[sector]?.candidate;
        return {
          sector,
          playerName: rec?.playerName ?? DEFAULT_QUICK_NAMES[sector],
          playerAge: rec?.playerAge ?? 20,
          overall: rec?.overall ?? 79,
          isStarter: rec?.isStarter ?? false,
        };
      });

      const res = await fetch("/api/trainings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slotId: slot.id,
          durationMinutes,
          sessions: batch,
        }),
      });

      if (res.ok) {
        await onRefresh();
      }
    } finally {
      setBusySlotId(null);
    }
  }

  async function handleRenew(sessionId: string) {
    try {
      setBusySessionId(sessionId);
      const res = await fetch(`/api/trainings/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "renew", durationMinutes }),
      });
      if (res.ok) {
        await onRefresh();
      }
    } finally {
      setBusySessionId(null);
    }
  }

  async function handleComplete(sessionId: string) {
    try {
      setBusySessionId(sessionId);
      const res = await fetch(`/api/trainings/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "COMPLETED" }),
      });
      if (res.ok) {
        await onRefresh();
      }
    } finally {
      setBusySessionId(null);
    }
  }

  if (slots.length === 0) {
    return (
      <div className="space-y-4" data-testid="zero-downtime-view">
        {error && (
          <section
            data-testid="trainings-error-banner"
            className="osm-card flex flex-wrap items-center justify-between gap-3 border-rose-400/55 bg-rose-950/45 px-4 py-3.5 text-xs text-rose-100"
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </span>
            <button
              type="button"
              data-testid="retry-trainings-button"
              onClick={() => void onRefresh()}
              className="osm-pill-amber inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Tentar novamente</span>
            </button>
          </section>
        )}

        <section
          data-testid="trainings-empty-state"
          className="osm-card flex flex-col items-center justify-center gap-3 p-8 text-center"
        >
          <TrainingConeIcon className="h-11 w-11" />
          <p className="osm-card-gold-title text-lg">
            Nenhum clube configurado nos Slots
          </p>
          <p className="max-w-md text-xs text-sky-200/80">
            Cria pelo menos um slot em{" "}
            <Link href="/slots" className="font-bold text-[#38C4FF] underline">
              Slots
            </Link>{" "}
            com a hora diária da simulação para ativar o gestor Zero Downtime,
            ou prepara já a fila de rotação.
          </p>
          <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
            <Link
              href="/slots"
              className="osm-pill-amber rounded-xl px-4 py-2 font-display text-xs font-extrabold tracking-wider uppercase"
            >
              Ir para Slots
            </Link>
            <button
              type="button"
              onClick={onGoToRotation}
              className="osm-pill-cyan inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-display text-xs font-extrabold tracking-wider uppercase"
            >
              <Users className="h-3.5 w-3.5" />
              <span>Rotação & Fila</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid="zero-downtime-view">
      {/* Top 3 KPI Counters */}
      <section className="grid grid-cols-3 gap-3">
        <div data-testid="kpi-active-trainings" className="osm-card p-3.5 sm:p-4">
          <span className="flex items-center gap-1.5 font-display text-xs font-bold tracking-wider text-[#F5B82E] uppercase">
            <Timer className="h-3.5 w-3.5 text-[#4CC827]" />
            <span className="truncate">Treinos Ativos</span>
          </span>
          <p className="mt-1 font-display text-3xl font-extrabold text-[#4CC827] font-mono-tabular">
            {counters.running}
          </p>
        </div>

        <div data-testid="kpi-ending-soon" className="osm-card p-3.5 sm:p-4">
          <span className="flex items-center gap-1.5 font-display text-xs font-bold tracking-wider text-[#F5B82E] uppercase">
            <Clock className="h-3.5 w-3.5 text-[#FFB020]" />
            <span className="truncate">A Terminar</span>
          </span>
          <p className="mt-1 font-display text-3xl font-extrabold text-[#FFB020] font-mono-tabular">
            {counters.endingSoon}
          </p>
        </div>

        <div data-testid="kpi-idle-sectors" className="osm-card p-3.5 sm:p-4">
          <span className="flex items-center gap-1.5 font-display text-xs font-bold tracking-wider text-[#F5B82E] uppercase">
            <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
            <span className="truncate">Setores Parados</span>
          </span>
          <p
            className={`mt-1 font-display text-3xl font-extrabold font-mono-tabular ${
              counters.idleOrExpired > 0 ? "text-rose-400" : "text-white"
            }`}
          >
            {counters.idleOrExpired}
          </p>
        </div>
      </section>

      {/* Error Banner with Retry */}
      {error && (
        <section
          data-testid="trainings-error-banner"
          className="osm-card flex flex-wrap items-center justify-between gap-3 border-rose-400/55 bg-rose-950/45 px-4 py-3.5 text-xs text-rose-100"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </span>
          <button
            type="button"
            data-testid="retry-trainings-button"
            onClick={() => void onRefresh()}
            className="osm-pill-amber inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Tentar novamente</span>
          </button>
        </section>
      )}

      {/* Per-Slot Zero Downtime Cards */}
      {loading ? (
        <section
          data-testid="trainings-loading-card"
          className="osm-card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center"
        >
          <TrainingConeIcon className="h-11 w-11 animate-pulse" />
          <div className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4 animate-spin text-[#38C4FF]" />
            <p className="osm-card-gold-title text-base">
              A carregar sessões de treino...
            </p>
          </div>
          <p className="text-xs text-sky-200/75">
            A sincronizar os 4 setores e a fila de rotação com a base de dados.
          </p>
        </section>
      ) : (
        <div className="space-y-5">
          {/* Broadcast Empty State Banner when 0 active trainings */}
          {counters.running === 0 &&
            visibleSlots.every((slot) =>
              ALL_TRAINING_SECTORS.every(
                (sec) => !activeBySlotSector.has(`${slot.id}:${sec}`)
              )
            ) && (
              <section
                data-testid="trainings-empty-state"
                className="osm-card flex flex-col items-center justify-between gap-4 p-5 sm:flex-row sm:text-left"
              >
                <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#3589B8]/45 bg-[#051B2D]/85">
                    <TrainingConeIcon className="h-8 w-8" />
                  </div>
                  <div>
                    <h3 className="osm-card-gold-title text-base">
                      Sem treinos ativos neste momento
                    </h3>
                    <p className="mt-0.5 text-xs text-sky-200/80">
                      Sincroniza um treino já a decorrer no OSM ou configura os
                      teus jovens prioritários na fila de rotação.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  {visibleSlots[0] && (
                    <button
                      type="button"
                      data-testid="empty-sync-training-button"
                      onClick={() => {
                        const firstSlot = visibleSlots[0];
                        if (!firstSlot) return;
                        setModalContext({
                          mode: "start",
                          slotId: firstSlot.id,
                          clubName: firstSlot.clubName,
                          sector: "ATA",
                          durationMinutes,
                          queueCandidates: queue.filter(
                            (q) =>
                              q.slotId === firstSlot.id && q.sector === "ATA"
                          ),
                          defaultSyncTimer: true,
                        });
                      }}
                      className="osm-pill-amber inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-display text-xs font-extrabold tracking-wider uppercase"
                    >
                      <Clock className="h-3.5 w-3.5" />
                      <span>Sincronizar Treino</span>
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="empty-goto-rotation-button"
                    onClick={onGoToRotation}
                    className="osm-pill-cyan inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-display text-xs font-extrabold tracking-wider uppercase"
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>Rotação & Fila</span>
                  </button>
                </div>
              </section>
            )}

          {visibleSlots.map((slot) => {
            const simWindow = evaluateSimulationWindow(
              slot.simulationTime,
              durationMinutes,
              now
            );
            const slotQueue = queue.filter((q) => q.slotId === slot.id);
            const recommendations = recommendRotationBySector(
              slotQueue,
              simWindow.safeForStarters
            );

            return (
              <section
                key={slot.id}
                data-testid={`training-slot-card-${slot.slotNumber}`}
                className="osm-card p-4 sm:p-5"
              >
                {/* Slot Header */}
                <div className="flex flex-col justify-between gap-3 border-b border-[#3589B8]/35 pb-4 lg:flex-row lg:items-center">
                  <div className="flex items-start gap-3">
                    <ClubShield clubName={slot.clubName} size="md" />
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="osm-pill-amber rounded px-2 py-0.5 font-display text-xs font-extrabold uppercase">
                          S{slot.slotNumber}
                        </span>
                        <h3 className="font-display text-xl font-extrabold tracking-wide text-white uppercase">
                          {slot.clubName}
                        </h3>
                        <span className="osm-card-inset inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 font-mono-tabular text-xs font-bold text-[#38C4FF]">
                          <Clock className="h-3 w-3" />
                          Jogo em {simWindow.countdownFormatted} (
                          {slot.simulationTime})
                        </span>
                        <span
                          data-testid={`training-ground-badge-${slot.slotNumber}`}
                          className="osm-card-inset inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 font-mono-tabular text-xs font-bold text-[#F5B82E]"
                        >
                          <Building2 className="h-3 w-3" />
                          Centro {getTrainingGroundBonusLabel(slot.trainingGroundLevel)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          data-testid="safe-window-badge"
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 font-display text-xs font-bold tracking-wider uppercase ${
                            simWindow.safeForStarters
                              ? "border-[#4CC827]/55 bg-[#4CC827]/15 text-[#9CF881]"
                              : "border-[#FFB020]/60 bg-[#FFB020]/15 text-amber-200"
                          }`}
                        >
                          {simWindow.safeForStarters ? (
                            <>
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Janela Segura p/ Titulares ·{" "}
                              {simWindow.fullCyclesRemaining}{" "}
                              {simWindow.fullCyclesRemaining === 1
                                ? "ciclo"
                                : "ciclos"}{" "}
                              (últ. {simWindow.lastSafeStartFormatted})
                            </>
                          ) : (
                            <>
                              <ShieldAlert className="h-3.5 w-3.5" />
                              Usar Suplentes/Jovens · Ciclo cruza simulação
                            </>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busySlotId === slot.id}
                    data-testid={`start-all-sectors-${slot.slotNumber}`}
                    onClick={() => void handleStartAll4(slot)}
                    className="osm-pill-amber inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-display text-sm font-extrabold tracking-wider uppercase transition disabled:opacity-50"
                  >
                    <Zap className="h-4 w-4" />
                    <span>
                      {busySlotId === slot.id
                        ? "A iniciar..."
                        : "Iniciar 4 Setores"}
                    </span>
                  </button>
                </div>

                {/* 4 Sectors Grid */}
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {TRAINING_SECTORS.map((sector) => {
                    const session = activeBySlotSector.get(
                      `${slot.id}:${sector}`
                    );
                    const rec = recommendations[sector];
                    const sectorQueue = slotQueue.filter(
                      (q) => q.sector === sector
                    );

                    if (!session) {
                      return (
                        <article
                          key={sector}
                          data-testid={`sector-card-${slot.slotNumber}-${sector}`}
                          className="osm-card-inset relative flex flex-col justify-between rounded-xl border-dashed p-3.5"
                        >
                          <span
                            className="osm-badge-alert"
                            title="Setor disponível"
                          />
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="osm-pill-cyan rounded px-2 py-0.5 font-display text-xs font-extrabold uppercase">
                                {sector}
                              </span>
                              <span className="font-display text-xs font-bold tracking-wider text-rose-300 uppercase">
                                Parado
                              </span>
                            </div>

                            <p className="mt-3 font-display text-base font-bold text-white uppercase">
                              {rec?.candidate
                                ? rec.candidate.playerName
                                : "Setor sem treino ativo"}
                            </p>
                            <p className="mt-0.5 text-[11px] text-sky-200/75">
                              {rec?.candidate
                                ? `${rec.candidate.playerAge}a · ${rec.candidate.overall} OVR · ${rec.candidate.isStarter ? "Titular" : "Suplente"}`
                                : rec?.reason ?? "Clica para iniciar."}
                            </p>
                          </div>

                          <div className="mt-3.5 flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setModalContext({
                                  mode: "start",
                                  slotId: slot.id,
                                  clubName: slot.clubName,
                                  sector,
                                  durationMinutes,
                                  queueCandidates: sectorQueue,
                                  defaultSyncTimer: false,
                                })
                              }
                              className="osm-pill-green inline-flex flex-1 items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase"
                            >
                              <Play className="h-3 w-3" />
                              Iniciar
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setModalContext({
                                  mode: "start",
                                  slotId: slot.id,
                                  clubName: slot.clubName,
                                  sector,
                                  durationMinutes,
                                  queueCandidates: sectorQueue,
                                  defaultSyncTimer: true,
                                })
                              }
                              className="rounded-lg border border-[#3589B8]/45 bg-[#062338] px-2.5 py-1.5 font-display text-xs font-bold tracking-wider text-sky-200 uppercase hover:border-[#20B0FA]"
                            >
                              Sync
                            </button>
                          </div>
                        </article>
                      );
                    }

                    const evalState = evaluateSessionState(
                      session,
                      now,
                      alertLeadMinutes
                    );
                    const isExpired = evalState.runtimeState === "IDLE_EXPIRED";
                    const isEnding = evalState.runtimeState === "ENDING_SOON";

                    const barClass = isExpired
                      ? "bg-rose-500"
                      : isEnding
                        ? "osm-progress-bar-amber"
                        : "osm-progress-bar-green";

                    return (
                      <article
                        key={sector}
                        data-testid={`sector-card-${slot.slotNumber}-${sector}`}
                        className={`osm-card-inset relative flex flex-col justify-between rounded-xl p-3.5 transition ${
                          isExpired
                            ? "border-rose-400/70 bg-rose-950/35"
                            : isEnding
                              ? "border-[#FFB020]/70 bg-[#FFB020]/10"
                              : ""
                        }`}
                      >
                        {isExpired && (
                          <span
                            className="osm-badge-alert-danger animate-pulse"
                            title="Treino terminado"
                          />
                        )}

                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="osm-pill-cyan rounded px-2 py-0.5 font-display text-xs font-extrabold uppercase">
                              {sector}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 font-display text-[10px] font-extrabold tracking-wider uppercase ${
                                isExpired
                                  ? "bg-rose-500 text-white"
                                  : isEnding
                                    ? "osm-pill-amber"
                                    : "bg-[#4CC827]/20 text-[#9CF881] border border-[#4CC827]/45"
                              }`}
                            >
                              {isExpired
                                ? "Terminado!"
                                : isEnding
                                  ? "A Terminar"
                                  : "A Decorrer"}
                            </span>
                          </div>

                          <p className="mt-2.5 truncate font-display text-lg font-extrabold tracking-wide text-white uppercase">
                            {session.playerName}
                          </p>
                          <p className="font-mono-tabular text-[11px] text-sky-200/80">
                            {session.playerAge}a · {session.overall} OVR ·{" "}
                            <span
                              className={
                                session.isStarter
                                  ? "font-bold text-[#F5B82E]"
                                  : "font-bold text-[#38C4FF]"
                              }
                            >
                              {session.isStarter ? "Titular" : "Suplente"}
                            </span>
                          </p>

                          {session.progressPct != null && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              <span className="rounded bg-[#051828]/90 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-sky-200">
                                Prog. +1: {session.progressPct}%
                              </span>
                              {isNearLevelUp(session.progressPct) && (
                                <span
                                  data-testid={`near-levelup-${slot.slotNumber}-${sector}`}
                                  className="inline-flex items-center gap-0.5 rounded bg-[#FFB020]/25 border border-[#FFB020]/70 px-1.5 py-0.5 font-display text-[10px] font-extrabold tracking-wider text-[#F5B82E] uppercase"
                                >
                                  <TrendingUp className="h-2.5 w-2.5" />
                                  Perto de +1!
                                </span>
                              )}
                            </div>
                          )}

                          {/* Large Condensed Tabular Live Timer */}
                          <p
                            data-testid={`sector-timer-${slot.slotNumber}-${sector}`}
                            className={`mt-2.5 font-display text-3xl leading-none font-extrabold tracking-wider font-mono-tabular ${
                              isExpired
                                ? "text-rose-400"
                                : isEnding
                                  ? "text-[#FFB020]"
                                  : "text-white"
                            }`}
                          >
                            {evalState.remainingFormatted}
                          </p>

                          {/* Progress bar */}
                          <div className="osm-progress-track mt-2.5 h-2 w-full">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${barClass}`}
                              style={{ width: `${evalState.progressPercent}%` }}
                            />
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="mt-3.5 flex items-center gap-1.5">
                          {isExpired ? (
                            <>
                              <button
                                type="button"
                                disabled={busySessionId === session.id}
                                data-testid={`renew-sector-${slot.slotNumber}-${sector}`}
                                onClick={() => void handleRenew(session.id)}
                                className="osm-pill-amber inline-flex flex-1 items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase disabled:opacity-50"
                              >
                                <RefreshCw className="h-3 w-3" />
                                Renovar
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setModalContext({
                                    mode: "start",
                                    slotId: slot.id,
                                    clubName: slot.clubName,
                                    sector,
                                    durationMinutes,
                                    queueCandidates: sectorQueue,
                                  })
                                }
                                className="rounded-lg border border-[#3589B8]/45 bg-[#062338] px-2 py-1.5 font-display text-xs font-bold text-sky-200 uppercase hover:border-[#20B0FA]"
                              >
                                Trocar
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                data-testid={`sync-sector-${slot.slotNumber}-${sector}`}
                                onClick={() =>
                                  setModalContext({
                                    mode: "sync-existing",
                                    slotId: slot.id,
                                    clubName: slot.clubName,
                                    sector,
                                    durationMinutes: session.durationMinutes,
                                    existingSession: session,
                                  })
                                }
                                className="osm-pill-cyan inline-flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase"
                              >
                                <Clock className="h-3 w-3" />
                                Sincronizar
                              </button>
                              <button
                                type="button"
                                disabled={busySessionId === session.id}
                                onClick={() => void handleComplete(session.id)}
                                title="Marcar concluído"
                                className="rounded-lg border border-[#3589B8]/45 bg-[#062338] p-1.5 text-sky-200 hover:border-[#4CC827] hover:text-[#4CC827]"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* 5th Optional Slot: Treinador Universal */}
                {(() => {
                  const uniSession = activeBySlotSector.get(
                    `${slot.id}:${UNIVERSAL_SECTOR}`
                  );
                  const activeCoreNames = new Set(
                    TRAINING_SECTORS.map(
                      (sec) =>
                        activeBySlotSector.get(`${slot.id}:${sec}`)?.playerName ??
                        ""
                    ).filter(Boolean)
                  );
                  const uniRec = recommendUniversalCandidate(
                    slotQueue,
                    simWindow.safeForStarters,
                    activeCoreNames
                  );

                  if (!uniSession) {
                    return (
                      <div
                        data-testid={`universal-slot-idle-${slot.slotNumber}`}
                        className="mt-3 flex flex-col justify-between gap-2.5 rounded-xl border border-dashed border-[#F5B82E]/40 bg-[#051B2D]/65 px-4 py-3 sm:flex-row sm:items-center"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#F5B82E]/45 bg-[#F5B82E]/15 text-[#F5B82E]">
                            <Sparkles className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="font-display text-xs font-extrabold tracking-wider text-[#F5B82E] uppercase">
                              5º Slot Opcional · Treinador Universal
                            </p>
                            <p className="truncate text-[11px] text-sky-200/75">
                              {uniRec.candidate
                                ? `Sugestão livre: ${uniRec.candidate.playerName} (${uniRec.candidate.sector}, ${uniRec.candidate.playerAge}a · ${uniRec.candidate.overall} OVR)`
                                : "Ativa quando tiveres o Treinador Universal disponível no OSM."}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          data-testid={`activate-universal-${slot.slotNumber}`}
                          onClick={() =>
                            setModalContext({
                              mode: "start",
                              slotId: slot.id,
                              clubName: slot.clubName,
                              sector: UNIVERSAL_SECTOR,
                              durationMinutes,
                              queueCandidates: slotQueue,
                              defaultSyncTimer: false,
                            })
                          }
                          className="osm-pill-amber inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-3.5 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>Ativar Universal</span>
                        </button>
                      </div>
                    );
                  }

                  const uniEval = evaluateSessionState(
                    uniSession,
                    now,
                    alertLeadMinutes
                  );
                  const uniExpired = uniEval.runtimeState === "IDLE_EXPIRED";
                  const uniEnding = uniEval.runtimeState === "ENDING_SOON";
                  const uniBarClass = uniExpired
                    ? "bg-rose-500"
                    : uniEnding
                      ? "osm-progress-bar-amber"
                      : "osm-progress-bar-amber";

                  return (
                    <article
                      data-testid={`sector-card-${slot.slotNumber}-UNIVERSAL`}
                      className={`mt-3 rounded-xl border p-3.5 transition ${
                        uniExpired
                          ? "border-rose-400/75 bg-rose-950/35"
                          : "border-[#F5B82E]/60 bg-gradient-to-r from-[#F5B82E]/12 via-[#092F4A]/85 to-[#062338]/90"
                      }`}
                    >
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="osm-pill-amber inline-flex items-center gap-1 rounded px-2 py-0.5 font-display text-xs font-extrabold uppercase">
                              <Sparkles className="h-3 w-3" />
                              5º · UNIVERSAL
                            </span>
                            <span className="truncate font-display text-lg font-extrabold tracking-wide text-white uppercase">
                              {uniSession.playerName}
                            </span>
                            <span className="font-mono-tabular text-xs text-sky-200/80">
                              {uniSession.playerAge}a · {uniSession.overall} OVR
                            </span>
                            {uniSession.progressPct != null && (
                              <span className="rounded bg-[#051828]/90 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-sky-200">
                                Prog. +1: {uniSession.progressPct}%
                              </span>
                            )}
                            {isNearLevelUp(uniSession.progressPct) && (
                              <span className="inline-flex items-center gap-0.5 rounded border border-[#FFB020]/70 bg-[#FFB020]/25 px-1.5 py-0.5 font-display text-[10px] font-extrabold tracking-wider text-[#F5B82E] uppercase">
                                <TrendingUp className="h-2.5 w-2.5" />
                                Perto de +1!
                              </span>
                            )}
                          </div>

                          <div className="osm-progress-track mt-2 h-2 w-full">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${uniBarClass}`}
                              style={{ width: `${uniEval.progressPercent}%` }}
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <p
                            data-testid={`sector-timer-${slot.slotNumber}-UNIVERSAL`}
                            className={`font-display text-2xl leading-none font-extrabold tracking-wider font-mono-tabular ${
                              uniExpired
                                ? "text-rose-400"
                                : uniEnding
                                  ? "text-[#FFB020]"
                                  : "text-white"
                            }`}
                          >
                            {uniEval.remainingFormatted}
                          </p>

                          <div className="flex items-center gap-1.5">
                            {uniExpired ? (
                              <button
                                type="button"
                                disabled={busySessionId === uniSession.id}
                                onClick={() => void handleRenew(uniSession.id)}
                                className="osm-pill-amber inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase"
                              >
                                <RefreshCw className="h-3 w-3" />
                                Renovar
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setModalContext({
                                    mode: "sync-existing",
                                    slotId: slot.id,
                                    clubName: slot.clubName,
                                    sector: UNIVERSAL_SECTOR,
                                    durationMinutes: uniSession.durationMinutes,
                                    existingSession: uniSession,
                                  })
                                }
                                className="osm-pill-cyan inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase"
                              >
                                <Clock className="h-3 w-3" />
                                Sincronizar
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busySessionId === uniSession.id}
                              onClick={() => void handleComplete(uniSession.id)}
                              title="Concluir treino universal"
                              className="rounded-lg border border-[#3589B8]/45 bg-[#062338] p-1.5 text-sky-200 hover:border-[#4CC827] hover:text-[#4CC827]"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })()}
              </section>
            );
          })}
        </div>
      )}

      <SyncTrainingModal
        context={modalContext}
        onClose={() => setModalContext(null)}
        onSaved={onRefresh}
      />
    </div>
  );
}
