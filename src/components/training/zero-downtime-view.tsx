"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Timer,
  Zap,
} from "lucide-react";
import type { SlotDTO } from "@/lib/slot-validation";
import {
  evaluateSessionState,
  evaluateSimulationWindow,
  recommendRotationBySector,
  TRAINING_SECTORS,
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

interface ZeroDowntimeViewProps {
  slots: SlotDTO[];
  activeSlot: SlotDTO | null;
  showAllSlots: boolean;
  sessions: TrainingSessionDTO[];
  queue: TrainingQueuePlayerDTO[];
  durationMinutes: number;
  alertLeadMinutes: number;
  loading: boolean;
  onRefresh: () => Promise<void>;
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
  onRefresh,
}: ZeroDowntimeViewProps) {
  const [now, setNow] = useState<Date>(() => new Date());
  const [busySlotId, setBusySlotId] = useState<string | null>(null);
  const [busySessionId, setBusySessionId] = useState<string | null>(null);
  const [modalContext, setModalContext] = useState<SyncModalContext | null>(
    null
  );

  // 1-second live ticking clock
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

  // Index ACTIVE sessions by slotId -> sector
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

  // Top counters across visible slots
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
      <section className="rounded-2xl border border-dashed border-slate-800 bg-[#0B111A] p-8 text-center">
        <p className="text-sm font-bold text-slate-200">
          Nenhum clube configurado nos Slots
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Cria pelo menos um slot em{" "}
          <Link href="/slots" className="text-emerald-400 underline">
            Slots
          </Link>{" "}
          com a hora diária da simulação para ativar o gestor Zero Downtime.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-5" data-testid="zero-downtime-view">
      {/* Top 3 KPI Counters */}
      <section className="grid grid-cols-3 gap-3">
        <div
          data-testid="kpi-active-trainings"
          className="rounded-2xl border border-slate-800/90 bg-[#0D141F] p-3.5 sm:p-4"
        >
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
            <Timer className="h-3.5 w-3.5 text-emerald-400" />
            <span className="truncate">Treinos Ativos</span>
          </span>
          <p className="mt-1.5 font-mono-tabular text-2xl font-extrabold text-emerald-400">
            {counters.running}
          </p>
        </div>

        <div
          data-testid="kpi-ending-soon"
          className="rounded-2xl border border-slate-800/90 bg-[#0D141F] p-3.5 sm:p-4"
        >
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
            <Clock className="h-3.5 w-3.5 text-amber-400" />
            <span className="truncate">A Terminar</span>
          </span>
          <p className="mt-1.5 font-mono-tabular text-2xl font-extrabold text-amber-300">
            {counters.endingSoon}
          </p>
        </div>

        <div
          data-testid="kpi-idle-sectors"
          className="rounded-2xl border border-slate-800/90 bg-[#0D141F] p-3.5 sm:p-4"
        >
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
            <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
            <span className="truncate">Setores Parados</span>
          </span>
          <p
            className={`mt-1.5 font-mono-tabular text-2xl font-extrabold ${
              counters.idleOrExpired > 0 ? "text-rose-400" : "text-slate-100"
            }`}
          >
            {counters.idleOrExpired}
          </p>
        </div>
      </section>

      {/* Per-Slot Zero Downtime Cards */}
      {loading ? (
        <div className="h-64 animate-pulse rounded-2xl border border-slate-800 bg-[#0D141F]" />
      ) : (
        <div className="space-y-5">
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
                className="rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4 sm:p-5"
              >
                {/* Slot Header: Club + Simulation Countdown + Safe Window Badge + Start 4 Button */}
                <div className="flex flex-col justify-between gap-3 border-b border-slate-800/80 pb-4 lg:flex-row lg:items-center">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono-tabular text-xs font-bold text-emerald-400">
                        S{slot.slotNumber}
                      </span>
                      <h3 className="text-base font-bold text-slate-100">
                        {slot.clubName}
                      </h3>
                      <span className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-[#090F17] px-2 py-0.5 font-mono-tabular text-[11px] text-slate-300">
                        <Clock className="h-3 w-3 text-sky-400" />
                        Jogo em {simWindow.countdownFormatted} (
                        {slot.simulationTime})
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        data-testid="safe-window-badge"
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          simWindow.safeForStarters
                            ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-300"
                            : "border-amber-500/40 bg-amber-500/15 text-amber-300"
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

                  <button
                    type="button"
                    disabled={busySlotId === slot.id}
                    data-testid={`start-all-sectors-${slot.slotNumber}`}
                    onClick={() => void handleStartAll4(slot)}
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/10 transition hover:bg-emerald-400 disabled:opacity-50"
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
                          className="flex flex-col justify-between rounded-xl border border-dashed border-slate-800 bg-[#090F17]/80 p-3.5"
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="rounded bg-slate-800 px-2 py-0.5 font-mono-tabular text-xs font-bold text-slate-300">
                                {sector}
                              </span>
                              <span className="text-[10px] font-semibold tracking-wider text-rose-400 uppercase">
                                Parado
                              </span>
                            </div>

                            <p className="mt-3 text-xs font-semibold text-slate-300">
                              {rec?.candidate
                                ? `Sugestão: ${rec.candidate.playerName}`
                                : "Setor sem treino ativo"}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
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
                              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/12 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300 transition hover:bg-emerald-500/20"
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
                              className="rounded-lg border border-slate-700 bg-[#0D141F] px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:border-slate-500"
                            >
                              Sincronizar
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

                    const cardStyle = isExpired
                      ? "border-rose-500/50 bg-rose-500/5"
                      : isEnding
                        ? "border-amber-500/50 bg-amber-500/5"
                        : "border-slate-800 bg-[#090F17]";

                    const barColor = isExpired
                      ? "bg-rose-500"
                      : isEnding
                        ? "bg-amber-400"
                        : "bg-emerald-500";

                    return (
                      <article
                        key={sector}
                        data-testid={`sector-card-${slot.slotNumber}-${sector}`}
                        className={`flex flex-col justify-between rounded-xl border p-3.5 transition ${cardStyle}`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono-tabular text-xs font-bold text-emerald-300">
                              {sector}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                isExpired
                                  ? "bg-rose-500/20 text-rose-300"
                                  : isEnding
                                    ? "bg-amber-500/20 text-amber-300"
                                    : "bg-emerald-500/15 text-emerald-300"
                              }`}
                            >
                              {isExpired
                                ? "Terminado!"
                                : isEnding
                                  ? "A Terminar"
                                  : "A Decorrer"}
                            </span>
                          </div>

                          <p className="mt-2.5 truncate text-sm font-bold text-slate-100">
                            {session.playerName}
                          </p>
                          <p className="font-mono-tabular text-[11px] text-slate-400">
                            {session.playerAge}a · {session.overall} OVR ·{" "}
                            <span
                              className={
                                session.isStarter
                                  ? "text-amber-300"
                                  : "text-sky-300"
                              }
                            >
                              {session.isStarter ? "Titular" : "Suplente"}
                            </span>
                          </p>

                          {/* Live Timer */}
                          <p
                            data-testid={`sector-timer-${slot.slotNumber}-${sector}`}
                            className={`mt-3 font-mono-tabular text-xl font-extrabold tracking-tight ${
                              isExpired
                                ? "text-rose-400"
                                : isEnding
                                  ? "text-amber-300"
                                  : "text-slate-100"
                            }`}
                          >
                            {evalState.remainingFormatted}
                          </p>

                          {/* Progress bar */}
                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${barColor}`}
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
                                className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                              >
                                <RefreshCw className="h-3 w-3" />
                                Renovar Ciclo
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
                                className="rounded-lg border border-slate-700 bg-[#0D141F] px-2 py-1.5 text-[11px] text-slate-300 hover:border-slate-500"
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
                                className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-[#0D141F] px-2 py-1.5 text-[11px] font-semibold text-sky-300 hover:border-sky-500/50"
                              >
                                <Clock className="h-3 w-3" />
                                Sincronizar
                              </button>
                              <button
                                type="button"
                                disabled={busySessionId === session.id}
                                onClick={() => void handleComplete(session.id)}
                                title="Marcar concluído"
                                className="rounded-lg border border-slate-800 bg-[#0D141F] p-1.5 text-slate-400 hover:border-emerald-500/50 hover:text-emerald-300"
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
