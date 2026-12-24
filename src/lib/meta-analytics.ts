import { DEFAULT_TACTICS_MATRIX } from "@/lib/tactics-engine";
import {
  OPPONENT_FORMATIONS,
  type Formation,
  type TacticsMatrixConfig,
} from "@/lib/tactics-types";

export type ConfidenceLevel = "Baixa" | "Média" | "Alta";

export interface AnalyticsMatchRecord {
  id: string;
  slotId: string;
  status: string;
  isHome: boolean;
  opponentFormation: string;
  opponentStyle: string;
  usedFormation: string;
  usedStyle: string;
  sourcePreset?: string;
  goalsFor: number | null;
  goalsAgainst: number | null;
  shotsFor: number | null;
  shotsAgainst: number | null;
  shotAccuracyFor?: number | null;
  possessionFor: number | null;
  isHumanOpponent?: boolean;
}

export interface MetaFilterOptions {
  slotId?: string | null;
  opponentFormation?: string | null;
  venue?: "all" | "home" | "away";
}

export interface MetaSummaryKpis {
  totalLogged: number;
  completedMatches: number;
  pendingMatches: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number;
  drawRate: number;
  lossRate: number;
  goalsForTotal: number;
  goalsAgainstTotal: number;
  goalDifference: number;
  avgGoalsFor: number;
  avgGoalsAgainst: number;
  avgShotsFor: number | null;
  avgShotsAgainst: number | null;
  avgPossessionFor: number | null;
}

export interface MatchupPerformance {
  key: string;
  usedFormation: string;
  usedStyle: string;
  opponentFormation: string;
  opponentStyle: string;
  matches: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number;
  drawRate: number;
  lossRate: number;
  goalDifference: number;
  avgGoalsFor: number;
  avgGoalsAgainst: number;
  avgShotsFor: number | null;
  avgShotsAgainst: number | null;
  avgPossessionFor: number | null;
  confidence: ConfidenceLevel;
}

export interface CalibrationSuggestion {
  opponentFormation: Formation;
  matrixFavorable: string;
  matrixUnderdog: string;
  observedTactic: string;
  observedWinRate: number;
  sampleSize: number;
  confidence: ConfidenceLevel;
  status: "confirmed" | "upgrade" | "warning";
  message: string;
}

export interface MetaAnalyticsResult {
  summary: MetaSummaryKpis;
  matchups: MatchupPerformance[];
  hotTactics: MatchupPerformance[];
  lowPerformanceAlerts: MatchupPerformance[];
  calibrationSuggestions: CalibrationSuggestion[];
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return round1((part / total) * 100);
}

export function getConfidenceLevel(sampleSize: number): ConfidenceLevel {
  if (sampleSize >= 6) return "Alta";
  if (sampleSize >= 3) return "Média";
  return "Baixa";
}

function isCompletedWithScore(
  match: AnalyticsMatchRecord
): match is AnalyticsMatchRecord & { goalsFor: number; goalsAgainst: number } {
  return (
    match.status === "COMPLETED" &&
    typeof match.goalsFor === "number" &&
    typeof match.goalsAgainst === "number"
  );
}

export function filterMatchesForMeta<T extends AnalyticsMatchRecord>(
  matches: readonly T[],
  filters: MetaFilterOptions
): T[] {
  return matches.filter((m) => {
    if (filters.slotId && m.slotId !== filters.slotId) {
      return false;
    }
    if (
      filters.opponentFormation &&
      filters.opponentFormation !== "ALL" &&
      m.opponentFormation !== filters.opponentFormation
    ) {
      return false;
    }
    if (filters.venue === "home" && !m.isHome) {
      return false;
    }
    if (filters.venue === "away" && m.isHome) {
      return false;
    }
    return true;
  });
}

