import { describe, expect, it } from "vitest";
import {
  calculateTrainingCutoff,
  compareCandidateFormations,
  computeRecommendedSpecialists,
  optimizeLineupForFormation,
  validateForwardsSupportRule,
  type OptimizerPlayer,
} from "@/lib/squad-optimizer";
import {
  inferSectorFromPosition,
  parseSquadTextLines,
  type SquadPosition,
} from "@/lib/squad-validation";

function makePlayer(
  id: string,
  name: string,
  position: SquadPosition,
  attack: number,
  defense: number,
  overall: number,
  age: number,
  extra: Partial<OptimizerPlayer> = {}
): OptimizerPlayer {
  return {
    id,
    name,
    position,
    sector: inferSectorFromPosition(position),
    attack,
    defense,
    overall,
    age,
    condition: 100,
    isListed: false,
    isTraining: false,
    isSuspended: false,
    isInjured: false,
    nationality: "Itália",
    ...extra,
  };
}

function buildMixedSquad(): OptimizerPlayer[] {
  return [
    // GKs
    makePlayer("gk1", "Caprile", "GR", 10, 81, 81, 25, { nationality: "Itália" }),
    makePlayer("gk2", "Radunovic", "GR", 8, 67, 67, 29, { nationality: "Sérvia" }),
    // Defenders
    makePlayer("d1", "van Dijk", "DC", 7, 91, 91, 35, { nationality: "Países Baixos" }),
    makePlayer("d2", "J. Rodríguez", "DC", 12, 78, 78, 21, { nationality: "Itália" }),
    makePlayer("d3", "M. Nunes", "DD", 45, 88, 88, 28, { nationality: "Portugal" }),
    makePlayer("d4", "M. Llorente", "DE", 40, 83, 83, 31, { nationality: "Espanha" }),
    makePlayer("d5", "Kofler", "DC", 10, 74, 74, 21, { nationality: "Itália" }),
    makePlayer("d6", "Zé Pedro", "DC", 11, 72, 72, 27, { nationality: "Portugal" }),
    // Midfielders (Strong MCO + 2 MCs, weaker MCD -> favors 4-3-3A!)
    makePlayer("m1", "Olmo", "MCO", 89, 85, 87, 28, { nationality: "Espanha" }),
    makePlayer("m2", "Adopo", "MC", 76, 78, 77, 26, { nationality: "Itália" }),
    makePlayer("m3", "Fazzini", "MC", 75, 73, 74, 23, { nationality: "Itália" }),
    makePlayer("m4", "Romano", "MCD", 70, 73, 72, 20, { nationality: "Itália" }),
    makePlayer("m5", "Massolin", "MCO", 74, 72, 73, 22, { nationality: "Itália" }),
    makePlayer("m6", "Liteta", "MC", 71, 72, 72, 20, { nationality: "Itália" }),
    // Forwards (EE + PL + ED -> 11/11 greens in 4-3-3A!)
    makePlayer("a1", "Torres", "PL", 86, 8, 86, 26, { nationality: "Espanha", isListed: true }),
    makePlayer("a2", "Fadera", "EE", 76, 24, 76, 25, { nationality: "Itália" }),
    makePlayer("a3", "Politano", "ED", 82, 26, 82, 30, { nationality: "Itália" }),
    makePlayer("a4", "Paul Mendy", "PL", 76, 18, 76, 19, { nationality: "França" }),
    makePlayer("a5", "Kevin Carlos", "PL", 73, 10, 73, 25, { nationality: "Espanha" }),
    makePlayer("a6", "Felici", "EE", 71, 22, 71, 24, { nationality: "Itália" }),
    // Suspended / Injured (must NEVER be picked)
    makePlayer("s1", "Suspended Star", "DC", 20, 99, 99, 28, { isSuspended: true }),
    makePlayer("i1", "Injured Star", "PL", 99, 40, 99, 26, { isInjured: true }),
  ];
}

