import type { MatchLogDTO } from "@/lib/match-validation";
import type { TacticMetaOverrideDTO } from "@/lib/meta-pack-schema";

export type LearningMatchRecord = Pick<
  MatchLogDTO,
  | "id"
  | "status"
  | "opponentFormation"
  | "usedFormation"
  | "usedStyle"
  | "usedAggression"
  | "refereeColor"
  | "goalsFor"
  | "goalsAgainst"
  | "shotsFor"
  | "shotsAgainst"
  | "shotAccuracyFor"
  | "possessionFor"
  | "notes"
> & {
  slotId?: string | null;
  clubNameSnapshot?: string | null;
};

export interface TacticHistoryBadge {
  scope: "matchup" | "formation";
  matches: number;
  wins: number;
  draws: number;
  losses: number;
  avgPossession: number | null;
  label: string;
}

export interface FormationStyleEffectivenessRow {
  key: string;
  usedFormation: string;
  usedStyle: string;
  matches: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number;
  avgPossession: number | null;
  avgShotsFor: number | null;
  avgShotsAgainst: number | null;
  avgConversionRate: number | null;
}

export interface ParsedDisciplineStats {
  fouls: number | null;
  yellows: number | null;
  reds: number | null;
}

export type DisciplineRiskLevel = "Baixo" | "Moderado" | "Alto";

export interface RefereeDisciplineRow {
  key: string;
  refereeColor: string;
  usedAggression: string;
  matches: number;
  disciplineSamples: number;
  avgFouls: number | null;
  avgYellows: number | null;
  avgReds: number | null;
  riskLevel: DisciplineRiskLevel;
}