function computeStatsFromList(
  completed: readonly (AnalyticsMatchRecord & {
    goalsFor: number;
    goalsAgainst: number;
  })[]
) {
  let wins = 0;
  let draws = 0;
  let losses = 0;
  let goalsForTotal = 0;
  let goalsAgainstTotal = 0;

  let shotsForSum = 0;
  let shotsForCount = 0;
  let shotsAgainstSum = 0;
  let shotsAgainstCount = 0;
  let possessionSum = 0;
  let possessionCount = 0;

  for (const m of completed) {
    goalsForTotal += m.goalsFor;
    goalsAgainstTotal += m.goalsAgainst;

    if (m.goalsFor > m.goalsAgainst) {
      wins += 1;
    } else if (m.goalsFor === m.goalsAgainst) {
      draws += 1;
    } else {
      losses += 1;
    }

    if (typeof m.shotsFor === "number") {
      shotsForSum += m.shotsFor;
      shotsForCount += 1;
    }
    if (typeof m.shotsAgainst === "number") {
      shotsAgainstSum += m.shotsAgainst;
      shotsAgainstCount += 1;
    }
    if (typeof m.possessionFor === "number") {
      possessionSum += m.possessionFor;
      possessionCount += 1;
    }
  }

  const count = completed.length;

  return {
    wins,
    draws,
    losses,
    winRate: pct(wins, count),
    drawRate: pct(draws, count),
    lossRate: pct(losses, count),
    goalsForTotal,
    goalsAgainstTotal,
    goalDifference: goalsForTotal - goalsAgainstTotal,
    avgGoalsFor: count > 0 ? round1(goalsForTotal / count) : 0,
    avgGoalsAgainst: count > 0 ? round1(goalsAgainstTotal / count) : 0,
    avgShotsFor: shotsForCount > 0 ? round1(shotsForSum / shotsForCount) : null,
    avgShotsAgainst:
      shotsAgainstCount > 0
        ? round1(shotsAgainstSum / shotsAgainstCount)
        : null,
    avgPossessionFor:
      possessionCount > 0 ? round1(possessionSum / possessionCount) : null,
  };
}

function isKnownFormation(value: string): value is Formation {
  return (OPPONENT_FORMATIONS as readonly string[]).includes(value);
}

