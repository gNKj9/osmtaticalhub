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
