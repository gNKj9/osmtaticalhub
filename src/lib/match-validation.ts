import {
  OPPONENT_FORMATIONS,
  PLAY_STYLES,
  REFEREE_SEVERITIES,
  SQUAD_STRENGTHS,
  type AggressionLevel,
  type Formation,
  type MarkingType,
  type PlayStyle,
  type RefereeSeverity,
  type SquadStrength,
} from "@/lib/tactics-types";

export const MATCH_STATUSES = ["PENDING", "COMPLETED"] as const;
export type MatchStatus = (typeof MATCH_STATUSES)[number];

export const SOURCE_PRESETS = [
  "principal",
  "conservadora",
  "ofensiva",
  "manual",
] as const;
export type SourcePreset = (typeof SOURCE_PRESETS)[number];

const MARKINGS: readonly MarkingType[] = ["Zona", "Homem"];
const AGGRESSIONS: readonly AggressionLevel[] = [
  "Cuidadoso",
  "Normal",
  "Agressivo",
  "Bruto",
];

export interface MatchSlotSummary {
  id: string;
  slotNumber: number;
  clubName: string;
  league: string;
}

export interface MatchLogDTO {
  id: string;
  slotId: string | null;
  slot?: MatchSlotSummary | null;
  clubNameSnapshot?: string | null;
  createdAt: string;
  matchDate: string;

  opponentName: string;
  opponentFormation: string;
  opponentStyle: string;
  isHome: boolean;
  stadiumLevel: number;
  strengthDiff: string;
  refereeColor: string;
  opponentCamp: boolean;
  isHumanOpponent?: boolean;

  usedFormation: string;
  usedStyle: string;
  usedMarking: string;
  usedOffside: boolean;
  usedAggression: string;
  sliderPressing: number;
  sliderStyle: number;
  sliderTempo: number;
  usedCamp: boolean;
  sourcePreset: SourcePreset;

  prepLineupReady?: boolean;
  prepNoListedStarters?: boolean;
  prepSpecialistsReady?: boolean;
  prepSpySent?: boolean;
  prepNationalityBonus?: boolean;

  status: MatchStatus;
  goalsFor: number | null;
  goalsAgainst: number | null;
  shotsFor: number | null;
  shotsAgainst: number | null;
  shotAccuracyFor?: number | null;
  possessionFor: number | null;
  notes: string | null;
}

export interface MatchLogCreatePayload {
  slotId: string;
  clubNameSnapshot?: string | null;
  matchDate?: string;

  opponentName: string;
  opponentFormation: Formation;
  opponentStyle: PlayStyle;
  isHome: boolean;
  stadiumLevel: number;
  strengthDiff: SquadStrength;
  refereeColor: RefereeSeverity;
  opponentCamp: boolean;
  isHumanOpponent?: boolean;

  usedFormation: Formation;
  usedStyle: PlayStyle;
  usedMarking: MarkingType;
  usedOffside: boolean;
  usedAggression: AggressionLevel;
  sliderPressing: number;
  sliderStyle: number;
  sliderTempo: number;
  usedCamp: boolean;
  sourcePreset: SourcePreset;

  prepLineupReady?: boolean;
  prepNoListedStarters?: boolean;
  prepSpecialistsReady?: boolean;
  prepSpySent?: boolean;
  prepNationalityBonus?: boolean;

  status: MatchStatus;
  goalsFor?: number | null;
  goalsAgainst?: number | null;
  shotsFor?: number | null;
  shotsAgainst?: number | null;
  shotAccuracyFor?: number | null;
  possessionFor?: number | null;
  notes?: string | null;
}

export type MatchLogUpdatePayload = Partial<MatchLogCreatePayload>;

function parseOptionalInt(
  value: unknown,
  min: number,
  max: number,
  label: string
): { ok: true; value: number | null } | { ok: false; error: string } {
  if (value === undefined || value === null || value === "") {
    return { ok: true, value: null };
  }
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    return {
      ok: false,
      error: `${label} deve ser um número inteiro entre ${min} e ${max}.`,
    };
  }
  return { ok: true, value: n };
}

