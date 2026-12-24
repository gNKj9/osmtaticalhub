import {
  ALL_TRAINING_SECTORS,
  TRAINING_EVENT_MODES,
  TRAINING_SECTORS,
  type TrainingEventMode,
  type TrainingSector,
  type TrainingSessionSector,
} from "@/lib/training-engine";

export const TRAINING_SESSION_STATUSES = [
  "ACTIVE",
  "COMPLETED",
  "CANCELLED",
] as const;
export type TrainingSessionStatus = (typeof TRAINING_SESSION_STATUSES)[number];

export interface TrainingSlotSummary {
  id: string;
  slotNumber: number;
  clubName: string;
  league: string;
  simulationTime: string;
  trainingGroundLevel?: number;
}

export interface TrainingSessionDTO {
  id: string;
  slotId: string;
  slot?: TrainingSlotSummary;
  createdAt: string;
  updatedAt: string;
  sector: TrainingSessionSector;
  playerName: string;
  playerAge: number;
  overall: number;
  isStarter: boolean;
  progressPct?: number | null;
  durationMinutes: number;
  startedAt: string;
  endsAt: string;
  status: TrainingSessionStatus;
  notifiedLead: boolean;
  notifiedDone: boolean;
}

export interface TrainingQueuePlayerDTO {
  id: string;
  slotId: string;
  sector: TrainingSector;
  playerName: string;
  playerAge: number;
  overall: number;
  isStarter: boolean;
  priority: number;
  createdAt: string;
}

export interface TrainingConfigDTO {
  id: number;
  eventMode: TrainingEventMode;
  alertLeadMinutes: number;
  browserAlertsEnabled: boolean;
  telegramAlertsEnabled: boolean;
  telegramChatId: string | null;
  updatedAt: string;
}

export interface ValidatedSessionInput {
  sector: TrainingSessionSector;
  playerName: string;
  playerAge: number;
  overall: number;
  isStarter: boolean;
  progressPct?: number | null;
  remainingMinutes?: number;
}

function isIncluded<T extends string>(
  list: readonly T[],
  value: unknown
): value is T {
  return typeof value === "string" && (list as readonly string[]).includes(value);
}

function parseIntRange(
  value: unknown,
  min: number,
  max: number,
  label: string
): { ok: true; value: number } | { ok: false; error: string } {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    return {
      ok: false,
      error: `${label} deve ser um inteiro entre ${min} e ${max}.`,
    };
  }
  return { ok: true, value: n };
}

export function validateSingleSessionInput(
  raw: Record<string, unknown>,
  maxDurationMinutes: number
): { ok: true; data: ValidatedSessionInput } | { ok: false; error: string } {
  if (!isIncluded(ALL_TRAINING_SECTORS, raw.sector)) {
    return {
      ok: false,
      error: "Setor inválido (ATA, MED, DEF, GR ou UNIVERSAL).",
    };
  }

  if (
    typeof raw.playerName !== "string" ||
    raw.playerName.trim().length < 2
  ) {
    return {
      ok: false,
      error: "O nome do jogador deve ter pelo menos 2 caracteres.",
    };
  }

  const ageCheck = parseIntRange(raw.playerAge, 15, 45, "Idade");
  if (!ageCheck.ok) return ageCheck;

  const ovrCheck = parseIntRange(raw.overall, 40, 140, "Overall");
  if (!ovrCheck.ok) return ovrCheck;

  const isStarter = typeof raw.isStarter === "boolean" ? raw.isStarter : false;

  let progressPct: number | null | undefined;
  if (raw.progressPct !== undefined) {
    if (raw.progressPct === null || raw.progressPct === "") {
      progressPct = null;
    } else {
      const pctCheck = parseIntRange(
        raw.progressPct,
        0,
        99,
        "Progressão (%)"
      );
      if (!pctCheck.ok) return pctCheck;
      progressPct = pctCheck.value;
    }
  }

  let remainingMinutes: number | undefined;
  if (
    raw.remainingMinutes !== undefined &&
    raw.remainingMinutes !== null &&
    raw.remainingMinutes !== ""
  ) {
    const remCheck = parseIntRange(
      raw.remainingMinutes,
      1,
      maxDurationMinutes,
      "Minutos restantes"
    );
    if (!remCheck.ok) return remCheck;
    remainingMinutes = remCheck.value;
  }

  return {
    ok: true,
    data: {
      sector: raw.sector,
      playerName: raw.playerName.trim().slice(0, 60),
      playerAge: ageCheck.value,
      overall: ovrCheck.value,
      isStarter,
      ...(progressPct !== undefined ? { progressPct } : {}),
      ...(remainingMinutes !== undefined ? { remainingMinutes } : {}),
    },
  };
}

