import type { Formation } from "@/lib/tactics-types";
import {
  inferSectorFromPosition,
  type SquadPosition,
  type SquadSector,
} from "@/lib/squad-validation";
import { resolveMatchKickoffTime } from "@/lib/match-readiness";
import {
  getDurationMinutesForMode,
  type TrainingEventMode,
} from "@/lib/training-engine";

export interface OptimizerPlayer {
  id: string;
  name: string;
  position: SquadPosition;
  sector: SquadSector;
  attack: number;
  defense: number;
  overall: number;
  age: number;
  condition: number;
  isListed: boolean;
  isTraining: boolean;
  isSuspended: boolean;
  isInjured: boolean;
  nationality: string | null;
}

export type PositionFitKind =
  | "GREEN"
  | "ADAPTED_SECTOR"
  | "OUT_OF_SECTOR"
  | "EMERGENCY";

export interface AssignedStarter {
  slotIndex: number;
  targetPosition: SquadPosition;
  targetSector: SquadSector;
  player: OptimizerPlayer;
  fit: PositionFitKind;
  positionPenalty: number;
  conditionPenalty: number;
  effectiveRating: number;
}

export interface BenchSlotAssignment {
  benchRole: SquadSector;
  player: OptimizerPlayer;
}

export interface NationalityBonusSummary {
  active: boolean;
  dominantNationality: string | null;
  count: number;
  missingForBonus: number;
}

export interface LineupOptimizationOptions {
  excludeListed?: boolean;
  excludeTraining?: boolean;
}

export interface OptimizedFormationLineup {
  formation: Formation;
  starters: AssignedStarter[];
  bench: BenchSlotAssignment[];
  effectiveAvgRating: number;
  rawAvgRating: number;
  greenCount: number;
  totalStarters: number;
  adaptedCount: number;
  outOfSectorCount: number;
  listedInLineupCount: number;
  trainingInLineupCount: number;
  nationalityBonus: NationalityBonusSummary;
  eligibleCount: number;
  benchComplete: boolean;
}

export interface FormationComparisonResult {
  candidates: OptimizedFormationLineup[];
  recommendedFormation: Formation | null;
}

export const FORMATION_SLOT_TEMPLATES: Record<
  Formation,
  readonly SquadPosition[]
