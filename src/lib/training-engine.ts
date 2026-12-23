export const TRAINING_SECTORS = ["ATA", "MED", "DEF", "GR"] as const;
export type TrainingSector = (typeof TRAINING_SECTORS)[number];

export const TRAINING_EVENT_MODES = [
  "NORMAL_8H",
  "EVENT_4H",
  "EVENT_2H",
] as const;
export type TrainingEventMode = (typeof TRAINING_EVENT_MODES)[number];

export type SessionRuntimeState = "RUNNING" | "ENDING_SOON" | "IDLE_EXPIRED";

export type ProgressionTier = "Máxima" | "Alta" | "Moderada" | "Baixa";

export interface ProgressionEfficiency {
  tier: ProgressionTier;
  score: number;
  note: string;
}

export interface SessionEvaluation {
  remainingMs: number;
  remainingFormatted: string;
  progressPercent: number;
  runtimeState: SessionRuntimeState;
}

export interface SimulationWindowResult {
  nextSimulationAt: Date;
  msUntilSimulation: number;
  countdownFormatted: string;
  safeForStarters: boolean;
  fullCyclesRemaining: number;
  lastSafeStartAt: Date;
  lastSafeStartFormatted: string;
}

export interface QueueCandidateInput {
  id: string;
  slotId: string;
  sector: TrainingSector;
  playerName: string;
  playerAge: number;
  overall: number;
  isStarter: boolean;
  priority: number;
}

export interface SectorRecommendation {
  sector: TrainingSector;
  candidate: QueueCandidateInput | null;
  efficiency: ProgressionEfficiency | null;
  filteredStartersCount: number;
  reason: string;
}

export const EVENT_MODE_DURATIONS: Record<TrainingEventMode, number> = {
  NORMAL_8H: 480,
  EVENT_4H: 240,
  EVENT_2H: 120,
};

export const EVENT_MODE_LABELS: Record<TrainingEventMode, string> = {
  NORMAL_8H: "Normal 8h",
  EVENT_4H: "Evento 4h",
  EVENT_2H: "Evento 2h",
};

export function getDurationMinutesForMode(mode: TrainingEventMode): number {
  return EVENT_MODE_DURATIONS[mode];
}