export function validateQueuePlayerInput(
  raw: Record<string, unknown>,
  requireSlotId = true
):
  | {
      ok: true;
      data: {
        slotId?: string;
        sector: TrainingSector;
        playerName: string;
        playerAge: number;
        overall: number;
        isStarter: boolean;
        priority: number;
      };
    }
  | { ok: false; error: string } {
  let slotId: string | undefined;
  if (requireSlotId) {
    if (typeof raw.slotId !== "string" || raw.slotId.trim().length === 0) {
      return { ok: false, error: "Seleciona um slot válido." };
    }
    slotId = raw.slotId.trim();
  }

  if (!isIncluded(TRAINING_SECTORS, raw.sector)) {
    return { ok: false, error: "Setor inválido (ATA, MED, DEF ou GR)." };
  }

  if (
    typeof raw.playerName !== "string" ||
    raw.playerName.trim().length < 2
  ) {
    return {
      ok: false,
      error: "O nome do jogador deve ter pelo menos 2 caracteres.",
    };
  }

  const ageCheck = parseIntRange(raw.playerAge, 15, 45, "Idade");
  if (!ageCheck.ok) return ageCheck;

  const ovrCheck = parseIntRange(raw.overall, 40, 140, "Overall");
  if (!ovrCheck.ok) return ovrCheck;

  const priorityCheck = parseIntRange(
    raw.priority ?? 1,
    1,
    5,
    "Prioridade"
  );
  if (!priorityCheck.ok) return priorityCheck;

  const isStarter = typeof raw.isStarter === "boolean" ? raw.isStarter : false;

  return {
    ok: true,
    data: {
      ...(slotId ? { slotId } : {}),
      sector: raw.sector,
      playerName: raw.playerName.trim().slice(0, 60),
      playerAge: ageCheck.value,
      overall: ovrCheck.value,
      isStarter,
      priority: priorityCheck.value,
    },
  };
}

export function validateTrainingConfigPatch(
  raw: Record<string, unknown>
):
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; error: string } {
  const data: Record<string, unknown> = {};

  if (raw.eventMode !== undefined) {
    if (!isIncluded(TRAINING_EVENT_MODES, raw.eventMode)) {
      return {
        ok: false,
        error: "Modo de evento inválido (NORMAL_8H, EVENT_4H ou EVENT_2H).",
      };
    }
    data.eventMode = raw.eventMode;
  }

  if (raw.alertLeadMinutes !== undefined) {
    const check = parseIntRange(
      raw.alertLeadMinutes,
      1,
      60,
      "Antecedência do alerta (min)"
    );
    if (!check.ok) return check;
    data.alertLeadMinutes = check.value;
  }

  if (raw.browserAlertsEnabled !== undefined) {
    if (typeof raw.browserAlertsEnabled !== "boolean") {
      return { ok: false, error: "Valor inválido para alertas do browser." };
    }
    data.browserAlertsEnabled = raw.browserAlertsEnabled;
  }

  if (raw.telegramAlertsEnabled !== undefined) {
    if (typeof raw.telegramAlertsEnabled !== "boolean") {
      return { ok: false, error: "Valor inválido para alertas de Telegram." };
    }
    data.telegramAlertsEnabled = raw.telegramAlertsEnabled;
  }

  if (raw.telegramChatId !== undefined) {
    if (raw.telegramChatId === null || raw.telegramChatId === "") {
      data.telegramChatId = null;
    } else if (typeof raw.telegramChatId === "string") {
      data.telegramChatId = raw.telegramChatId.trim().slice(0, 64);
    } else {
      return { ok: false, error: "Telegram Chat ID inválido." };
    }
  }

  return { ok: true, data };
}
