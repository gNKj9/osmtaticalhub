import { describe, expect, it } from "vitest";
import {
  computeExtraMetaStats,
  computeMetaAnalytics,
  computeRealEffectivenessSummary,
  evaluateLearningLoop,
  filterMatchesForMeta,
  getConfidenceLevel,
  type AnalyticsMatchRecord,
} from "@/lib/meta-analytics";
import { calculateCounterTactic } from "@/lib/tactics-engine";

function makeMatch(
  overrides: Partial<AnalyticsMatchRecord> = {}
): AnalyticsMatchRecord {
  return {
    id: overrides.id ?? `m-${Math.random().toString(36).slice(2, 8)}`,
    slotId: overrides.slotId ?? "slot-1",
    status: overrides.status ?? "COMPLETED",
    isHome: overrides.isHome ?? true,
    opponentFormation: overrides.opponentFormation ?? "4-3-3A",
    opponentStyle: overrides.opponentStyle ?? "Pelas Alas",
    usedFormation: overrides.usedFormation ?? "4-3-3B",
    usedStyle: overrides.usedStyle ?? "Pelas Alas",
    sourcePreset: overrides.sourcePreset ?? "principal",
    goalsFor: overrides.goalsFor !== undefined ? overrides.goalsFor : 2,
    goalsAgainst:
      overrides.goalsAgainst !== undefined ? overrides.goalsAgainst : 0,
    shotsFor: overrides.shotsFor !== undefined ? overrides.shotsFor : 12,
    shotsAgainst:
      overrides.shotsAgainst !== undefined ? overrides.shotsAgainst : 5,
    shotAccuracyFor:
      overrides.shotAccuracyFor !== undefined ? overrides.shotAccuracyFor : null,
    possessionFor:
      overrides.possessionFor !== undefined ? overrides.possessionFor : 58,
    ...(overrides.strengthDiff !== undefined
      ? { strengthDiff: overrides.strengthDiff }
      : {}),
    ...(overrides.isHumanOpponent !== undefined
      ? { isHumanOpponent: overrides.isHumanOpponent }
      : {}),
  };
}