> = {
  "4-3-3A": ["GR", "DE", "DC", "DC", "DD", "MC", "MCO", "MC", "EE", "PL", "ED"],
  "4-3-3B": ["GR", "DE", "DC", "DC", "DD", "MC", "MCD", "MC", "EE", "PL", "ED"],
  "4-4-2A": ["GR", "DE", "DC", "DC", "DD", "ME", "MC", "MC", "MD", "PL", "PL"],
  "4-4-2B": ["GR", "DE", "DC", "DC", "DD", "MCD", "ME", "MD", "MCO", "PL", "PL"],
  "4-5-1": ["GR", "DE", "DC", "DC", "DD", "ME", "MC", "MCD", "MC", "MD", "PL"],
  "4-2-3-1": [
    "GR",
    "DE",
    "DC",
    "DC",
    "DD",
    "MCD",
    "MCD",
    "ME",
    "MCO",
    "MD",
    "PL",
  ],
  "5-4-1A": ["GR", "DE", "DC", "DC", "DC", "DD", "ME", "MC", "MC", "MD", "PL"],
  "5-4-1B": [
    "GR",
    "DE",
    "DC",
    "DC",
    "DC",
    "DD",
    "MCD",
    "ME",
    "MD",
    "MCO",
    "PL",
  ],
  "5-3-1-1": [
    "GR",
    "DE",
    "DC",
    "DC",
    "DC",
    "DD",
    "MC",
    "MCD",
    "MC",
    "MCO",
    "PL",
  ],
  "5-2-3A": [
    "GR",
    "DE",
    "DC",
    "DC",
    "DC",
    "DD",
    "MC",
    "MC",
    "EE",
    "PL",
    "ED",
  ],
  "5-2-3B": [
    "GR",
    "DE",
    "DC",
    "DC",
    "DC",
    "DD",
    "MCD",
    "MCO",
    "EE",
    "PL",
    "ED",
  ],
  "5-3-2": ["GR", "DE", "DC", "DC", "DC", "DD", "MC", "MCD", "MC", "PL", "PL"],
  "3-4-3A": ["GR", "DC", "DC", "DC", "ME", "MCD", "MCO", "MD", "EE", "PL", "ED"],
  "3-4-3B": ["GR", "DC", "DC", "DC", "ME", "MC", "MC", "MD", "EE", "PL", "ED"],
  "3-3-2-2": [
    "GR",
    "DC",
    "DC",
    "DC",
    "ME",
    "MCD",
    "MD",
    "MCO",
    "MCO",
    "PL",
    "PL",
  ],
  "6-3-1": [
    "GR",
    "DE",
    "DC",
    "DC",
    "DC",
    "DC",
    "DD",
    "MC",
    "MCD",
    "MC",
    "PL",
  ],
  "6-3-1A": [
    "GR",
    "DE",
    "DC",
    "DC",
    "DC",
    "DC",
    "DD",
    "MC",
    "MCD",
    "MC",
    "PL",
  ],
};

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function getFormationVariantSuggestions(
  formation: Formation
): Formation[] {
  const pairMap: Partial<Record<Formation, Formation[]>> = {
    "4-3-3A": ["4-3-3A", "4-3-3B", "4-5-1"],
    "4-3-3B": ["4-3-3B", "4-3-3A", "4-5-1"],
    "4-4-2A": ["4-4-2A", "4-4-2B", "4-3-3A"],
    "4-4-2B": ["4-4-2B", "4-4-2A", "4-2-3-1"],
    "4-5-1": ["4-5-1", "4-2-3-1", "5-3-1-1"],
    "4-2-3-1": ["4-2-3-1", "4-5-1", "5-2-3A"],
    "3-4-3A": ["3-4-3A", "3-4-3B", "4-3-3A"],
    "3-4-3B": ["3-4-3B", "3-4-3A", "4-3-3B"],
    "5-2-3A": ["5-2-3A", "5-2-3B", "5-3-2"],
    "5-2-3B": ["5-2-3B", "5-2-3A", "5-3-2"],
    "5-4-1A": ["5-4-1A", "5-4-1B", "5-3-1-1"],
    "5-4-1B": ["5-4-1B", "5-4-1A", "5-3-1-1"],
  };
  return pairMap[formation] ?? [formation, "4-3-3A", "4-5-1"];
}

export function evaluatePlayerPositionFit(
  player: OptimizerPlayer,
  targetPosition: SquadPosition
): {
  fit: PositionFitKind;
  positionPenalty: number;
  conditionPenalty: number;
  effectiveRating: number;
} {
  const targetSector = inferSectorFromPosition(targetPosition);
  const playerSector = player.sector;

  let fit: PositionFitKind;
  let positionPenalty: number;

  if (player.position === targetPosition) {
    fit = "GREEN";
    positionPenalty = 0;
  } else if (targetSector === "GR" || playerSector === "GR") {
    fit = "EMERGENCY";
    positionPenalty = 35;
  } else if (playerSector === targetSector) {
    fit = "ADAPTED_SECTOR";
    // Realistic OSM same-sector adaptation penalty
    if (
      (player.position === "MC" &&
        (targetPosition === "MCD" ||
          targetPosition === "MCO" ||
          targetPosition === "ME" ||
          targetPosition === "MD")) ||
      ((player.position === "MCD" || player.position === "MCO") &&
        targetPosition === "MC")
    ) {
      positionPenalty = 4;
    } else if (
      (player.position === "EE" && targetPosition === "ED") ||
      (player.position === "ED" && targetPosition === "EE") ||
      (player.position === "ME" && targetPosition === "MD") ||
      (player.position === "MD" && targetPosition === "ME") ||
      (player.position === "DE" && targetPosition === "DD") ||
      (player.position === "DD" && targetPosition === "DE")
    ) {
      positionPenalty = 4;
    } else if (
      (player.position === "PL" &&
        (targetPosition === "EE" || targetPosition === "ED")) ||
      ((player.position === "EE" || player.position === "ED") &&
        targetPosition === "PL")
    ) {
      positionPenalty = 6;
    } else {
      positionPenalty = 5;
    }
  } else {
    fit = "OUT_OF_SECTOR";
    positionPenalty = 14;
  }

  const safeCondition = Math.max(0, Math.min(100, player.condition));
  const conditionPenalty =
    safeCondition < 80 ? round1((80 - safeCondition) * 0.15) : 0;

  const effectiveRating = Math.max(
    1,
    round1(player.overall - positionPenalty - conditionPenalty)
  );

  return { fit, positionPenalty, conditionPenalty, effectiveRating };
}

