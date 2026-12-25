import { describe, expect, it } from "vitest";
import {
  computeFormationStyleEffectiveness,
  computeRefereeDisciplineMatrix,
  detectRulesUnderReview,
  extractDisciplineFromNotes,
  getTacticHistoryBadge,
  type LearningMatchRecord,
} from "@/lib/learning-loop";

function makeMatch(
  overrides: Partial<LearningMatchRecord> = {}
): LearningMatchRecord {
  return {
    id: `m-${Math.random().toString(36).slice(2, 7)}`,
    status: "COMPLETED",
    opponentFormation: "4-3-3A",
    usedFormation: "4-5-1",
    usedStyle: "Remate de Longe",
    usedAggression: "Agressivo",
    refereeColor: "Amarelo",
    goalsFor: 2,
    goalsAgainst: 1,
    shotsFor: 10,
    shotsAgainst: 6,
    shotAccuracyFor: null,
    possessionFor: 54,
    notes: null,
    ...overrides,
  };
}

describe("OSM Active Learning Loop (MatchLog Analytics)", () => {
  it("1. Generates exact matchup history badge, falls back to formation aggregate, and returns null without completed games", () => {
    // Only PENDING matches -> no badge (zero noise)
    expect(
      getTacticHistoryBadge([makeMatch({ status: "PENDING" })], {
        usedFormation: "4-3-3A",
        opponentFormation: "3-3-2-2",
      })
    ).toBeNull();

    const log: LearningMatchRecord[] = [
      makeMatch({
        usedFormation: "4-3-3A",
        opponentFormation: "3-3-2-2",
        goalsFor: 3,
        goalsAgainst: 0,
        possessionFor: 60,
      }),
      makeMatch({
        usedFormation: "4-3-3A",
        opponentFormation: "3-3-2-2",
        goalsFor: 2,
        goalsAgainst: 1,
        possessionFor: 56,
      }),
      makeMatch({
        usedFormation: "4-5-1",
        opponentFormation: "4-3-3A",
        goalsFor: 0,
        goalsAgainst: 2,
        possessionFor: 38,
      }),
      makeMatch({
        usedFormation: "4-5-1",
        opponentFormation: "4-4-2A",
        goalsFor: 1,
        goalsAgainst: 0,
        possessionFor: 50,
      }),
    ];

    const exact = getTacticHistoryBadge(log, {
      usedFormation: "4-3-3A",
      opponentFormation: "3-3-2-2",
    });
    expect(exact?.scope).toBe("matchup");
    expect(exact?.label).toBe("Histórico vs 3-3-2-2: 2V-0E-0D · 58% posse");

    // No exact matchup for 4-5-1 vs 3-4-3A -> falls back to aggregate Com 4-5-1
    const fallback = getTacticHistoryBadge(log, {
      usedFormation: "4-5-1",
      opponentFormation: "3-4-3A",
    });
    expect(fallback?.scope).toBe("formation");
    expect(fallback?.label).toBe("Com 4-5-1: 1V-0E-1D");
  });

  it("2. Aggregates effectiveness by formation + play style including shots and conversion rate", () => {
    const log: LearningMatchRecord[] = [
      makeMatch({
        usedFormation: "4-3-3A",
        usedStyle: "Pelas Alas",
        goalsFor: 3,
        goalsAgainst: 0,
        shotsFor: 15,
        shotsAgainst: 4,
        possessionFor: 62,
      }),
      makeMatch({
        usedFormation: "4-3-3A",
        usedStyle: "Pelas Alas",
        goalsFor: 1,
        goalsAgainst: 1,
        shotsFor: 10,
        shotsAgainst: 8,
        possessionFor: 54,
        shotAccuracyFor: 10,
      }),
      makeMatch({
        usedFormation: "4-5-1",
        usedStyle: "Remate de Longe",
        goalsFor: 0,
        goalsAgainst: 2,
        shotsFor: 5,
        shotsAgainst: 12,
        possessionFor: 38,
      }),
    ];

    const rows = computeFormationStyleEffectiveness(log);
    expect(rows).toHaveLength(2);
    expect(rows[0]?.usedFormation).toBe("4-3-3A");
    expect(rows[0]?.winRate).toBe(50);
    expect(rows[0]?.avgPossession).toBe(58);
    expect(rows[0]?.avgShotsFor).toBe(12.5);
    expect(rows[0]?.avgShotsAgainst).toBe(6);
    // Match 1: 3/15 = 20%, Match 2: explicit 10% -> avg 15%
    expect(rows[0]?.avgConversionRate).toBe(15);

    expect(rows[1]?.usedFormation).toBe("4-5-1");
    expect(rows[1]?.winRate).toBe(0);
    expect(rows[1]?.avgConversionRate).toBe(0);
  });

  it("3. Extracts fouls/yellows/reds from match notes and builds Referee + Aggression discipline matrix", () => {
    const parsedBologna = extractDisciplineFromNotes(
      "Jornada 1: Faltas 16 vs 13 | Cartões: 1 amarelo (M. Nunes 38') / 0 vermelhos nosso vs 1 amarelo / 0 vermelhos rival"
    );
    expect(parsedBologna).toEqual({ fouls: 16, yellows: 1, reds: 0 });

    const parsedRed = extractDisciplineFromNotes(
      "Faltas: 18 · Cartões: 2 amarelos / 1 vermelho nosso vs 0 amarelos rival"
    );
    expect(parsedRed).toEqual({ fouls: 18, yellows: 2, reds: 1 });

    const matrix = computeRefereeDisciplineMatrix([
      makeMatch({
        refereeColor: "Amarelo",
        usedAggression: "Agressivo",
        notes:
          "Faltas 16 vs 13 | Cartões: 1 amarelo (M. Nunes 38') / 0 vermelhos nosso vs 1 amarelo / 0 vermelhos rival",
      }),
      makeMatch({
        refereeColor: "Amarelo",
        usedAggression: "Agressivo",
        notes: "Faltas 12 vs 10 | Cartões: 1 amarelo / 0 vermelhos nosso",
      }),
      makeMatch({
        refereeColor: "Vermelho",
        usedAggression: "Cuidadoso",
        notes: "Faltas 8 vs 11 | Cartões: 0 amarelos / 0 vermelhos nosso",
      }),
      makeMatch({
        refereeColor: "Laranja",
        usedAggression: "Agressivo",
        notes: "Faltas 17 | Cartões: 2 amarelos / 1 vermelho nosso",
      }),
    ]);

    const orangeRow = matrix.find((r) => r.refereeColor === "Laranja");
    expect(orangeRow?.riskLevel).toBe("Alto");
    expect(orangeRow?.avgReds).toBe(1);

    const yellowRow = matrix.find((r) => r.refereeColor === "Amarelo");
    expect(yellowRow?.matches).toBe(2);
    expect(yellowRow?.avgFouls).toBe(14);
    expect(yellowRow?.avgYellows).toBe(1);
    expect(yellowRow?.avgReds).toBe(0);
    expect(yellowRow?.riskLevel).toBe("Moderado");

    const redSafeRow = matrix.find((r) => r.refereeColor === "Vermelho");
    expect(redSafeRow?.avgFouls).toBe(8);
    expect(redSafeRow?.avgYellows).toBe(0);
    expect(redSafeRow?.riskLevel).toBe("Baixo");
  });

  it("4. Flags rules under review when losses >= 2 OR (matches >= 3 and winRate < 35%), tagging active Pack overrides", () => {
    const log: LearningMatchRecord[] = [
      // 2 losses -> flagged (also in Pack!)
      makeMatch({
        usedFormation: "4-2-3-1",
        opponentFormation: "4-3-3A",
        goalsFor: 0,
        goalsAgainst: 2,
      }),
      makeMatch({
        usedFormation: "4-2-3-1",
        opponentFormation: "4-3-3A",
        goalsFor: 1,
        goalsAgainst: 3,
      }),
      // 3 draws (0 wins, 0 losses, 0% win rate in 3 matches < 35%) -> flagged
      makeMatch({
        usedFormation: "5-3-2",
        opponentFormation: "4-4-2B",
        goalsFor: 1,
        goalsAgainst: 1,
      }),
      makeMatch({
        usedFormation: "5-3-2",
        opponentFormation: "4-4-2B",
        goalsFor: 0,
        goalsAgainst: 0,
      }),
      makeMatch({
        usedFormation: "5-3-2",
        opponentFormation: "4-4-2B",
        goalsFor: 1,
        goalsAgainst: 1,
      }),
      // Healthy matchup (2W-1L = 66.7%) -> NOT flagged
      makeMatch({
        usedFormation: "4-3-3A",
        opponentFormation: "3-3-2-2",
        goalsFor: 2,
        goalsAgainst: 0,
      }),
      makeMatch({
        usedFormation: "4-3-3A",
        opponentFormation: "3-3-2-2",
        goalsFor: 3,
        goalsAgainst: 1,
      }),
      makeMatch({
        usedFormation: "4-3-3A",
        opponentFormation: "3-3-2-2",
        goalsFor: 0,
        goalsAgainst: 1,
      }),
    ];

    const alerts = detectRulesUnderReview(log, [
      { rivalFormation: "4-3-3A", formation: "4-2-3-1" },
    ]);

    expect(alerts).toHaveLength(2);
    expect(alerts[0]?.usedFormation).toBe("4-2-3-1");
    expect(alerts[0]?.opponentFormation).toBe("4-3-3A");
    expect(alerts[0]?.isPackRule).toBe(true);
    expect(alerts[0]?.losses).toBe(2);

    expect(alerts[1]?.usedFormation).toBe("5-3-2");
    expect(alerts[1]?.opponentFormation).toBe("4-4-2B");
    expect(alerts[1]?.isPackRule).toBe(false);
    expect(alerts[1]?.winRate).toBe(0);
  });

  it("5. Aggregates archived MatchLogs (slotId: null + clubNameSnapshot) seamlessly alongside active slot matches across seasons", () => {
    const crossSeasonLog: LearningMatchRecord[] = [
      // Archived match from a deleted previous-season slot
      makeMatch({
        slotId: null,
        clubNameSnapshot: "Cagliari (Época 1)",
        usedFormation: "4-3-3B",
        usedStyle: "Pelas Alas",
        opponentFormation: "3-3-2-2",
        refereeColor: "Vermelho",
        usedAggression: "Cuidadoso",
        goalsFor: 3,
        goalsAgainst: 0,
        shotsFor: 14,
        shotsAgainst: 3,
        possessionFor: 62,
        notes: "Faltas 7 vs 12 | Cartões: 0 amarelos / 0 vermelhos nosso",
      }),
      // Active match from current slot
      makeMatch({
        slotId: "slot-active-2",
        clubNameSnapshot: "Benfica",
        usedFormation: "4-3-3B",
        usedStyle: "Pelas Alas",
        opponentFormation: "3-3-2-2",
        refereeColor: "Vermelho",
        usedAggression: "Cuidadoso",
        goalsFor: 2,
        goalsAgainst: 1,
        shotsFor: 12,
        shotsAgainst: 5,
        possessionFor: 58,
        notes: "Faltas 9 vs 11 | Cartões: 1 amarelo / 0 vermelhos nosso",
      }),
      // Two archived losses that must still trigger Rule Under Review globally
      makeMatch({
        slotId: null,
        clubNameSnapshot: "Cagliari (Época 1)",
        usedFormation: "4-5-1",
        usedStyle: "Remate de Longe",
        opponentFormation: "4-3-3A",
        goalsFor: 0,
        goalsAgainst: 2,
      }),
      makeMatch({
        slotId: "slot-active-2",
        clubNameSnapshot: "Benfica",
        usedFormation: "4-5-1",
        usedStyle: "Remate de Longe",
        opponentFormation: "4-3-3A",
        goalsFor: 1,
        goalsAgainst: 2,
      }),
    ];

    const badge = getTacticHistoryBadge(crossSeasonLog, {
      usedFormation: "4-3-3B",
      opponentFormation: "3-3-2-2",
    });
    expect(badge?.scope).toBe("matchup");
    expect(badge?.matches).toBe(2);
    expect(badge?.label).toBe("Histórico vs 3-3-2-2: 2V-0E-0D · 60% posse");

    const eff = computeFormationStyleEffectiveness(crossSeasonLog);
    const wing433 = eff.find((r) => r.usedFormation === "4-3-3B");
    expect(wing433?.matches).toBe(2);
    expect(wing433?.winRate).toBe(100);

    const discipline = computeRefereeDisciplineMatrix(crossSeasonLog);
    const redRow = discipline.find((r) => r.refereeColor === "Vermelho");
    expect(redRow?.matches).toBe(2);
    expect(redRow?.avgFouls).toBe(8);
    expect(redRow?.avgYellows).toBe(0.5);

    const review = detectRulesUnderReview(crossSeasonLog);
    expect(review).toHaveLength(1);
    expect(review[0]?.usedFormation).toBe("4-5-1");
    expect(review[0]?.opponentFormation).toBe("4-3-3A");
    expect(review[0]?.losses).toBe(2);
  });
});