export function formatDurationHMS(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(
    2,
    "0"
  )}:${String(seconds).padStart(2, "0")}`;
}

export function formatTimeHHMM(date: Date): string {
  const h = String(date.getHours()).padStart(2, "0");
  const m = String(date.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

export function evaluateSessionState(
  session: {
    startedAt: string | Date;
    endsAt: string | Date;
    durationMinutes: number;
  },
  now: Date = new Date(),
  alertLeadMinutes = 5
): SessionEvaluation {
  const startMs =
    session.startedAt instanceof Date
      ? session.startedAt.getTime()
      : new Date(session.startedAt).getTime();
  const endMs =
    session.endsAt instanceof Date
      ? session.endsAt.getTime()
      : new Date(session.endsAt).getTime();
  const nowMs = now.getTime();

  const totalMs = Math.max(
    60_000,
    endMs > startMs ? endMs - startMs : session.durationMinutes * 60_000
  );
  const remainingMs = Math.max(0, endMs - nowMs);
  const leadMs = Math.max(0, alertLeadMinutes) * 60_000;

  let runtimeState: SessionRuntimeState = "RUNNING";
  if (nowMs >= endMs) {
    runtimeState = "IDLE_EXPIRED";
  } else if (remainingMs <= leadMs) {
    runtimeState = "ENDING_SOON";
  }

  const elapsedMs = Math.max(0, Math.min(totalMs, nowMs - startMs));
  const progressPercent =
    runtimeState === "IDLE_EXPIRED"
      ? 100
      : Math.min(99.9, Math.max(0, Math.round((elapsedMs / totalMs) * 1000) / 10));

  return {
    remainingMs,
    remainingFormatted: formatDurationHMS(remainingMs),
    progressPercent,
    runtimeState,
  };
}

export function evaluateSimulationWindow(
  simulationTime: string,
  durationMinutes: number,
  now: Date = new Date()
): SimulationWindowResult {
  const parts = simulationTime.split(":");
  const parsedHour = Number(parts[0]);
  const parsedMinute = Number(parts[1]);
  const hour =
    Number.isInteger(parsedHour) && parsedHour >= 0 && parsedHour <= 23
      ? parsedHour
      : 20;
  const minute =
    Number.isInteger(parsedMinute) && parsedMinute >= 0 && parsedMinute <= 59
      ? parsedMinute
      : 0;

  const nextSim = new Date(now.getTime());
  nextSim.setHours(hour, minute, 0, 0);

  if (nextSim.getTime() <= now.getTime()) {
    nextSim.setDate(nextSim.getDate() + 1);
  }

  const msUntilSimulation = Math.max(0, nextSim.getTime() - now.getTime());
  const cycleMs = Math.max(1, durationMinutes) * 60_000;
  const safeForStarters = now.getTime() + cycleMs <= nextSim.getTime();
  const fullCyclesRemaining = Math.floor(msUntilSimulation / cycleMs);
  const lastSafeStartAt = new Date(nextSim.getTime() - cycleMs);

  return {
    nextSimulationAt: nextSim,
    msUntilSimulation,
    countdownFormatted: formatDurationHMS(msUntilSimulation),
    safeForStarters,
    fullCyclesRemaining,
    lastSafeStartAt,
    lastSafeStartFormatted: formatTimeHHMM(lastSafeStartAt),
  };
}

export function getProgressionEfficiency(age: number): ProgressionEfficiency {
  if (age <= 21) {
    return {
      tier: "Máxima",
      score: 4,
      note: "Evolução explosiva por sessão (≤ 21 anos).",
    };
  }
  if (age <= 25) {
    return {
      tier: "Alta",
      score: 3,
      note: "Excelente ganho consistente (22–25 anos).",
    };
  }
  if (age <= 29) {
    return {
      tier: "Moderada",
      score: 2,
      note: "Progressão estável mas mais lenta (26–29 anos).",
    };
  }
  return {
    tier: "Baixa",
    score: 1,
    note: "Retorno reduzido no treino (30+ anos).",
  };
}

export function recommendRotationBySector(
  queuePlayers: readonly QueueCandidateInput[],
  safeForStarters: boolean
): Record<TrainingSector, SectorRecommendation> {
  const result = {} as Record<TrainingSector, SectorRecommendation>;

  for (const sector of TRAINING_SECTORS) {
    const inSector = queuePlayers.filter((p) => p.sector === sector);
    const startersCount = inSector.filter((p) => p.isStarter).length;
    const eligible = safeForStarters
      ? [...inSector]
      : inSector.filter((p) => !p.isStarter);
    const filteredStartersCount = safeForStarters ? 0 : startersCount;

    eligible.sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      const effDiff =
        getProgressionEfficiency(b.playerAge).score -
        getProgressionEfficiency(a.playerAge).score;
      if (effDiff !== 0) return effDiff;
      if (a.playerAge !== b.playerAge) return a.playerAge - b.playerAge;
      return a.overall - b.overall;
    });

    const chosen = eligible[0] ?? null;
    if (chosen) {
      const efficiency = getProgressionEfficiency(chosen.playerAge);
      result[sector] = {
        sector,
        candidate: chosen,
        efficiency,
        filteredStartersCount,
        reason: safeForStarters
          ? `Prioridade ${chosen.priority} · Progressão ${efficiency.tier} (${chosen.playerAge}a)`
          : `Suplente seguro para janela pré-jogo · Progressão ${efficiency.tier}`,
      };
    } else if (filteredStartersCount > 0) {
      result[sector] = {
        sector,
        candidate: null,
        efficiency: null,
        filteredStartersCount,
        reason:
          "Janela insegura: titulares filtrados. Adiciona um suplente/jovem neste setor.",
      };
    } else {
      result[sector] = {
        sector,
        candidate: null,
        efficiency: null,
        filteredStartersCount: 0,
        reason: "Sem jogadores na fila deste setor.",
      };
    }
  }

  return result;
}