/**
 * Exact Hungarian (Kuhn-Munkres) algorithm for rectangular cost matrices (n rows <= m cols).
 * Returns column index assigned to each row [0..n-1].
 */
function solveMinCostAssignment(costMatrix: number[][]): number[] {
  const n = costMatrix.length;
  const m = costMatrix[0]?.length ?? 0;
  if (n === 0 || m === 0) return [];

  const u = new Array<number>(n + 1).fill(0);
  const v = new Array<number>(m + 1).fill(0);
  const p = new Array<number>(m + 1).fill(0);
  const way = new Array<number>(m + 1).fill(0);

  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Array<number>(m + 1).fill(Number.POSITIVE_INFINITY);
    const used = new Array<boolean>(m + 1).fill(false);

    do {
      used[j0] = true;
      const i0 = p[j0]!;
      let delta = Number.POSITIVE_INFINITY;
      let j1 = 0;
      const row = costMatrix[i0 - 1]!;

      for (let j = 1; j <= m; j++) {
        if (!used[j]) {
          const cur = row[j - 1]! - u[i0]! - v[j]!;
          if (cur < minv[j]!) {
            minv[j] = cur;
            way[j] = j0;
          }
          if (minv[j]! < delta) {
            delta = minv[j]!;
            j1 = j;
          }
        }
      }

      for (let j = 0; j <= m; j++) {
        if (used[j]) {
          u[p[j]!] = u[p[j]!]! + delta;
          v[j] = v[j]! - delta;
        } else {
          minv[j] = minv[j]! - delta;
        }
      }
      j0 = j1;
    } while (p[j0]! !== 0);

    do {
      const j1 = way[j0]!;
      p[j0] = p[j1]!;
      j0 = j1;
    } while (j0 !== 0);
  }

  const assignment = new Array<number>(n).fill(-1);
  for (let j = 1; j <= m; j++) {
    const rowIdx = p[j]!;
    if (rowIdx > 0) {
      assignment[rowIdx - 1] = j - 1;
    }
  }
  return assignment;
}

export function computeNationalityBonus(
  starters: readonly OptimizerPlayer[]
): NationalityBonusSummary {
  const counts = new Map<string, { display: string; count: number }>();

  for (const player of starters) {
    const raw = player.nationality?.trim();
    if (!raw) continue;
    const key = raw.toLowerCase();
    const prev = counts.get(key);
    if (prev) {
      prev.count += 1;
    } else {
      counts.set(key, { display: raw, count: 1 });
    }
  }

  let dominantNationality: string | null = null;
  let maxCount = 0;
  for (const entry of counts.values()) {
    if (entry.count > maxCount) {
      maxCount = entry.count;
      dominantNationality = entry.display;
    }
  }

  return {
    active: maxCount >= 6,
    dominantNationality,
    count: maxCount,
    missingForBonus: Math.max(0, 6 - maxCount),
  };
}