describe("OSM Meta Analytics Engine", () => {
  it("1. Handles 0 matches safely without NaN or division errors", () => {
    const result = computeMetaAnalytics([]);

    expect(result.summary).toEqual({
      totalLogged: 0,
      completedMatches: 0,
      pendingMatches: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      winRate: 0,
      drawRate: 0,
      lossRate: 0,
      goalsForTotal: 0,
      goalsAgainstTotal: 0,
      goalDifference: 0,
      avgGoalsFor: 0,
      avgGoalsAgainst: 0,
      avgShotsFor: null,
      avgShotsAgainst: null,
      avgPossessionFor: null,
    });
    expect(result.matchups).toEqual([]);
    expect(result.hotTactics).toEqual([]);
    expect(result.lowPerformanceAlerts).toEqual([]);
    expect(result.calibrationSuggestions).toEqual([]);
  });

  it("2. Ignores PENDING matches in KPIs, win rates, and matchups while counting pendingMatches", () => {
    const matches: AnalyticsMatchRecord[] = [
      makeMatch({
        status: "PENDING",
        goalsFor: null,
        goalsAgainst: null,
        shotsFor: null,
        shotsAgainst: null,
        possessionFor: null,
      }),
      makeMatch({
        status: "PENDING",
        goalsFor: null,
        goalsAgainst: null,
        shotsFor: null,
        shotsAgainst: null,
        possessionFor: null,
      }),
      makeMatch({
        status: "COMPLETED",
        goalsFor: 3,
        goalsAgainst: 1,
        shotsFor: 14,
        shotsAgainst: 6,
        possessionFor: 62,
      }),
    ];

    const result = computeMetaAnalytics(matches);

    expect(result.summary.totalLogged).toBe(3);
    expect(result.summary.pendingMatches).toBe(2);
    expect(result.summary.completedMatches).toBe(1);
    expect(result.summary.wins).toBe(1);
    expect(result.summary.winRate).toBe(100);
    expect(result.summary.avgGoalsFor).toBe(3);
    expect(result.summary.avgGoalsAgainst).toBe(1);
    expect(result.matchups).toHaveLength(1);
  });

  it("3. Computes exact win, draw, loss rates, goal averages, shots, and possession", () => {
    const matches: AnalyticsMatchRecord[] = [
      // Win
      makeMatch({
        goalsFor: 3,
        goalsAgainst: 0,
        shotsFor: 15,
        shotsAgainst: 4,
        possessionFor: 60,
      }),
      // Draw
      makeMatch({
        goalsFor: 1,
        goalsAgainst: 1,
        shotsFor: 9,
        shotsAgainst: 8,
        possessionFor: 50,
      }),
      // Loss (missing optional shots/possession)
      makeMatch({
        goalsFor: 0,
        goalsAgainst: 2,
        shotsFor: null,
        shotsAgainst: null,
        possessionFor: null,
      }),
      // Win
      makeMatch({
        goalsFor: 2,
        goalsAgainst: 1,
        shotsFor: 12,
        shotsAgainst: 6,
        possessionFor: 55,
      }),
    ];

    const result = computeMetaAnalytics(matches);

    expect(result.summary.completedMatches).toBe(4);
    expect(result.summary.wins).toBe(2);
    expect(result.summary.draws).toBe(1);
    expect(result.summary.losses).toBe(1);
    expect(result.summary.winRate).toBe(50);
    expect(result.summary.drawRate).toBe(25);
    expect(result.summary.lossRate).toBe(25);
    expect(result.summary.goalsForTotal).toBe(6);
    expect(result.summary.goalsAgainstTotal).toBe(4);
    expect(result.summary.goalDifference).toBe(2);
    expect(result.summary.avgGoalsFor).toBe(1.5);
    expect(result.summary.avgGoalsAgainst).toBe(1);
    // Shots & possession averages ignore null records (3 valid games)
    expect(result.summary.avgShotsFor).toBe(12);
    expect(result.summary.avgShotsAgainst).toBe(6);
    expect(result.summary.avgPossessionFor).toBe(55);
  });

  it("4. Groups matchups cleanly and assigns Baixa (<3), Média (3-5), and Alta (>=6) confidence", () => {
    expect(getConfidenceLevel(1)).toBe("Baixa");
    expect(getConfidenceLevel(2)).toBe("Baixa");
    expect(getConfidenceLevel(3)).toBe("Média");
    expect(getConfidenceLevel(5)).toBe("Média");
    expect(getConfidenceLevel(6)).toBe("Alta");
    expect(getConfidenceLevel(10)).toBe("Alta");

    const matches: AnalyticsMatchRecord[] = [
      // 6 games: 4-3-3B Pelas Alas vs 4-3-3A Pelas Alas -> Alta
      ...Array.from({ length: 6 }, () =>
        makeMatch({
          usedFormation: "4-3-3B",
          usedStyle: "Pelas Alas",
          opponentFormation: "4-3-3A",
          opponentStyle: "Pelas Alas",
          goalsFor: 2,
          goalsAgainst: 0,
        })
      ),
      // 3 games: 4-5-1 Remate de Longe vs 4-3-3A Pelas Alas -> Média
      ...Array.from({ length: 3 }, () =>
        makeMatch({
          usedFormation: "4-5-1",
          usedStyle: "Remate de Longe",
          opponentFormation: "4-3-3A",
          opponentStyle: "Pelas Alas",
          goalsFor: 1,
          goalsAgainst: 1,
        })
      ),
      // 2 games: 5-3-1-1 Contra-ataque vs 4-2-3-1 Remate de Longe -> Baixa
      ...Array.from({ length: 2 }, () =>
        makeMatch({
          usedFormation: "5-3-1-1",
          usedStyle: "Contra-ataque",
          opponentFormation: "4-2-3-1",
          opponentStyle: "Remate de Longe",
          goalsFor: 1,
          goalsAgainst: 0,
        })
      ),
    ];

    const result = computeMetaAnalytics(matches);

    expect(result.matchups).toHaveLength(3);
    const alta = result.matchups.find((m) => m.usedFormation === "4-3-3B");
    const media = result.matchups.find((m) => m.usedFormation === "4-5-1");
    const baixa = result.matchups.find((m) => m.usedFormation === "5-3-1-1");

    expect(alta?.confidence).toBe("Alta");
    expect(media?.confidence).toBe("Média");
    expect(baixa?.confidence).toBe("Baixa");
  });

  it("5. Identifies Hot Meta Tactics (>= 2 games, highest win rate) and Low Performance Alerts (< 40% wins)", () => {
    const matches: AnalyticsMatchRecord[] = [
      // Hot #1: 3/3 wins (100%)
      makeMatch({
        usedFormation: "3-4-3B",
        usedStyle: "Pelas Alas",
        opponentFormation: "5-3-1-1",
        opponentStyle: "Contra-ataque",
        goalsFor: 3,
        goalsAgainst: 0,
      }),
      makeMatch({
        usedFormation: "3-4-3B",
        usedStyle: "Pelas Alas",
        opponentFormation: "5-3-1-1",
        opponentStyle: "Contra-ataque",
        goalsFor: 2,
        goalsAgainst: 1,
      }),
      makeMatch({
        usedFormation: "3-4-3B",
        usedStyle: "Pelas Alas",
        opponentFormation: "5-3-1-1",
        opponentStyle: "Contra-ataque",
        goalsFor: 4,
        goalsAgainst: 0,
      }),
      // Single-game 100% win should NOT qualify as Hot Meta (< 2 games)
      makeMatch({
        usedFormation: "4-4-2B",
        usedStyle: "Jogo de Passes",
        opponentFormation: "4-3-3B",
        opponentStyle: "Pelas Alas",
        goalsFor: 1,
        goalsAgainst: 0,
      }),
      // Low performance alert: 1/3 wins (33.3% < 40%)
      makeMatch({
        usedFormation: "4-5-1",
        usedStyle: "Remate de Longe",
        opponentFormation: "4-4-2A",
        opponentStyle: "Jogo de Passes",
        goalsFor: 0,
        goalsAgainst: 2,
      }),
      makeMatch({
        usedFormation: "4-5-1",
        usedStyle: "Remate de Longe",
        opponentFormation: "4-4-2A",
        opponentStyle: "Jogo de Passes",
        goalsFor: 1,
        goalsAgainst: 1,
      }),
      makeMatch({
        usedFormation: "4-5-1",
        usedStyle: "Remate de Longe",
        opponentFormation: "4-4-2A",
        opponentStyle: "Jogo de Passes",
        goalsFor: 1,
        goalsAgainst: 0,
      }),
    ];

    const result = computeMetaAnalytics(matches);

    expect(result.hotTactics).toHaveLength(1);
    expect(result.hotTactics[0]?.usedFormation).toBe("3-4-3B");
    expect(result.hotTactics[0]?.winRate).toBe(100);

    expect(result.lowPerformanceAlerts).toHaveLength(1);
    expect(result.lowPerformanceAlerts[0]?.usedFormation).toBe("4-5-1");
    expect(result.lowPerformanceAlerts[0]?.winRate).toBe(33.3);
  });

  it("6. Filters matches accurately by slotId, opponentFormation, and venue (Casa/Fora)", () => {
    const matches: AnalyticsMatchRecord[] = [
      makeMatch({
        id: "1",
        slotId: "s1",
        opponentFormation: "4-3-3A",
        isHome: true,
      }),
      makeMatch({
        id: "2",
        slotId: "s1",
        opponentFormation: "4-3-3A",
        isHome: false,
      }),
      makeMatch({
        id: "3",
        slotId: "s2",
        opponentFormation: "5-3-1-1",
        isHome: true,
      }),
    ];

    expect(filterMatchesForMeta(matches, { slotId: "s1" })).toHaveLength(2);
    expect(
      filterMatchesForMeta(matches, { opponentFormation: "4-3-3A", venue: "away" })
    ).toHaveLength(1);
    expect(
      filterMatchesForMeta(matches, { venue: "home" }).map((m) => m.id)
    ).toEqual(["1", "3"]);
  });

  it("7. Generates calibration suggestions comparing real results against tactics-matrix.json", () => {
    const matches: AnalyticsMatchRecord[] = [
      // Against 4-3-3A, matrix recommends 4-3-3B Pelas Alas or 4-5-1 Remate de Longe.
      // User achieves 100% (2/2) with 4-4-2B Jogo de Passes -> should trigger "upgrade"
      makeMatch({
        opponentFormation: "4-3-3A",
        usedFormation: "4-4-2B",
        usedStyle: "Jogo de Passes",
        goalsFor: 3,
        goalsAgainst: 0,
      }),
      makeMatch({
        opponentFormation: "4-3-3A",
        usedFormation: "4-4-2B",
        usedStyle: "Jogo de Passes",
        goalsFor: 2,
        goalsAgainst: 0,
      }),
      // Against 4-4-2B, matrix favorable is 4-3-3A Pelas Alas; 0/2 wins -> should trigger "warning"
      makeMatch({
        opponentFormation: "4-4-2B",
        usedFormation: "4-3-3A",
        usedStyle: "Pelas Alas",
        goalsFor: 0,
        goalsAgainst: 2,
      }),
      makeMatch({
        opponentFormation: "4-4-2B",
        usedFormation: "4-3-3A",
        usedStyle: "Pelas Alas",
        goalsFor: 1,
        goalsAgainst: 2,
      }),
    ];

    const result = computeMetaAnalytics(matches);

    const upgrade = result.calibrationSuggestions.find(
      (s) => s.opponentFormation === "4-3-3A"
    );
    const warning = result.calibrationSuggestions.find(
      (s) => s.opponentFormation === "4-4-2B"
    );

    expect(upgrade?.status).toBe("upgrade");
    expect(upgrade?.observedTactic).toBe("4-4-2B · Jogo de Passes");
    expect(warning?.status).toBe("warning");
    expect(warning?.observedWinRate).toBe(0);
  });

  it("8. Computes extra Meta stats (shot accuracy average and Human vs Bot win rates)", () => {
    const matches: AnalyticsMatchRecord[] = [
      makeMatch({
        goalsFor: 2,
        goalsAgainst: 1,
        shotAccuracyFor: 25,
        isHumanOpponent: true,
      }),
      makeMatch({
        goalsFor: 0,
        goalsAgainst: 1,
        shotAccuracyFor: 15,
        isHumanOpponent: true,
      }),
      makeMatch({
        goalsFor: 4,
        goalsAgainst: 0,
        shotAccuracyFor: 35,
        isHumanOpponent: false,
      }),
    ];

    const extra = computeExtraMetaStats(matches);
    expect(extra.avgShotAccuracyFor).toBe(25);
    expect(extra.humanMatches).toBe(2);
    expect(extra.humanWinRate).toBe(50);
    expect(extra.botMatches).toBe(1);
    expect(extra.botWinRate).toBe(100);
  });

  it("9. Learning Loop uses Heuristic badge below 3 games and Validated badge at >= 3 completed games (ignoring PENDING)", () => {
    const baseRec = calculateCounterTactic({
      opponentFormation: "4-3-3A",
      opponentStyle: "Pelas Alas",
      venue: "Fora",
      opponentStadiumLevel: 1,
      squadStrength: "Inferior",
      refereeSeverity: "Amarelo",
      opponentTrainingCamp: false,
    });
    // Primary is 4-5-1 · Remate de Longe
    const twoGamesAndPending: AnalyticsMatchRecord[] = [
      makeMatch({
        opponentFormation: "4-3-3A",
        strengthDiff: "Inferior",
        isHome: false,
        usedFormation: "4-5-1",
        usedStyle: "Remate de Longe",
        goalsFor: 2,
        goalsAgainst: 0,
      }),
      makeMatch({
        opponentFormation: "4-3-3A",
        strengthDiff: "Inferior",
        isHome: false,
        usedFormation: "4-5-1",
        usedStyle: "Remate de Longe",
        goalsFor: 1,
        goalsAgainst: 0,
      }),
      makeMatch({
        status: "PENDING",
        opponentFormation: "4-3-3A",
        strengthDiff: "Inferior",
        isHome: false,
        usedFormation: "4-5-1",
        usedStyle: "Remate de Longe",
        goalsFor: null,
        goalsAgainst: null,
      }),
    ];

    const smallSample = evaluateLearningLoop(
      twoGamesAndPending,
      { opponentFormation: "4-3-3A", squadStrength: "Inferior", isHome: false },
      baseRec
    );
    expect(smallSample.provenance.primary.isValidated).toBe(false);
    expect(smallSample.provenance.primary.badgeText).toBe(
      "Heurística Meta 2026/27"
    );
    expect(smallSample.promotedFrom).toBeNull();

    // Add 3rd completed game -> Validated!
    const threeGames: AnalyticsMatchRecord[] = [
      ...twoGamesAndPending,
      makeMatch({
        opponentFormation: "4-3-3A",
        strengthDiff: "Inferior",
        isHome: false,
        usedFormation: "4-5-1",
        usedStyle: "Remate de Longe",
        goalsFor: 1,
        goalsAgainst: 1,
      }),
    ];
    const validated = evaluateLearningLoop(
      threeGames,
      { opponentFormation: "4-3-3A", squadStrength: "Inferior", isHome: false },
      baseRec
    );
    expect(validated.provenance.primary.isValidated).toBe(true);
    expect(validated.provenance.primary.badgeText).toContain(
      "Validado no teu Log (2V-1E-0D · 2.33 PPG)"
    );
  });

  it("10. Learning Loop auto-promotes alternative with >= 3 games and >= +0.4 PPG over Primary", () => {
    const baseRec = calculateCounterTactic({
      opponentFormation: "4-3-3A",
      opponentStyle: "Pelas Alas",
      venue: "Fora",
      opponentStadiumLevel: 1,
      squadStrength: "Inferior",
      refereeSeverity: "Amarelo",
      opponentTrainingCamp: false,
    });
    // Primary = 4-5-1 Remate de Longe, Conservative = 5-3-1-1 Contra-ataque
    const matches: AnalyticsMatchRecord[] = [
      // Primary: 3 games -> 1V 0E 2D = 1.00 PPG
      makeMatch({ opponentFormation: "4-3-3A", strengthDiff: "Inferior", isHome: false, usedFormation: "4-5-1", usedStyle: "Remate de Longe", goalsFor: 1, goalsAgainst: 0 }),
      makeMatch({ opponentFormation: "4-3-3A", strengthDiff: "Inferior", isHome: false, usedFormation: "4-5-1", usedStyle: "Remate de Longe", goalsFor: 0, goalsAgainst: 2 }),
      makeMatch({ opponentFormation: "4-3-3A", strengthDiff: "Inferior", isHome: false, usedFormation: "4-5-1", usedStyle: "Remate de Longe", goalsFor: 0, goalsAgainst: 1 }),
      // Conservative (5-3-1-1 Contra-ataque): 3 games -> 2V 1E 0D = 2.33 PPG (+1.33 >= 0.4!)
      makeMatch({ opponentFormation: "4-3-3A", strengthDiff: "Inferior", isHome: false, usedFormation: "5-3-1-1", usedStyle: "Contra-ataque", goalsFor: 2, goalsAgainst: 0 }),
      makeMatch({ opponentFormation: "4-3-3A", strengthDiff: "Inferior", isHome: false, usedFormation: "5-3-1-1", usedStyle: "Contra-ataque", goalsFor: 1, goalsAgainst: 0 }),
      makeMatch({ opponentFormation: "4-3-3A", strengthDiff: "Inferior", isHome: false, usedFormation: "5-3-1-1", usedStyle: "Contra-ataque", goalsFor: 1, goalsAgainst: 1 }),
    ];

    const loop = evaluateLearningLoop(
      matches,
      { opponentFormation: "4-3-3A", squadStrength: "Inferior", isHome: false },
      baseRec
    );

    expect(loop.promotedFrom).toBe("conservative");
    expect(loop.effectiveRecommendation.primary.formation).toBe("5-3-1-1");
    expect(loop.provenance.primary.isPromoted).toBe(true);
    expect(loop.provenance.primary.badgeText).toContain("Promovido pelo teu Log");
    expect(loop.originalPrimaryLabel).toBe("4-5-1 · Remate de Longe");
    expect(loop.effectiveRecommendation.conservative.formation).toBe("4-5-1");
  });

  it("11. Computes Real Effectiveness Summary with top formations by PPG and critical matchups", () => {
    const matches: AnalyticsMatchRecord[] = [
      makeMatch({ opponentFormation: "4-3-3A", usedFormation: "5-3-1-1", usedStyle: "Contra-ataque", goalsFor: 2, goalsAgainst: 0 }),
      makeMatch({ opponentFormation: "4-3-3A", usedFormation: "5-3-1-1", usedStyle: "Contra-ataque", goalsFor: 1, goalsAgainst: 0 }),
      makeMatch({ opponentFormation: "4-4-2B", usedFormation: "4-3-3A", usedStyle: "Pelas Alas", goalsFor: 0, goalsAgainst: 2 }),
      makeMatch({ opponentFormation: "4-4-2B", usedFormation: "4-3-3A", usedStyle: "Pelas Alas", goalsFor: 1, goalsAgainst: 1 }),
    ];

    const summary = computeRealEffectivenessSummary(matches);
    expect(summary.totalCompleted).toBe(4);
    expect(summary.topFormations[0]?.usedFormation).toBe("5-3-1-1");
    expect(summary.topFormations[0]?.ppg).toBe(3);
    expect(summary.criticalMatchups).toHaveLength(1);
    expect(summary.criticalMatchups[0]?.opponentFormation).toBe("4-4-2B");
    expect(summary.criticalMatchups[0]?.ppg).toBe(0.5);
  });
});