function parseRequiredInt(
  value: unknown,
  min: number,
  max: number,
  label: string
): { ok: true; value: number } | { ok: false; error: string } {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    return {
      ok: false,
      error: `${label} deve ser um número inteiro entre ${min} e ${max}.`,
    };
  }
  return { ok: true, value: n };
}

function isIncluded<T extends string>(
  list: readonly T[],
  value: unknown
): value is T {
  return typeof value === "string" && (list as readonly string[]).includes(value);
}

export function validateMatchCreate(
  body: Record<string, unknown>
):
  | { ok: true; data: MatchLogCreatePayload & { matchDateObj: Date } }
  | { ok: false; error: string } {
  if (typeof body.slotId !== "string" || body.slotId.trim().length === 0) {
    return { ok: false, error: "Seleciona um slot válido." };
  }

  if (
    typeof body.opponentName !== "string" ||
    body.opponentName.trim().length < 2
  ) {
    return {
      ok: false,
      error: "O nome do adversário deve ter pelo menos 2 caracteres.",
    };
  }

  if (!isIncluded(OPPONENT_FORMATIONS, body.opponentFormation)) {
    return { ok: false, error: "Formação adversária inválida." };
  }
  if (!isIncluded(PLAY_STYLES, body.opponentStyle)) {
    return { ok: false, error: "Estilo adversário inválido." };
  }
  if (typeof body.isHome !== "boolean") {
    return { ok: false, error: "Campo Casa/Fora inválido." };
  }

  const stadiumCheck = parseRequiredInt(
    body.stadiumLevel,
    0,
    3,
    "Nível do estádio"
  );
  if (!stadiumCheck.ok) return stadiumCheck;

  if (!isIncluded(SQUAD_STRENGTHS, body.strengthDiff)) {
    return { ok: false, error: "Diferença de força inválida." };
  }
  if (!isIncluded(REFEREE_SEVERITIES, body.refereeColor)) {
    return { ok: false, error: "Cor do árbitro inválida." };
  }
  if (typeof body.opponentCamp !== "boolean") {
    return { ok: false, error: "Campo estágio adversário inválido." };
  }

  if (!isIncluded(OPPONENT_FORMATIONS, body.usedFormation)) {
    return { ok: false, error: "Formação aplicada inválida." };
  }
  if (!isIncluded(PLAY_STYLES, body.usedStyle)) {
    return { ok: false, error: "Estilo aplicado inválido." };
  }
  if (!isIncluded(MARKINGS, body.usedMarking)) {
    return { ok: false, error: "Marcação aplicada inválida." };
  }
  if (typeof body.usedOffside !== "boolean") {
    return { ok: false, error: "Campo fora de jogo inválido." };
  }
  if (!isIncluded(AGGRESSIONS, body.usedAggression)) {
    return { ok: false, error: "Agressividade aplicada inválida." };
  }

  const pressingCheck = parseRequiredInt(
    body.sliderPressing,
    0,
    100,
    "Slider Pressão"
  );
  if (!pressingCheck.ok) return pressingCheck;

  const styleCheck = parseRequiredInt(body.sliderStyle, 0, 100, "Slider Estilo");
  if (!styleCheck.ok) return styleCheck;

  const tempoCheck = parseRequiredInt(body.sliderTempo, 0, 100, "Slider Tempo");
  if (!tempoCheck.ok) return tempoCheck;

  const usedCamp =
    typeof body.usedCamp === "boolean" ? body.usedCamp : false;

  const sourcePreset: SourcePreset = isIncluded(
    SOURCE_PRESETS,
    body.sourcePreset
  )
    ? body.sourcePreset
    : "manual";

  const status: MatchStatus = isIncluded(MATCH_STATUSES, body.status)
    ? body.status
    : "PENDING";

  let matchDateObj = new Date();
  if (typeof body.matchDate === "string" && body.matchDate.trim().length > 0) {
    const parsedDate = new Date(body.matchDate);
    if (Number.isNaN(parsedDate.getTime())) {
      return { ok: false, error: "Data do jogo inválida." };
    }
    matchDateObj = parsedDate;
  }

  const goalsForCheck = parseOptionalInt(body.goalsFor, 0, 30, "Golos marcados");
  if (!goalsForCheck.ok) return goalsForCheck;

  const goalsAgainstCheck = parseOptionalInt(
    body.goalsAgainst,
    0,
    30,
    "Golos sofridos"
  );
  if (!goalsAgainstCheck.ok) return goalsAgainstCheck;

  if (
    status === "COMPLETED" &&
    (goalsForCheck.value === null || goalsAgainstCheck.value === null)
  ) {
    return {
      ok: false,
      error:
        "Para registar um jogo como Concluído, indica os golos marcados e sofridos.",
    };
  }

  const shotsForCheck = parseOptionalInt(
    body.shotsFor,
    0,
    60,
    "Remates a favor"
  );
  if (!shotsForCheck.ok) return shotsForCheck;

  const shotsAgainstCheck = parseOptionalInt(
    body.shotsAgainst,
    0,
    60,
    "Remates contra"
  );
  if (!shotsAgainstCheck.ok) return shotsAgainstCheck;

  const possessionCheck = parseOptionalInt(
    body.possessionFor,
    0,
    100,
    "Posse de bola (%)"
  );
  if (!possessionCheck.ok) return possessionCheck;

  const accuracyCheck = parseOptionalInt(
    body.shotAccuracyFor,
    0,
    100,
    "Precisão de remate (%)"
  );
  if (!accuracyCheck.ok) return accuracyCheck;

  const isHumanOpponent =
    typeof body.isHumanOpponent === "boolean" ? body.isHumanOpponent : true;

  const notes =
    typeof body.notes === "string" && body.notes.trim().length > 0
      ? body.notes.trim().slice(0, 500)
      : null;

  return {
    ok: true,
    data: {
      slotId: body.slotId.trim(),
      matchDateObj,
      opponentName: body.opponentName.trim().slice(0, 60),
      opponentFormation: body.opponentFormation,
      opponentStyle: body.opponentStyle,
      isHome: body.isHome,
      stadiumLevel: stadiumCheck.value,
      strengthDiff: body.strengthDiff,
      refereeColor: body.refereeColor,
      opponentCamp: body.opponentCamp,
      isHumanOpponent,
      usedFormation: body.usedFormation,
      usedStyle: body.usedStyle,
      usedMarking: body.usedMarking,
      usedOffside: body.usedOffside,
      usedAggression: body.usedAggression,
      sliderPressing: pressingCheck.value,
      sliderStyle: styleCheck.value,
      sliderTempo: tempoCheck.value,
      usedCamp,
      sourcePreset,
      prepLineupReady:
        typeof body.prepLineupReady === "boolean" ? body.prepLineupReady : false,
      prepNoListedStarters:
        typeof body.prepNoListedStarters === "boolean"
          ? body.prepNoListedStarters
          : false,
      prepSpecialistsReady:
        typeof body.prepSpecialistsReady === "boolean"
          ? body.prepSpecialistsReady
          : false,
      prepSpySent:
        typeof body.prepSpySent === "boolean" ? body.prepSpySent : false,
      prepNationalityBonus:
        typeof body.prepNationalityBonus === "boolean"
          ? body.prepNationalityBonus
          : false,
      status,
      goalsFor: status === "PENDING" ? null : goalsForCheck.value,
      goalsAgainst: status === "PENDING" ? null : goalsAgainstCheck.value,
      shotsFor: status === "PENDING" ? null : shotsForCheck.value,
      shotsAgainst: status === "PENDING" ? null : shotsAgainstCheck.value,
      shotAccuracyFor: status === "PENDING" ? null : accuracyCheck.value,
      possessionFor: status === "PENDING" ? null : possessionCheck.value,
      notes,
    },
  };
}