export function optimizeLineupForFormation(
  players: readonly OptimizerPlayer[],
  formation: Formation,
  options: LineupOptimizationOptions = {}
): OptimizedFormationLineup {
  const slots = FORMATION_SLOT_TEMPLATES[formation];
  const eligible = players.filter((p) => {
    if (p.isSuspended || p.isInjured) return false;
    if (options.excludeListed && p.isListed) return false;
    if (options.excludeTraining && p.isTraining) return false;
    return true;
  });

  const nSlots = slots.length;
  const nCols = Math.max(nSlots, eligible.length);
  const MAX_WEIGHT = 500;
  const DUMMY_COST = 10_000;

  const costMatrix: number[][] = [];
  for (let i = 0; i < nSlots; i++) {
    const targetPos = slots[i]!;
    const row: number[] = [];
    for (let j = 0; j < nCols; j++) {
      const player = eligible[j];
      if (!player) {
        row.push(DUMMY_COST);
      } else {
        const fitEval = evaluatePlayerPositionFit(player, targetPos);
        // Tiny tie-breaker (+0.05) in favor of exact green position & non-listed players
        const tieBreak =
          (fitEval.fit === "GREEN" ? 0.05 : 0) + (!player.isListed ? 0.01 : 0);
        row.push(MAX_WEIGHT - (fitEval.effectiveRating + tieBreak));
      }
    }
    costMatrix.push(row);
  }

  const assignment = solveMinCostAssignment(costMatrix);
  const starters: AssignedStarter[] = [];
  const usedIds = new Set<string>();

  for (let i = 0; i < nSlots; i++) {
    const colIdx = assignment[i] ?? -1;
    const player = colIdx >= 0 ? eligible[colIdx] : undefined;
    if (!player) continue;

    const targetPos = slots[i]!;
    const fitEval = evaluatePlayerPositionFit(player, targetPos);
    usedIds.add(player.id);
    starters.push({
      slotIndex: i,
      targetPosition: targetPos,
      targetSector: inferSectorFromPosition(targetPos),
      player,
      fit: fitEval.fit,
      positionPenalty: fitEval.positionPenalty,
      conditionPenalty: fitEval.conditionPenalty,
      effectiveRating: fitEval.effectiveRating,
    });
  }

  // Select 7 bench players: 1 GR, 2 DEF, 2 MED, 2 ATA
  const remaining = eligible
    .filter((p) => !usedIds.has(p.id))
    .sort((a, b) => {
      if (b.overall !== a.overall) return b.overall - a.overall;
      return b.condition - a.condition;
    });

  const benchQuotas: Array<{ sector: SquadSector; count: number }> = [
    { sector: "GR", count: 1 },
    { sector: "DEF", count: 2 },
    { sector: "MED", count: 2 },
    { sector: "ATA", count: 2 },
  ];

  const bench: BenchSlotAssignment[] = [];
  const benchUsedIds = new Set<string>();

  for (const quota of benchQuotas) {
    let taken = 0;
    for (const p of remaining) {
      if (taken >= quota.count) break;
      if (benchUsedIds.has(p.id)) continue;
      if (p.sector === quota.sector) {
        bench.push({ benchRole: quota.sector, player: p });
        benchUsedIds.add(p.id);
        taken += 1;
      }
    }
  }

  // Top up bench up to 7 if any sector had fewer reserves available
  if (bench.length < 7) {
    for (const p of remaining) {
      if (bench.length >= 7) break;
      if (benchUsedIds.has(p.id)) continue;
      bench.push({ benchRole: p.sector, player: p });
      benchUsedIds.add(p.id);
    }
  }

  const totalStarters = starters.length;
  const effectiveAvgRating =
    totalStarters > 0
      ? round1(
          starters.reduce((acc, s) => acc + s.effectiveRating, 0) /
            totalStarters
        )
      : 0;
  const rawAvgRating =
    totalStarters > 0
      ? round1(
          starters.reduce((acc, s) => acc + s.player.overall, 0) / totalStarters
        )
      : 0;

  const greenCount = starters.filter((s) => s.fit === "GREEN").length;
  const adaptedCount = starters.filter(
    (s) => s.fit === "ADAPTED_SECTOR"
  ).length;
  const outOfSectorCount = starters.filter(
    (s) => s.fit === "OUT_OF_SECTOR" || s.fit === "EMERGENCY"
  ).length;
  const listedInLineupCount = starters.filter((s) => s.player.isListed).length;
  const trainingInLineupCount = starters.filter(
    (s) => s.player.isTraining
  ).length;

  const nationalityBonus = computeNationalityBonus(
    starters.map((s) => s.player)
  );

  return {
    formation,
    starters,
    bench,
    effectiveAvgRating,
    rawAvgRating,
    greenCount,
    totalStarters,
    adaptedCount,
    outOfSectorCount,
    listedInLineupCount,
    trainingInLineupCount,
    nationalityBonus,
    eligibleCount: eligible.length,
    benchComplete: bench.length >= 7,
  };
}