describe("OSM Squad Optimizer, Specialists, DEF > 20 & Cutoff Clock (v1.7.0)", () => {
  it("1. Compares 4-3-3A vs 4-3-3B accurately, rewards natural green fits, penalizes adaptations, excludes suspended/injured and calculates Nationality Bonus 6+", () => {
    const squad = buildMixedSquad();

    const comparison = compareCandidateFormations(
      squad,
      ["4-3-3A", "4-3-3B", "4-5-1"],
      { excludeListed: false, excludeTraining: false }
    );

    const a433 = comparison.candidates.find((c) => c.formation === "4-3-3A")!;
    const b433 = comparison.candidates.find((c) => c.formation === "4-3-3B")!;

    // 4-3-3A puts Olmo (MCO 87) in green MCO + Adopo & Fazzini in green MC -> 11/11 green!
    expect(a433.greenCount).toBe(11);
    expect(a433.totalStarters).toBe(11);
    expect(a433.bench).toHaveLength(7);
    expect(a433.benchComplete).toBe(true);
    // Suspended/Injured stars are strictly excluded
    expect(a433.starters.some((s) => s.player.id === "s1" || s.player.id === "i1")).toBe(false);

    // 4-3-3B either adapts Olmo (-4 at MC) or uses Romano 72 at MCD -> strictly lower effective rating than 4-3-3A
    expect(a433.effectiveAvgRating).toBeGreaterThan(b433.effectiveAvgRating);
    expect(comparison.recommendedFormation).toBe("4-3-3A");

    // Nationality Bonus 6+: Caprile, J. Rodríguez, Adopo, Fazzini, Fadera, Politano = 6 Italians -> ACTIVE!
    expect(a433.nationalityBonus.active).toBe(true);
    expect(a433.nationalityBonus.dominantNationality).toBe("Itália");
    expect(a433.nationalityBonus.count).toBeGreaterThanOrEqual(6);

    // Excluding listed players removes Torres (isListed: true) and selects Paul Mendy at PL
    const withoutListed = optimizeLineupForFormation(squad, "4-3-3A", {
      excludeListed: true,
    });
    expect(withoutListed.listedInLineupCount).toBe(0);
    expect(
      withoutListed.starters.some((s) => s.player.name === "Torres")
    ).toBe(false);
    expect(
      withoutListed.starters.some((s) => s.player.name === "Paul Mendy")
    ).toBe(true);
  });

  it("2. Generates recommended specialists enforcing max 2 roles per player, avoiding listed Captain, and warning on listed specialists", () => {
    const squad = buildMixedSquad();
    const lineup = optimizeLineupForFormation(squad, "4-3-3A", {
      excludeListed: false,
    });

    const spec = computeRecommendedSpecialists(lineup.starters);
    expect(spec.captain?.player.name).toBe("van Dijk"); // 35y, 91 OVR, non-listed
    expect(spec.penalties?.player.name).toBe("Torres"); // 86 ATT PL (listed!)
    expect(spec.freeKicks?.player.name).toBe("Olmo"); // 87 OVR MCO
    expect(spec.corners).not.toBeNull();

    // Strictly max 2 roles per player
    for (const count of Object.values(spec.rolesByPlayerId)) {
      expect(count).toBeLessThanOrEqual(2);
    }

    // Must warn because Torres (Penalties) is listed
    expect(spec.warnings.some((w) => w.includes("Torres"))).toBe(true);

    // Even if a single superstar dominates all stats, max 2 roles constraint prevents assigning 3+ roles
    const superstarSquad: OptimizerPlayer[] = [
      makePlayer("s1", "Superstar", "MCO", 99, 99, 99, 36, { isListed: false }),
      makePlayer("s2", "Wingman", "MC", 80, 80, 80, 25),
      makePlayer("s3", "Striker", "PL", 78, 20, 78, 24),
    ];
    const cappedSpec = computeRecommendedSpecialists(superstarSquad);
    expect(cappedSpec.rolesByPlayerId["s1"]).toBeLessThanOrEqual(2);
  });

  it("3. Validates real DEF > 20 rule for forwards in both VALID and WARNING scenarios", () => {
    const validForwards: OptimizerPlayer[] = [
      makePlayer("f1", "Fadera", "EE", 76, 24, 76, 25),
      makePlayer("f2", "Politano", "ED", 82, 26, 82, 30),
      makePlayer("f3", "Firmino", "PL", 84, 32, 84, 31),
    ];
    const validRes = validateForwardsSupportRule(validForwards);
    expect(validRes.status).toBe("VALID");
    expect(validRes.failingForwards).toHaveLength(0);
    expect(validRes.message).toContain("DEF > 20 confirmado");

    const mixedForwards: OptimizerPlayer[] = [
      makePlayer("f1", "Fadera", "EE", 76, 24, 76, 25),
      makePlayer("f2", "Torres", "PL", 86, 8, 86, 26),
      makePlayer("f3", "Kevin Carlos", "PL", 73, 10, 73, 25),
    ];
    const warnRes = validateForwardsSupportRule(mixedForwards);
    expect(warnRes.status).toBe("WARNING");
    expect(warnRes.failingForwards.map((f) => f.name)).toEqual([
      "Torres",
      "Kevin Carlos",
    ]);
    expect(warnRes.message).toContain("Torres (DEF 8)");
    expect(warnRes.message).toContain("Atacar Apenas");
  });

  it("4. Calculates Training Cutoff Clock accurately across 8h & 4h modes, before/after cutoff and midnight rollover", () => {
    // 16:35 kickoff in NORMAL_8H -> cutoff at 08:35
    const before8h = calculateTrainingCutoff({
      simulationTime: "16:35",
      matchDate: new Date(2026, 11, 25, 0, 0, 0),
      eventMode: "NORMAL_8H",
      now: new Date(2026, 11, 25, 7, 0, 0),
    });
    expect(before8h?.cutoffTimeFormatted).toBe("08:35");
    expect(before8h?.status).toBe("OPEN_FOR_STARTERS");
    expect(before8h?.remainingUntilCutoffFormatted).toBe("01:35:00");

    // At 10:00 -> CLOSED in 8h mode (cut off at 08:35), but OPEN in 4h Event mode (cut off at 12:35)!
    const after8h = calculateTrainingCutoff({
      simulationTime: "16:35",
      matchDate: new Date(2026, 11, 25, 0, 0, 0),
      eventMode: "NORMAL_8H",
      now: new Date(2026, 11, 25, 10, 0, 0),
    });
    expect(after8h?.status).toBe("RESERVES_ONLY");

    const open4h = calculateTrainingCutoff({
      simulationTime: "16:35",
      matchDate: new Date(2026, 11, 25, 0, 0, 0),
      eventMode: "EVENT_4H",
      now: new Date(2026, 11, 25, 10, 0, 0),
    });
    expect(open4h?.cutoffTimeFormatted).toBe("12:35");
    expect(open4h?.status).toBe("OPEN_FOR_STARTERS");
    expect(open4h?.remainingUntilCutoffFormatted).toBe("02:35:00");

    // Midnight rollover: kickoff at 01:00 tomorrow in 8h mode -> cutoff at 17:00 today!
    const rolloverOpen = calculateTrainingCutoff({
      simulationTime: "01:00",
      eventMode: "NORMAL_8H",
      now: new Date(2026, 11, 24, 15, 30, 0),
    });
    expect(rolloverOpen?.kickoffTimeFormatted).toBe("01:00");
    expect(rolloverOpen?.cutoffTimeFormatted).toBe("17:00");
    expect(rolloverOpen?.status).toBe("OPEN_FOR_STARTERS");
    expect(rolloverOpen?.remainingUntilCutoffFormatted).toBe("01:30:00");

    const rolloverClosed = calculateTrainingCutoff({
      simulationTime: "01:00",
      eventMode: "NORMAL_8H",
      now: new Date(2026, 11, 24, 22, 0, 0),
    });
    expect(rolloverClosed?.cutoffTimeFormatted).toBe("17:00");
    expect(rolloverClosed?.status).toBe("RESERVES_ONLY");
  });

  it("5. Parses pasted squad text lines including headers and international position aliases", () => {
    const raw = `
      Nome | Pos | Ata | Def | OVR | Idade | Nacionalidade
      Olmo | CAM | 89 | 85 | 87 | 28 | Espanha
      van Dijk | CB | 7 | 91 | 91 | 35 | Países Baixos
      Torres | ST | 86 | 8 | 86 | 26 | Espanha
    `;
    const parsed = parseSquadTextLines(raw);
    expect(parsed.errors).toHaveLength(0);
    expect(parsed.players).toHaveLength(3);
    expect(parsed.players[0]).toMatchObject({
      name: "Olmo",
      position: "MCO",
      sector: "MED",
      overall: 87,
    });
    expect(parsed.players[1]?.position).toBe("DC");
    expect(parsed.players[2]?.position).toBe("PL");
  });
});