export function validateMatchUpdate(
  body: Record<string, unknown>,
  existingStatus: string
):
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; error: string } {
  const data: Record<string, unknown> = {};

  if (body.opponentName !== undefined) {
    if (
      typeof body.opponentName !== "string" ||
      body.opponentName.trim().length < 2
    ) {
      return {
        ok: false,
        error: "O nome do adversário deve ter pelo menos 2 caracteres.",
      };
    }
    data.opponentName = body.opponentName.trim().slice(0, 60);
  }

  if (body.matchDate !== undefined) {
    if (typeof body.matchDate !== "string") {
      return { ok: false, error: "Data do jogo inválida." };
    }
    const parsedDate = new Date(body.matchDate);
    if (Number.isNaN(parsedDate.getTime())) {
      return { ok: false, error: "Data do jogo inválida." };
    }
    data.matchDate = parsedDate;
  }

  if (body.opponentFormation !== undefined) {
    if (!isIncluded(OPPONENT_FORMATIONS, body.opponentFormation)) {
      return { ok: false, error: "Formação adversária inválida." };
    }
    data.opponentFormation = body.opponentFormation;
  }

  if (body.opponentStyle !== undefined) {
    if (!isIncluded(PLAY_STYLES, body.opponentStyle)) {
      return { ok: false, error: "Estilo adversário inválido." };
    }
    data.opponentStyle = body.opponentStyle;
  }

  if (body.isHome !== undefined) {
    if (typeof body.isHome !== "boolean") {
      return { ok: false, error: "Campo Casa/Fora inválido." };
    }
    data.isHome = body.isHome;
  }

  if (body.stadiumLevel !== undefined) {
    const check = parseRequiredInt(body.stadiumLevel, 0, 3, "Nível do estádio");
    if (!check.ok) return check;
    data.stadiumLevel = check.value;
  }

  if (body.strengthDiff !== undefined) {
    if (!isIncluded(SQUAD_STRENGTHS, body.strengthDiff)) {
      return { ok: false, error: "Diferença de força inválida." };
    }
    data.strengthDiff = body.strengthDiff;
  }

  if (body.refereeColor !== undefined) {
    if (!isIncluded(REFEREE_SEVERITIES, body.refereeColor)) {
      return { ok: false, error: "Cor do árbitro inválida." };
    }
    data.refereeColor = body.refereeColor;
  }

  if (body.opponentCamp !== undefined) {
    if (typeof body.opponentCamp !== "boolean") {
      return { ok: false, error: "Campo estágio adversário inválido." };
    }
    data.opponentCamp = body.opponentCamp;
  }

  if (body.usedFormation !== undefined) {
    if (!isIncluded(OPPONENT_FORMATIONS, body.usedFormation)) {
      return { ok: false, error: "Formação aplicada inválida." };
    }
    data.usedFormation = body.usedFormation;
  }

  if (body.usedStyle !== undefined) {
    if (!isIncluded(PLAY_STYLES, body.usedStyle)) {
      return { ok: false, error: "Estilo aplicado inválido." };
    }
    data.usedStyle = body.usedStyle;
  }

  if (body.usedMarking !== undefined) {
    if (!isIncluded(MARKINGS, body.usedMarking)) {
      return { ok: false, error: "Marcação aplicada inválida." };
    }
    data.usedMarking = body.usedMarking;
  }

  if (body.usedOffside !== undefined) {
    if (typeof body.usedOffside !== "boolean") {
      return { ok: false, error: "Campo fora de jogo inválido." };
    }
    data.usedOffside = body.usedOffside;
  }

  if (body.usedAggression !== undefined) {
    if (!isIncluded(AGGRESSIONS, body.usedAggression)) {
      return { ok: false, error: "Agressividade aplicada inválida." };
    }
    data.usedAggression = body.usedAggression;
  }

  if (body.sliderPressing !== undefined) {
    const check = parseRequiredInt(body.sliderPressing, 0, 100, "Slider Pressão");
    if (!check.ok) return check;
    data.sliderPressing = check.value;
  }

  if (body.sliderStyle !== undefined) {
    const check = parseRequiredInt(body.sliderStyle, 0, 100, "Slider Estilo");
    if (!check.ok) return check;
    data.sliderStyle = check.value;
  }

  if (body.sliderTempo !== undefined) {
    const check = parseRequiredInt(body.sliderTempo, 0, 100, "Slider Tempo");
    if (!check.ok) return check;
    data.sliderTempo = check.value;
  }

  if (body.usedCamp !== undefined) {
    if (typeof body.usedCamp !== "boolean") {
      return { ok: false, error: "Campo estágio próprio inválido." };
    }
    data.usedCamp = body.usedCamp;
  }

  if (body.sourcePreset !== undefined) {
    if (!isIncluded(SOURCE_PRESETS, body.sourcePreset)) {
      return { ok: false, error: "Preset de origem inválido." };
    }
    data.sourcePreset = body.sourcePreset;
  }

  const targetStatus =
    body.status !== undefined
      ? isIncluded(MATCH_STATUSES, body.status)
        ? body.status
        : null
      : existingStatus;

  if (!targetStatus) {
    return { ok: false, error: "Estado do jogo inválido (PENDING | COMPLETED)." };
  }

  if (body.status !== undefined) {
    data.status = targetStatus;
  }

  if (body.goalsFor !== undefined) {
    const check = parseOptionalInt(body.goalsFor, 0, 30, "Golos marcados");
    if (!check.ok) return check;
    data.goalsFor = check.value;
  }

  if (body.goalsAgainst !== undefined) {
    const check = parseOptionalInt(body.goalsAgainst, 0, 30, "Golos sofridos");
    if (!check.ok) return check;
    data.goalsAgainst = check.value;
  }

  if (body.shotsFor !== undefined) {
    const check = parseOptionalInt(body.shotsFor, 0, 60, "Remates a favor");
    if (!check.ok) return check;
    data.shotsFor = check.value;
  }

  if (body.shotsAgainst !== undefined) {
    const check = parseOptionalInt(body.shotsAgainst, 0, 60, "Remates contra");
    if (!check.ok) return check;
    data.shotsAgainst = check.value;
  }

  if (body.possessionFor !== undefined) {
    const check = parseOptionalInt(
      body.possessionFor,
      0,
      100,
      "Posse de bola (%)"
    );
    if (!check.ok) return check;
    data.possessionFor = check.value;
  }

  if (body.shotAccuracyFor !== undefined) {
    const check = parseOptionalInt(
      body.shotAccuracyFor,
      0,
      100,
      "Precisão de remate (%)"
    );
    if (!check.ok) return check;
    data.shotAccuracyFor = check.value;
  }

  if (body.isHumanOpponent !== undefined) {
    if (typeof body.isHumanOpponent !== "boolean") {
      return { ok: false, error: "Campo adversário humano/bot inválido." };
    }
    data.isHumanOpponent = body.isHumanOpponent;
  }

  const prepFields = [
    "prepLineupReady",
    "prepNoListedStarters",
    "prepSpecialistsReady",
    "prepSpySent",
    "prepNationalityBonus",
  ] as const;
  for (const field of prepFields) {
    if (body[field] !== undefined) {
      if (typeof body[field] !== "boolean") {
        return { ok: false, error: `Campo de preparação ${field} inválido.` };
      }
      data[field] = body[field];
    }
  }

  if (body.notes !== undefined) {
    data.notes =
      typeof body.notes === "string" && body.notes.trim().length > 0
        ? body.notes.trim().slice(0, 500)
        : null;
  }

  if (targetStatus === "PENDING" && body.status === "PENDING") {
    data.goalsFor = null;
    data.goalsAgainst = null;
    data.shotsFor = null;
    data.shotsAgainst = null;
    data.shotAccuracyFor = null;
    data.possessionFor = null;
  }

  return { ok: true, data };
}