export function compareCandidateFormations(
  players: readonly OptimizerPlayer[],
  formations: readonly Formation[],
  options: LineupOptimizationOptions = {}
): FormationComparisonResult {
  const uniqueFormations = Array.from(new Set(formations));
  const candidates = uniqueFormations.map((f) =>
    optimizeLineupForFormation(players, f, options)
  );

  const sorted = [...candidates].sort((a, b) => {
    if (b.effectiveAvgRating !== a.effectiveAvgRating) {
      return b.effectiveAvgRating - a.effectiveAvgRating;
    }
    if (b.greenCount !== a.greenCount) {
      return b.greenCount - a.greenCount;
    }
    return b.rawAvgRating - a.rawAvgRating;
  });

  return {
    candidates,
    recommendedFormation:
      sorted[0] && sorted[0].totalStarters > 0 ? sorted[0].formation : null,
  };
}

export interface SpecialistAssignment {
  role: "captain" | "penalties" | "freeKicks" | "corners";
  label: string;
  player: OptimizerPlayer;
  reason: string;
}

export interface SpecialistsRecommendation {
  captain: SpecialistAssignment | null;
  penalties: SpecialistAssignment | null;
  freeKicks: SpecialistAssignment | null;
  corners: SpecialistAssignment | null;
  rolesByPlayerId: Record<string, number>;
  warnings: string[];
}

