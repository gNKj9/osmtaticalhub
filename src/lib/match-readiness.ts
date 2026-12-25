import { evaluateSimulationWindow } from "@/lib/training-engine";

export const READINESS_URGENT_WINDOW_MINUTES = 150; // Últimas 2h30 antes da simulação

export type ReadinessFieldKey =
  | "prepLineupReady"
  | "prepNoListedStarters"
  | "prepSpecialistsReady"
  | "prepSpySent";

export type OptionalBonusFieldKey = "prepNationalityBonus";

export interface ReadinessItemMeta {
  key: ReadinessFieldKey;
  label: string;
  shortLabel: string;
  hint: string;
}

export const NATIONALITY_BONUS_ITEM = {
  key: "prepNationalityBonus" as const,
  label: "Bónus Nacionalidade (6+)",
  shortLabel: "Bónus Nac. 6+",
  hint: "Opcional: 6+ titulares da mesma nacionalidade ativam bónus de química no OSM sem penalizar os 4 checks obrigatórios.",
};

export const MATCH_READINESS_ITEMS: readonly ReadinessItemMeta[] = [
  {
    key: "prepLineupReady",
    label: "XI Completo (11 + 7 Banco)",
    shortLabel: "XI 11+7",
    hint: "Confirma 11 titulares nas posições certas e todos os 7 suplentes preenchidos.",
  },
  {
    key: "prepNoListedStarters",
    label: "Sem Titulares à Venda",
    shortLabel: "Sem Listados",
    hint: "Evita buracos no 11 caso um jogador listado no Mercado venda antes do jogo.",
  },
  {
    key: "prepSpecialistsReady",
    label: "Especialistas Revistos",
    shortLabel: "Especialistas",
    hint: "Capitão mais experiente, melhor atacante nos penáltis e médios ofensivos nos livres/cantos.",
  },
  {
    key: "prepSpySent",
    label: "Espião Enviado",
    shortLabel: "Espião",
    hint: "Analista de Dados enviado (~2h antes) para confirmar estilo, estádio e estágio rival.",
  },
] as const;

export interface MatchReadinessStateInput {
  prepLineupReady?: boolean | null;
  prepNoListedStarters?: boolean | null;
  prepSpecialistsReady?: boolean | null;
  prepSpySent?: boolean | null;
  prepNationalityBonus?: boolean | null;
}

export interface MatchReadinessEvaluation {
  completedCount: number;
  totalCount: number;
  isReady: boolean;
  missingItems: ReadinessItemMeta[];
  minutesUntilKickoff: number | null;
  isUrgentWindow: boolean;
  hasNationalityBonus: boolean;
}

export function evaluateMatchReadiness(
  state: MatchReadinessStateInput,
  simulationTime?: string | null,
  now: Date = new Date()
): MatchReadinessEvaluation {
  const missingItems = MATCH_READINESS_ITEMS.filter(
    (item) => state[item.key] !== true
  );
  const totalCount = MATCH_READINESS_ITEMS.length;
  const completedCount = totalCount - missingItems.length;
  const isReady = completedCount === totalCount;

  let minutesUntilKickoff: number | null = null;
  if (typeof simulationTime === "string" && simulationTime.trim().length > 0) {
    const win = evaluateSimulationWindow(simulationTime, 240, now);
    minutesUntilKickoff = Math.ceil(win.msUntilSimulation / 60_000);
  }

  const isUrgentWindow =
    !isReady &&
    minutesUntilKickoff !== null &&
    minutesUntilKickoff <= READINESS_URGENT_WINDOW_MINUTES;

  return {
    completedCount,
    totalCount,
    isReady,
    missingItems,
    minutesUntilKickoff,
    isUrgentWindow,
    hasNationalityBonus: state.prepNationalityBonus === true,
  };
}

export const PRE_MATCH_ALERT_WINDOW_MINUTES = 20;

export interface PendingMatchAlertRecord extends MatchReadinessStateInput {
  id: string;
  status: string;
  opponentName: string;
  matchDate: string | Date;
  preMatchAlertSentAt?: string | Date | null;
  slot?: {
    slotNumber: number;
    clubName: string;
    simulationTime: string;
  } | null;
}

export interface PreMatchAlertCandidate {
  matchId: string;
  clubName: string;
  opponentName: string;
  simulationTime: string;
  kickoffAt: Date;
  minutesUntilKickoff: number;
  missingItems: ReadinessItemMeta[];
}

export function resolveMatchKickoffTime(
  matchDateInput: string | Date,
  simulationTime: string,
  referenceNow: Date = new Date()
): Date | null {
  const parts = simulationTime.trim().split(":");
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  if (
    parts.length !== 2 ||
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }

  const parsedMatchDate =
    matchDateInput instanceof Date
      ? new Date(matchDateInput.getTime())
      : new Date(matchDateInput);

  if (Number.isNaN(parsedMatchDate.getTime())) {
    const fallback = new Date(referenceNow.getTime());
    fallback.setHours(hours, minutes, 0, 0);
    if (fallback.getTime() <= referenceNow.getTime()) {
      fallback.setDate(fallback.getDate() + 1);
    }
    return fallback;
  }

  // Build kickoff on the matchDate calendar day using the slot's HH:mm
  const candidate = new Date(parsedMatchDate.getTime());
  candidate.setHours(hours, minutes, 0, 0);

  // If matchDate was recorded with a timestamp AFTER that day's kickoff (e.g. scheduled at 22:20 for 16:35 next day),
  // advance kickoff by +1 day.
  const isMidnightDateOnly =
    parsedMatchDate.getUTCHours() === 0 &&
    parsedMatchDate.getUTCMinutes() === 0 &&
    parsedMatchDate.getUTCSeconds() === 0;

  if (!isMidnightDateOnly && candidate.getTime() < parsedMatchDate.getTime()) {
    candidate.setDate(candidate.getDate() + 1);
  }

  return candidate;
}

export function findPendingMatchesForPreMatchAlert(
  matches: readonly PendingMatchAlertRecord[],
  now: Date = new Date(),
  options: { windowMinutes?: number } = {}
): PreMatchAlertCandidate[] {
  const windowMinutes =
    options.windowMinutes ?? PRE_MATCH_ALERT_WINDOW_MINUTES;
  const maxMs = windowMinutes * 60_000;
  const candidates: PreMatchAlertCandidate[] = [];

  for (const m of matches) {
    if (m.status !== "PENDING") continue;
    // Idempotency guard: never re-alert once sent
    if (m.preMatchAlertSentAt != null) continue;

    const simulationTime = m.slot?.simulationTime?.trim();
    if (!simulationTime) continue;

    const readiness = evaluateMatchReadiness(m, simulationTime, now);
    if (readiness.isReady || readiness.missingItems.length === 0) continue;

    const kickoffAt = resolveMatchKickoffTime(m.matchDate, simulationTime, now);
    if (!kickoffAt) continue;

    const diffMs = kickoffAt.getTime() - now.getTime();
    if (diffMs > 0 && diffMs <= maxMs) {
      const clubName = m.slot
        ? `S${m.slot.slotNumber} ${m.slot.clubName}`
        : "OSM Tactical Hub";

      candidates.push({
        matchId: m.id,
        clubName,
        opponentName: m.opponentName,
        simulationTime,
        kickoffAt,
        minutesUntilKickoff: Math.ceil(diffMs / 60_000),
        missingItems: readiness.missingItems,
      });
    }
  }

  candidates.sort((a, b) => a.minutesUntilKickoff - b.minutesUntilKickoff);
  return candidates;
}