function buildCalibrationSuggestions(
  completed: readonly (AnalyticsMatchRecord & {
    goalsFor: number;
    goalsAgainst: number;
  })[],
  config: TacticsMatrixConfig
): CalibrationSuggestion[] {
  // Group completed matches by opponentFormation -> usedFormation + usedStyle
  const byOpponent = new Map<
    Formation,
    Map<
      string,
      {
        usedFormation: string;
        usedStyle: string;
        matches: (AnalyticsMatchRecord & {
          goalsFor: number;
          goalsAgainst: number;
        })[];
      }
    >
  >();

  for (const match of completed) {
    if (!isKnownFormation(match.opponentFormation)) continue;
    const oppFormation = match.opponentFormation;

    let tacticMap = byOpponent.get(oppFormation);
    if (!tacticMap) {
      tacticMap = new Map();
      byOpponent.set(oppFormation, tacticMap);
    }

    const tacticKey = `${match.usedFormation}|${match.usedStyle}`;
    let entry = tacticMap.get(tacticKey);
    if (!entry) {
      entry = {
        usedFormation: match.usedFormation,
        usedStyle: match.usedStyle,
        matches: [],
      };
      tacticMap.set(tacticKey, entry);
    }
    entry.matches.push(match);
  }

  const suggestions: CalibrationSuggestion[] = [];

  for (const [oppFormation, tacticMap] of byOpponent.entries()) {
    const matrixRule = config.formations[oppFormation];
    if (!matrixRule) continue;

    const favKey = `${matrixRule.favorable.formation}|${matrixRule.favorable.playStyle}`;
    const undKey = `${matrixRule.underdog.formation}|${matrixRule.underdog.playStyle}`;
    const matrixFavorable = `${matrixRule.favorable.formation} · ${matrixRule.favorable.playStyle}`;
    const matrixUnderdog = `${matrixRule.underdog.formation} · ${matrixRule.underdog.playStyle}`;

    const ranked = Array.from(tacticMap.entries())
      .map(([key, group]) => {
        const stats = computeStatsFromList(group.matches);
        return {
          key,
          usedFormation: group.usedFormation,
          usedStyle: group.usedStyle,
          sampleSize: group.matches.length,
          winRate: stats.winRate,
          goalDifference: stats.goalDifference,
        };
      })
      .sort((a, b) => {
        if (b.winRate !== a.winRate) return b.winRate - a.winRate;
        if (b.sampleSize !== a.sampleSize) return b.sampleSize - a.sampleSize;
        return b.goalDifference - a.goalDifference;
      });

    const best = ranked[0];
    if (!best) continue;

    const matrixMatches = ranked.filter(
      (r) => r.key === favKey || r.key === undKey
    );
    const worstMatrix = [...matrixMatches].sort(
      (a, b) => a.winRate - b.winRate
    )[0];

    const bestMatchesMatrix = best.key === favKey || best.key === undKey;

    if (!bestMatchesMatrix && best.sampleSize >= 2 && best.winRate >= 60) {
      suggestions.push({
        opponentFormation: oppFormation,
        matrixFavorable,
        matrixUnderdog,
        observedTactic: `${best.usedFormation} · ${best.usedStyle}`,
        observedWinRate: best.winRate,
        sampleSize: best.sampleSize,
        confidence: getConfidenceLevel(best.sampleSize),
        status: "upgrade",
        message: `Contra ${oppFormation}, ${best.usedFormation} (${best.usedStyle}) atingiu ${best.winRate}% de vitórias (${best.sampleSize} jogos) — acima das opções atuais da matriz. Considera atualizar "${oppFormation}" em tactics-matrix.json.`,
      });
    } else if (worstMatrix && worstMatrix.winRate < 40) {
      suggestions.push({
        opponentFormation: oppFormation,
        matrixFavorable,
        matrixUnderdog,
        observedTactic: `${worstMatrix.usedFormation} · ${worstMatrix.usedStyle}`,
        observedWinRate: worstMatrix.winRate,
        sampleSize: worstMatrix.sampleSize,
        confidence: getConfidenceLevel(worstMatrix.sampleSize),
        status: "warning",
        message: `A recomendação atual (${worstMatrix.usedFormation} · ${worstMatrix.usedStyle}) contra ${oppFormation} soma apenas ${worstMatrix.winRate}% vitórias (${worstMatrix.sampleSize} jogos). Revê os sliders base ou testa a alternativa conservadora em tactics-matrix.json.`,
      });
    } else if (bestMatchesMatrix && best.winRate >= 60) {
      suggestions.push({
        opponentFormation: oppFormation,
        matrixFavorable,
        matrixUnderdog,
        observedTactic: `${best.usedFormation} · ${best.usedStyle}`,
        observedWinRate: best.winRate,
        sampleSize: best.sampleSize,
        confidence: getConfidenceLevel(best.sampleSize),
        status: "confirmed",
        message: `Recomendação da matriz validada contra ${oppFormation}: ${best.usedFormation} (${best.usedStyle}) mantém ${best.winRate}% de vitórias em ${best.sampleSize} ${best.sampleSize === 1 ? "jogo" : "jogos"}.`,
      });
    } else {
      suggestions.push({
        opponentFormation: oppFormation,
        matrixFavorable,
        matrixUnderdog,
        observedTactic: `${best.usedFormation} · ${best.usedStyle}`,
        observedWinRate: best.winRate,
        sampleSize: best.sampleSize,
        confidence: getConfidenceLevel(best.sampleSize),
        status: best.winRate < 40 ? "warning" : "confirmed",
        message: `Contra ${oppFormation}, a melhor resposta registada é ${best.usedFormation} (${best.usedStyle}) com ${best.winRate}% vitórias (${best.sampleSize} ${best.sampleSize === 1 ? "jogo" : "jogos"}). Acumula mais amostra antes de alterar a matriz.`,
      });
    }
  }

  const statusOrder: Record<CalibrationSuggestion["status"], number> = {
    warning: 0,
    upgrade: 1,
    confirmed: 2,
  };

  return suggestions.sort((a, b) => {
    const orderDiff = statusOrder[a.status] - statusOrder[b.status];
    if (orderDiff !== 0) return orderDiff;
    return b.sampleSize - a.sampleSize;
  });
}