export function computeRecommendedSpecialists(
  startersInput: readonly (AssignedStarter | OptimizerPlayer)[]
): SpecialistsRecommendation {
  const starters: OptimizerPlayer[] = startersInput.map((item) =>
    "player" in item ? item.player : item
  );

  if (starters.length === 0) {
    return {
      captain: null,
      penalties: null,
      freeKicks: null,
      corners: null,
      rolesByPlayerId: {},
      warnings: [],
    };
  }

  const rolesByPlayerId: Record<string, number> = {};
  const warnings: string[] = [];

  const getRoleCount = (id: string) => rolesByPlayerId[id] ?? 0;
  const assignRole = (id: string) => {
    rolesByPlayerId[id] = getRoleCount(id) + 1;
  };

  // 1. Captain: oldest/most experienced among top-OVR starters, avoiding isListed if possible
  const nonListedStarters = starters.filter((p) => !p.isListed);
  const captainPool =
    nonListedStarters.length > 0 ? nonListedStarters : starters;
  const captainPlayer = [...captainPool].sort((a, b) => {
    const scoreA = a.age * 2.2 + a.overall * 1.4;
    const scoreB = b.age * 2.2 + b.overall * 1.4;
    if (scoreB !== scoreA) return scoreB - scoreA;
    if (b.age !== a.age) return b.age - a.age;
    return b.overall - a.overall;
  })[0]!;
  assignRole(captainPlayer.id);
  const captain: SpecialistAssignment = {
    role: "captain",
    label: "Capitão",
    player: captainPlayer,
    reason: `${captainPlayer.age}a · ${captainPlayer.overall} OVR (experiência + liderança)`,
  };
  if (captainPlayer.isListed) {
    warnings.push(
      `Capitão recomendado (${captainPlayer.name}) está marcado como Listado para venda.`
    );
  }

  // 2. Penalties: highest Attack (preference PL/EE/ED/MCO), respecting max 2 roles
  const penaltyPosBonus = (pos: SquadPosition) =>
    pos === "PL"
      ? 8
      : pos === "EE" || pos === "ED"
        ? 5
        : pos === "MCO"
          ? 2
          : pos === "GR"
            ? -50
            : 0;

  const penaltyPool = starters.filter((p) => getRoleCount(p.id) < 2);
  const penaltyPlayer = [...(penaltyPool.length > 0 ? penaltyPool : starters)].sort(
    (a, b) => {
      const scoreA = a.attack + penaltyPosBonus(a.position) + a.overall * 0.15;
      const scoreB = b.attack + penaltyPosBonus(b.position) + b.overall * 0.15;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return b.attack - a.attack;
    }
  )[0]!;
  assignRole(penaltyPlayer.id);
  const penalties: SpecialistAssignment = {
    role: "penalties",
    label: "Grandes Penalidades",
    player: penaltyPlayer,
    reason: `ATA ${penaltyPlayer.attack} · ${penaltyPlayer.position}`,
  };
  if (penaltyPlayer.isListed) {
    warnings.push(
      `Marcador de Penáltis (${penaltyPlayer.name}) está listado — prepara substituto caso venda antes do jogo.`
    );
  }

  // 3. Free Kicks: creative Attack/OVR balance (preference MCO/MC/EE/ED), max 2 roles
  const fkPosBonus = (pos: SquadPosition) =>
    pos === "MCO"
      ? 6
      : pos === "MC" || pos === "ME" || pos === "MD"
        ? 4
        : pos === "EE" || pos === "ED"
          ? 3
          : pos === "PL"
            ? 1
            : pos === "GR"
              ? -50
              : 0;

  const fkPool = starters.filter((p) => getRoleCount(p.id) < 2);
  const fkPlayer = [...(fkPool.length > 0 ? fkPool : starters)].sort((a, b) => {
    const spreadPenaltyA = getRoleCount(a.id) > 0 ? 1.5 : 0;
    const spreadPenaltyB = getRoleCount(b.id) > 0 ? 1.5 : 0;
    const scoreA =
      a.attack * 0.55 +
      a.overall * 0.45 +
      fkPosBonus(a.position) -
      spreadPenaltyA;
    const scoreB =
      b.attack * 0.55 +
      b.overall * 0.45 +
      fkPosBonus(b.position) -
      spreadPenaltyB;
    if (scoreB !== scoreA) return scoreB - scoreA;
    return b.overall - a.overall;
  })[0]!;
  assignRole(fkPlayer.id);
  const freeKicks: SpecialistAssignment = {
    role: "freeKicks",
    label: "Livres",
    player: fkPlayer,
    reason: `OVR ${fkPlayer.overall} · ATA ${fkPlayer.attack} (${fkPlayer.position})`,
  };
  if (fkPlayer.isListed && fkPlayer.id !== penaltyPlayer.id) {
    warnings.push(
      `Marcador de Livres (${fkPlayer.name}) está listado para venda.`
    );
  }

  // 4. Corners: best midfielder/winger available respecting max 2 roles
  const cornerPosBonus = (pos: SquadPosition) =>
    pos === "MCO" || pos === "MC" || pos === "ME" || pos === "MD"
      ? 6
      : pos === "EE" || pos === "ED"
        ? 5
        : pos === "MCD"
          ? 3
          : pos === "DE" || pos === "DD"
            ? 1
            : pos === "GR"
              ? -50
              : -2;

  const cornerPool = starters.filter((p) => getRoleCount(p.id) < 2);
  const cornerPlayer = [...(cornerPool.length > 0 ? cornerPool : starters)].sort(
    (a, b) => {
      const spreadPenaltyA = getRoleCount(a.id) * 2;
      const spreadPenaltyB = getRoleCount(b.id) * 2;
      const scoreA =
        a.overall * 0.6 +
        a.attack * 0.4 +
        cornerPosBonus(a.position) -
        spreadPenaltyA;
      const scoreB =
        b.overall * 0.6 +
        b.attack * 0.4 +
        cornerPosBonus(b.position) -
        spreadPenaltyB;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return b.overall - a.overall;
    }
  )[0]!;
  assignRole(cornerPlayer.id);
  const corners: SpecialistAssignment = {
    role: "corners",
    label: "Cantos",
    player: cornerPlayer,
    reason: `OVR ${cornerPlayer.overall} · ${cornerPlayer.position}`,
  };
  if (
    cornerPlayer.isListed &&
    cornerPlayer.id !== penaltyPlayer.id &&
    cornerPlayer.id !== fkPlayer.id
  ) {
    warnings.push(
      `Marcador de Cantos (${cornerPlayer.name}) está listado para venda.`
    );
  }

  return {
    captain,
    penalties,
    freeKicks,
    corners,
    rolesByPlayerId,
    warnings,
  };
}

export type ForwardSupportStatus = "VALID" | "WARNING" | "NO_DATA";

export interface ForwardSupportValidationResult {
  status: ForwardSupportStatus;
  forwards: Array<{ name: string; position: SquadPosition; defense: number }>;
  failingForwards: Array<{
    name: string;
    position: SquadPosition;
    defense: number;
  }>;
  message: string;
}