export interface RuleUnderReviewAlert {
  key: string;
  usedFormation: string;
  opponentFormation: string;
  matches: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number;
  isPackRule: boolean;
  reason: string;
  suggestion: string;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function getCompletedMatches(
  matches: readonly LearningMatchRecord[]
): Array<LearningMatchRecord & { goalsFor: number; goalsAgainst: number }> {
  return matches.filter(
    (
      m
    ): m is LearningMatchRecord & { goalsFor: number; goalsAgainst: number } =>
      m.status === "COMPLETED" &&
      typeof m.goalsFor === "number" &&
      typeof m.goalsAgainst === "number"
  );
}

/**
 * Returns a discrete history badge for a recommended tactic card.
 * Prefers exact matchup (usedFormation vs opponentFormation); falls back to aggregate usedFormation.
 * Returns null if there are no completed matches yet (no UI noise).
 */
export function getTacticHistoryBadge(
  matches: readonly LearningMatchRecord[],
  query: { usedFormation: string; opponentFormation: string }
): TacticHistoryBadge | null {
  const completed = getCompletedMatches(matches);
  if (completed.length === 0) return null;

  const exactMatches = completed.filter(
    (m) =>
      m.usedFormation === query.usedFormation &&
      m.opponentFormation === query.opponentFormation
  );

  const summarize = (
    bucket: Array<
      LearningMatchRecord & { goalsFor: number; goalsAgainst: number }
    >
  ) => {
    let wins = 0;
    let draws = 0;
    let losses = 0;
    let possSum = 0;
    let possCount = 0;

    for (const m of bucket) {
      if (m.goalsFor > m.goalsAgainst) wins += 1;
      else if (m.goalsFor === m.goalsAgainst) draws += 1;
      else losses += 1;

      if (typeof m.possessionFor === "number" && Number.isFinite(m.possessionFor)) {
        possSum += m.possessionFor;
        possCount += 1;
      }
    }

    const avgPossession =
      possCount > 0 ? Math.round(possSum / possCount) : null;

    return {
      matches: bucket.length,
      wins,
      draws,
      losses,
      avgPossession,
    };
  };

  if (exactMatches.length > 0) {
    const s = summarize(exactMatches);
    const possSuffix =
      s.avgPossession !== null ? ` · ${s.avgPossession}% posse` : "";
    return {
      scope: "matchup",
      ...s,
      label: `Histórico vs ${query.opponentFormation}: ${s.wins}V-${s.draws}E-${s.losses}D${possSuffix}`,
    };
  }

  const formationMatches = completed.filter(
    (m) => m.usedFormation === query.usedFormation
  );
  if (formationMatches.length > 0) {
    const s = summarize(formationMatches);
    return {
      scope: "formation",
      ...s,
      label: `Com ${query.usedFormation}: ${s.wins}V-${s.draws}E-${s.losses}D`,
    };
  }

  return null;
}

/**
 * Aggregates tactical effectiveness by (usedFormation, usedStyle) across completed matches.
 */
export function computeFormationStyleEffectiveness(
  matches: readonly LearningMatchRecord[]
): FormationStyleEffectivenessRow[] {
  const completed = getCompletedMatches(matches);
  const grouped = new Map<
    string,
    Array<LearningMatchRecord & { goalsFor: number; goalsAgainst: number }>
  >();

  for (const m of completed) {
    const key = `${m.usedFormation}|${m.usedStyle}`;
    const list = grouped.get(key);
    if (list) list.push(m);
    else grouped.set(key, [m]);
  }

  const rows: FormationStyleEffectivenessRow[] = [];

  for (const [key, list] of grouped.entries()) {
    const sample = list[0];
    if (!sample) continue;

    let wins = 0;
    let draws = 0;
    let losses = 0;
    let possSum = 0;
    let possCount = 0;
    let shotsForSum = 0;
    let shotsForCount = 0;
    let shotsAgainstSum = 0;
    let shotsAgainstCount = 0;
    let conversionSum = 0;
    let conversionCount = 0;

    for (const m of list) {
      if (m.goalsFor > m.goalsAgainst) wins += 1;
      else if (m.goalsFor === m.goalsAgainst) draws += 1;
      else losses += 1;

      if (typeof m.possessionFor === "number") {
        possSum += m.possessionFor;
        possCount += 1;
      }
      if (typeof m.shotsFor === "number") {
        shotsForSum += m.shotsFor;
        shotsForCount += 1;
      }
      if (typeof m.shotsAgainst === "number") {
        shotsAgainstSum += m.shotsAgainst;
        shotsAgainstCount += 1;
      }

      if (typeof m.shotAccuracyFor === "number") {
        conversionSum += m.shotAccuracyFor;
        conversionCount += 1;
      } else if (typeof m.shotsFor === "number" && m.shotsFor > 0) {
        conversionSum += Math.min(100, (m.goalsFor / m.shotsFor) * 100);
        conversionCount += 1;
      }
    }

    rows.push({
      key,
      usedFormation: sample.usedFormation,
      usedStyle: sample.usedStyle,
      matches: list.length,
      wins,
      draws,
      losses,
      winRate: round1((wins / list.length) * 100),
      avgPossession: possCount > 0 ? round1(possSum / possCount) : null,
      avgShotsFor: shotsForCount > 0 ? round1(shotsForSum / shotsForCount) : null,
      avgShotsAgainst:
        shotsAgainstCount > 0
          ? round1(shotsAgainstSum / shotsAgainstCount)
          : null,
      avgConversionRate:
        conversionCount > 0 ? round1(conversionSum / conversionCount) : null,
    });
  }

  rows.sort((a, b) => {
    if (b.winRate !== a.winRate) return b.winRate - a.winRate;
    return b.matches - a.matches;
  });

  return rows;
}

/**
 * Extracts fouls, yellow cards and red cards for our team from structured MatchLog notes.
 * Supports patterns like:
 *  - "Faltas 16 vs 13 | Cartões: 1 amarelo (M. Nunes 38') / 0 vermelhos nosso vs 1 amarelo / 0 vermelhos rival"
 *  - "Faltas: 14 · Amarelos: 2 · Vermelhos: 0"
 *  - "0 amarelos / 1 vermelho nosso"
 */
export function extractDisciplineFromNotes(
  notes: string | null | undefined
): ParsedDisciplineStats {
  if (!notes || !notes.trim()) {
    return { fouls: null, yellows: null, reds: null };
  }

  let fouls: number | null = null;
  let yellows: number | null = null;
  let reds: number | null = null;

  const foulsMatch =
    notes.match(/Faltas\s*[:=]?\s*(\d+)/i) ??
    notes.match(/(\d+)\s+faltas/i);
  if (foulsMatch?.[1]) {
    const val = Number(foulsMatch[1]);
    if (Number.isFinite(val)) fouls = val;
  }

  // Scope cards segment to our side (before "vs" inside Cartões section if present)
  let cardsSegment = notes;
  const cardsBlock = notes.match(/Cart[õo]es\s*[:=]?\s*([^|\n]+)/i);
  if (cardsBlock?.[1]) {
    cardsSegment = cardsBlock[1].split(/\bvs\b/i)[0] ?? cardsBlock[1];
  }

  const yellowMatch =
    cardsSegment.match(/(\d+)\s*amarelos?\b/i) ??
    cardsSegment.match(/Amarelos?\s*[:=]?\s*(\d+)/i);
  if (yellowMatch?.[1]) {
    const val = Number(yellowMatch[1]);
    if (Number.isFinite(val)) yellows = val;
  }

  const redMatch =
    cardsSegment.match(/(\d+)\s*vermelhos?\b/i) ??
    cardsSegment.match(/Vermelhos?\s*[:=]?\s*(\d+)/i);
  if (redMatch?.[1]) {
    const val = Number(redMatch[1]);
    if (Number.isFinite(val)) reds = val;
  }

  return { fouls, yellows, reds };
}

/**
 * Computes discipline averages (fouls, yellows, reds) grouped by Referee Severity + Tackling Aggression.
 */
export function computeRefereeDisciplineMatrix(
  matches: readonly LearningMatchRecord[]
): RefereeDisciplineRow[] {
  const completed = getCompletedMatches(matches);
  const grouped = new Map<
    string,
    Array<LearningMatchRecord & { goalsFor: number; goalsAgainst: number }>
  >();

  for (const m of completed) {
    const key = `${m.refereeColor}|${m.usedAggression}`;
    const list = grouped.get(key);
    if (list) list.push(m);
    else grouped.set(key, [m]);
  }

  const rows: RefereeDisciplineRow[] = [];

  for (const [key, list] of grouped.entries()) {
    const sample = list[0];
    if (!sample) continue;

    let foulsSum = 0;
    let foulsCount = 0;
    let yellowsSum = 0;
    let yellowsCount = 0;
    let redsSum = 0;
    let redsCount = 0;
    let disciplineSamples = 0;

    for (const m of list) {
      const parsed = extractDisciplineFromNotes(m.notes);
      if (
        parsed.fouls !== null ||
        parsed.yellows !== null ||
        parsed.reds !== null
      ) {
        disciplineSamples += 1;
      }
      if (parsed.fouls !== null) {
        foulsSum += parsed.fouls;
        foulsCount += 1;
      }
      if (parsed.yellows !== null) {
        yellowsSum += parsed.yellows;
        yellowsCount += 1;
      }
      if (parsed.reds !== null) {
        redsSum += parsed.reds;
        redsCount += 1;
      }
    }

    const avgFouls = foulsCount > 0 ? round1(foulsSum / foulsCount) : null;
    const avgYellows =
      yellowsCount > 0 ? round2(yellowsSum / yellowsCount) : null;
    const avgReds = redsCount > 0 ? round2(redsSum / redsCount) : null;

    let riskLevel: DisciplineRiskLevel = "Baixo";
    if (
      (avgReds !== null && avgReds > 0) ||
      (avgYellows !== null && avgYellows >= 2.5) ||
      (avgFouls !== null && avgFouls >= 16)
    ) {
      riskLevel = "Alto";
    } else if (
      (avgYellows !== null && avgYellows >= 1) ||
      (avgFouls !== null && avgFouls >= 12)
    ) {
      riskLevel = "Moderado";
    }

    rows.push({
      key,
      refereeColor: sample.refereeColor,
      usedAggression: sample.usedAggression,
      matches: list.length,
      disciplineSamples,
      avgFouls,
      avgYellows,
      avgReds,
      riskLevel,
    });
  }

  const riskOrder: Record<DisciplineRiskLevel, number> = {
    Alto: 0,
    Moderado: 1,
    Baixo: 2,
  };

  rows.sort((a, b) => {
    if (riskOrder[a.riskLevel] !== riskOrder[b.riskLevel]) {
      return riskOrder[a.riskLevel] - riskOrder[b.riskLevel];
    }
    return b.matches - a.matches;
  });

  return rows;
}

/**
 * Deterministic Pack Review Detector:
 * Flags any (usedFormation vs opponentFormation) combination with:
 *   - losses >= 2, OR
 *   - matches >= 3 AND winRate < 35%
 */
export function detectRulesUnderReview(
  matches: readonly LearningMatchRecord[],
  overrides: readonly Pick<
    TacticMetaOverrideDTO,
    "rivalFormation" | "formation"
  >[] = []
): RuleUnderReviewAlert[] {
  const completed = getCompletedMatches(matches);
  const grouped = new Map<
    string,
    Array<LearningMatchRecord & { goalsFor: number; goalsAgainst: number }>
  >();

  for (const m of completed) {
    const key = `${m.usedFormation}|${m.opponentFormation}`;
    const list = grouped.get(key);
    if (list) list.push(m);
    else grouped.set(key, [m]);
  }

  const alerts: RuleUnderReviewAlert[] = [];

  for (const [key, list] of grouped.entries()) {
    const sample = list[0];
    if (!sample) continue;

    let wins = 0;
    let draws = 0;
    let losses = 0;
    for (const m of list) {
      if (m.goalsFor > m.goalsAgainst) wins += 1;
      else if (m.goalsFor === m.goalsAgainst) draws += 1;
      else losses += 1;
    }

    const total = list.length;
    const winRate = round1((wins / total) * 100);
    const flagged = losses >= 2 || (total >= 3 && winRate < 35);
    if (!flagged) continue;

    const isPackRule = overrides.some(
      (ov) =>
        ov.rivalFormation === sample.opponentFormation &&
        ov.formation === sample.usedFormation
    );

    const reason =
      losses >= 2
        ? `${losses} derrotas acumuladas (${wins}V-${draws}E-${losses}D)`
        : `Win rate de ${winRate.toFixed(0)}% em ${total} jogos (< 35%)`;

    const suggestion = isPackRule
      ? `Regra ativa do Pack (${sample.usedFormation} vs ${sample.opponentFormation}) sob revisão: ajusta sliders/linhas no Sandbox ou substitui no Pacote de Meta.`
      : `Combinação ${sample.usedFormation} vs ${sample.opponentFormation} sob revisão: testa alternativa no Sandbox e guarda um novo Override se confirmar melhoria.`;

    alerts.push({
      key,
      usedFormation: sample.usedFormation,
      opponentFormation: sample.opponentFormation,
      matches: total,
      wins,
      draws,
      losses,
      winRate,
      isPackRule,
      reason,
      suggestion,
    });
  }

  alerts.sort((a, b) => {
    if (a.isPackRule !== b.isPackRule) return a.isPackRule ? -1 : 1;
    if (b.losses !== a.losses) return b.losses - a.losses;
    return a.winRate - b.winRate;
  });

  return alerts;
}