export function computeMetaAnalytics(
  matches: readonly AnalyticsMatchRecord[],
  config: TacticsMatrixConfig = DEFAULT_TACTICS_MATRIX
): MetaAnalyticsResult {
  const completed = matches.filter(isCompletedWithScore);
  const pendingMatches = matches.filter((m) => m.status === "PENDING").length;

  const globalStats = computeStatsFromList(completed);

  const summary: MetaSummaryKpis = {
    totalLogged: matches.length,
    completedMatches: completed.length,
    pendingMatches,
    ...globalStats,
  };

  // Group by matchup: usedFormation + usedStyle vs opponentFormation + opponentStyle
  const matchupGroups = new Map<
    string,
    {
      usedFormation: string;
      usedStyle: string;
      opponentFormation: string;
      opponentStyle: string;
      matches: (AnalyticsMatchRecord & {
        goalsFor: number;
        goalsAgainst: number;
      })[];
    }
  >();

  for (const match of completed) {
    const key = `${match.usedFormation}|${match.usedStyle}|vs|${match.opponentFormation}|${match.opponentStyle}`;
    let group = matchupGroups.get(key);
    if (!group) {
      group = {
        usedFormation: match.usedFormation,
        usedStyle: match.usedStyle,
        opponentFormation: match.opponentFormation,
        opponentStyle: match.opponentStyle,
        matches: [],
      };
      matchupGroups.set(key, group);
    }
    group.matches.push(match);
  }

  const matchups: MatchupPerformance[] = Array.from(matchupGroups.entries())
    .map(([key, group]) => {
      const stats = computeStatsFromList(group.matches);
      const count = group.matches.length;
      return {
        key,
        usedFormation: group.usedFormation,
        usedStyle: group.usedStyle,
        opponentFormation: group.opponentFormation,
        opponentStyle: group.opponentStyle,
        matches: count,
        wins: stats.wins,
        draws: stats.draws,
        losses: stats.losses,
        winRate: stats.winRate,
        drawRate: stats.drawRate,
        lossRate: stats.lossRate,
        goalDifference: stats.goalDifference,
        avgGoalsFor: stats.avgGoalsFor,
        avgGoalsAgainst: stats.avgGoalsAgainst,
        avgShotsFor: stats.avgShotsFor,
        avgShotsAgainst: stats.avgShotsAgainst,
        avgPossessionFor: stats.avgPossessionFor,
        confidence: getConfidenceLevel(count),
      };
    })
    .sort((a, b) => {
      if (b.winRate !== a.winRate) return b.winRate - a.winRate;
      if (b.matches !== a.matches) return b.matches - a.matches;
      return b.goalDifference - a.goalDifference;
    });

  const hotTactics = matchups
    .filter((m) => m.matches >= 2 && m.winRate >= 50)
    .slice(0, 5);

  const lowPerformanceAlerts = [...matchups]
    .filter((m) => m.matches >= 1 && m.winRate < 40)
    .sort((a, b) => {
      if (a.winRate !== b.winRate) return a.winRate - b.winRate;
      return b.matches - a.matches;
    });

  const calibrationSuggestions = buildCalibrationSuggestions(completed, config);

  return {
    summary,
    matchups,
    hotTactics,
    lowPerformanceAlerts,
    calibrationSuggestions,
  };
}

export interface ExtraMetaStats {
  avgShotAccuracyFor: number | null;
  humanMatches: number;
  humanWinRate: number | null;
  botMatches: number;
  botWinRate: number | null;
}

export function computeExtraMetaStats(
  matches: readonly AnalyticsMatchRecord[]
): ExtraMetaStats {
  const completed = matches.filter(isCompletedWithScore);
  let accSum = 0;
  let accCount = 0;
  let humanWins = 0;
  let humanTotal = 0;
  let botWins = 0;
  let botTotal = 0;

  for (const m of completed) {
    if (typeof m.shotAccuracyFor === "number") {
      accSum += m.shotAccuracyFor;
      accCount += 1;
    }
    const isHuman = m.isHumanOpponent !== false;
    const isWin = m.goalsFor > m.goalsAgainst;
    if (isHuman) {
      humanTotal += 1;
      if (isWin) humanWins += 1;
    } else {
      botTotal += 1;
      if (isWin) botWins += 1;
    }
  }

  return {
    avgShotAccuracyFor: accCount > 0 ? round1(accSum / accCount) : null,
    humanMatches: humanTotal,
    humanWinRate: humanTotal > 0 ? pct(humanWins, humanTotal) : null,
    botMatches: botTotal,
    botWinRate: botTotal > 0 ? pct(botWins, botTotal) : null,
  };
}