export function validateForwardsSupportRule(
  forwardsInput: readonly (AssignedStarter | OptimizerPlayer)[]
): ForwardSupportValidationResult {
  const players: OptimizerPlayer[] = forwardsInput
    .map((item) => ("player" in item ? item.player : item))
    .filter((p) => p.sector === "ATA");

  if (players.length === 0) {
    return {
      status: "NO_DATA",
      forwards: [],
      failingForwards: [],
      message:
        "Sem avançados registados em /plantel para validar a regra DEF > 20.",
    };
  }

  const forwards = players.map((p) => ({
    name: p.name,
    position: p.position,
    defense: p.defense,
  }));

  const failingForwards = forwards.filter((f) => f.defense <= 20);

  if (failingForwards.length === 0) {
    const detail = forwards
      .map((f) => `${f.name} (DEF ${f.defense})`)
      .join(", ");
    return {
      status: "VALID",
      forwards,
      failingForwards: [],
      message: `DEF > 20 confirmado no XI (${detail}): "Apoiar Meio-Campo" validado.`,
    };
  }

  const failingText = failingForwards
    .map((f) => `${f.name} (DEF ${f.defense})`)
    .join(", ");
  return {
    status: "WARNING",
    forwards,
    failingForwards,
    message: `Avançado(s) com DEF ≤ 20 no XI: ${failingText} — manter Avançados em "Atacar Apenas".`,
  };
}

export type TrainingCutoffStatus = "OPEN_FOR_STARTERS" | "RESERVES_ONLY";

export interface TrainingCutoffResult {
  status: TrainingCutoffStatus;
  eventMode: TrainingEventMode;
  durationMinutes: number;
  kickoffAt: Date;
  cutoffAt: Date;
  kickoffTimeFormatted: string;
  cutoffTimeFormatted: string;
  msUntilCutoff: number;
  remainingUntilCutoffFormatted: string;
  summaryText: string;
}

function formatHHMM(date: Date): string {
  const h = String(date.getHours()).padStart(2, "0");
  const m = String(date.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

function formatDurationHHMMSS(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function calculateTrainingCutoff(params: {
  simulationTime: string;
  matchDate?: string | Date | null;
  eventMode: TrainingEventMode;
  now?: Date;
}): TrainingCutoffResult | null {
  const now = params.now ?? new Date();
  const durationMinutes = getDurationMinutesForMode(params.eventMode);

  let kickoffAt: Date | null = null;
  if (params.matchDate != null) {
    kickoffAt = resolveMatchKickoffTime(
      params.matchDate,
      params.simulationTime,
      now
    );
    // If the resolved pending match kickoff is already in the past, roll forward to next simulation time
    if (kickoffAt && kickoffAt.getTime() <= now.getTime()) {
      kickoffAt = null;
    }
  }

  if (!kickoffAt) {
    const parts = params.simulationTime.trim().split(":");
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
    const nextSim = new Date(now.getTime());
    nextSim.setHours(hours, minutes, 0, 0);
    if (nextSim.getTime() <= now.getTime()) {
      nextSim.setDate(nextSim.getDate() + 1);
    }
    kickoffAt = nextSim;
  }

  const cutoffAt = new Date(kickoffAt.getTime() - durationMinutes * 60_000);
  const msUntilCutoff = cutoffAt.getTime() - now.getTime();
  const status: TrainingCutoffStatus =
    msUntilCutoff > 0 ? "OPEN_FOR_STARTERS" : "RESERVES_ONLY";

  const kickoffTimeFormatted = formatHHMM(kickoffAt);
  const cutoffTimeFormatted = formatHHMM(cutoffAt);
  const remainingUntilCutoffFormatted = formatDurationHHMMSS(
    Math.max(0, msUntilCutoff)
  );
  const durationHours = Math.round(durationMinutes / 60);

  const summaryText =
    status === "OPEN_FOR_STARTERS"
      ? `Janela aberta a titulares até às ${cutoffTimeFormatted} (modo ${durationHours}h · jogo às ${kickoffTimeFormatted}).`
      : `Janela para os 18 da ficha fechou às ${cutoffTimeFormatted} (modo ${durationHours}h · jogo às ${kickoffTimeFormatted}) — usar apenas reservas fora da convocatória.`;

  return {
    status,
    eventMode: params.eventMode,
    durationMinutes,
    kickoffAt,
    cutoffAt,
    kickoffTimeFormatted,
    cutoffTimeFormatted,
    msUntilCutoff,
    remainingUntilCutoffFormatted,
    summaryText,
  };
}
