import { describe, expect, it } from "vitest";
import {
  evaluateSessionState,
  evaluateSimulationWindow,
  formatDurationHMS,
  getDurationMinutesForMode,
  getProgressionEfficiency,
  getTrainingGroundBonusLabel,
  isNearLevelUp,
  recommendRotationBySector,
  recommendUniversalCandidate,
  type QueueCandidateInput,
} from "@/lib/training-engine";
import { validateSingleSessionInput } from "@/lib/training-validation";

describe("OSM Training Engine (Zero Downtime, Safe Window & Rotation)", () => {
  it("1. Returns exact durations for all 3 event modes (8h, 4h, 2h)", () => {
    expect(getDurationMinutesForMode("NORMAL_8H")).toBe(480);
    expect(getDurationMinutesForMode("EVENT_4H")).toBe(240);
    expect(getDurationMinutesForMode("EVENT_2H")).toBe(120);
  });

  it("2. Evaluates RUNNING, ENDING_SOON, and IDLE_EXPIRED session states accurately", () => {
    const start = new Date("2026-12-23T10:00:00");
    const end = new Date("2026-12-23T14:00:00"); // 4h = 240m

    // Halfway through (2h left) -> RUNNING
    const running = evaluateSessionState(
      { startedAt: start, endsAt: end, durationMinutes: 240 },
      new Date("2026-12-23T12:00:00"),
      5
    );
    expect(running.runtimeState).toBe("RUNNING");
    expect(running.remainingFormatted).toBe("02:00:00");
    expect(running.progressPercent).toBe(50);

    // 4 minutes left (within 5m alertLeadMinutes) -> ENDING_SOON
    const endingSoon = evaluateSessionState(
      { startedAt: start, endsAt: end, durationMinutes: 240 },
      new Date("2026-12-23T13:56:00"),
      5
    );
    expect(endingSoon.runtimeState).toBe("ENDING_SOON");
    expect(endingSoon.remainingFormatted).toBe("00:04:00");
    expect(endingSoon.progressPercent).toBeGreaterThan(98);

    // Past endsAt -> IDLE_EXPIRED
    const expired = evaluateSessionState(
      { startedAt: start, endsAt: end, durationMinutes: 240 },
      new Date("2026-12-23T14:10:00"),
      5
    );
    expect(expired.runtimeState).toBe("IDLE_EXPIRED");
    expect(expired.remainingFormatted).toBe("00:00:00");
    expect(expired.progressPercent).toBe(100);
  });

  it("3. Calculates Safe Window accurately when plenty of time remains before simulation", () => {
    // Now = 10:00, Simulation = 20:00 (10h away), Cycle = 4h (240m) -> 2 full cycles, safeForStarters = true, lastSafe = 16:00
    const now = new Date(2026, 11, 23, 10, 0, 0);
    const window = evaluateSimulationWindow("20:00", 240, now);

    expect(window.safeForStarters).toBe(true);
    expect(window.fullCyclesRemaining).toBe(2);
    expect(window.countdownFormatted).toBe("10:00:00");
    expect(window.lastSafeStartFormatted).toBe("16:00");
  });

  it("4. Marks Safe Window as unsafe when cycle crosses simulation time", () => {
    // Now = 15:00, Simulation = 20:00 (5h away), Cycle = 8h (480m) -> crosses simulation!
    const now = new Date(2026, 11, 23, 15, 0, 0);
    const window = evaluateSimulationWindow("20:00", 480, now);

    expect(window.safeForStarters).toBe(false);
    expect(window.fullCyclesRemaining).toBe(0);
    expect(window.lastSafeStartFormatted).toBe("12:00");
  });

  it("5. Handles midnight rollover cleanly (both late night vs early morning and post-kickoff)", () => {
    // Case A: Now = 23:00, Simulation = 01:30 next day (2.5h away), Cycle = 4h -> unsafe, lastSafe = 21:30
    const lateNight = new Date(2026, 11, 23, 23, 0, 0);
    const midnightUnsafe = evaluateSimulationWindow("01:30", 240, lateNight);

    expect(midnightUnsafe.nextSimulationAt.getDate()).toBe(24);
    expect(midnightUnsafe.countdownFormatted).toBe("02:30:00");
    expect(midnightUnsafe.safeForStarters).toBe(false);
    expect(midnightUnsafe.lastSafeStartFormatted).toBe("21:30");

    // Case B: Now = 23:00, Simulation = 01:30 next day (2.5h away), Event 2h (120m) -> safe!
    const midnightSafe = evaluateSimulationWindow("01:30", 120, lateNight);
    expect(midnightSafe.safeForStarters).toBe(true);
    expect(midnightSafe.fullCyclesRemaining).toBe(1);
    expect(midnightSafe.lastSafeStartFormatted).toBe("23:30");

    // Case C: Now = 21:00, Simulation = 20:00 (rolls to tomorrow 20:00 -> 23h away), 8h cycle -> 2 full cycles, safe!
    const postGame = new Date(2026, 11, 23, 21, 0, 0);
    const nextDay = evaluateSimulationWindow("20:00", 480, postGame);
    expect(nextDay.nextSimulationAt.getDate()).toBe(24);
    expect(nextDay.safeForStarters).toBe(true);
    expect(nextDay.fullCyclesRemaining).toBe(2);
    expect(nextDay.countdownFormatted).toBe("23:00:00");
  });

  it("6. Classifies age progression efficiency into Máxima, Alta, Moderada, and Baixa", () => {
    expect(getProgressionEfficiency(19).tier).toBe("Máxima");
    expect(getProgressionEfficiency(21).tier).toBe("Máxima");
    expect(getProgressionEfficiency(22).tier).toBe("Alta");
    expect(getProgressionEfficiency(25).tier).toBe("Alta");
    expect(getProgressionEfficiency(27).tier).toBe("Moderada");
    expect(getProgressionEfficiency(31).tier).toBe("Baixa");
  });

  it("7. Recommends best rotation per sector and strictly filters starters when window is unsafe", () => {
    const queue: QueueCandidateInput[] = [
      // ATA: Priority 1 Starter (20y) + Priority 2 Bench (21y)
      {
        id: "q1",
        slotId: "s1",
        sector: "ATA",
        playerName: "Saka",
        playerAge: 20,
        overall: 88,
        isStarter: true,
        priority: 1,
      },
      {
        id: "q2",
        slotId: "s1",
        sector: "ATA",
        playerName: "Nwaneri",
        playerAge: 19,
        overall: 78,
        isStarter: false,
        priority: 2,
      },
      // MED: Only a Starter
      {
        id: "q3",
        slotId: "s1",
        sector: "MED",
        playerName: "Odegaard",
        playerAge: 24,
        overall: 89,
        isStarter: true,
        priority: 1,
      },
      // DEF: Two bench players with same priority -> younger wins
      {
        id: "q4",
        slotId: "s1",
        sector: "DEF",
        playerName: "Timber",
        playerAge: 24,
        overall: 83,
        isStarter: false,
        priority: 1,
      },
      {
        id: "q5",
        slotId: "s1",
        sector: "DEF",
        playerName: "Lewis-Skelly",
        playerAge: 18,
        overall: 76,
        isStarter: false,
        priority: 1,
      },
    ];

    // Safe window -> Priority 1 starter Saka is chosen for ATA, Odegaard for MED, youngest Lewis-Skelly for DEF, empty GR
    const safeRec = recommendRotationBySector(queue, true);
    expect(safeRec.ATA.candidate?.playerName).toBe("Saka");
    expect(safeRec.MED.candidate?.playerName).toBe("Odegaard");
    expect(safeRec.DEF.candidate?.playerName).toBe("Lewis-Skelly");
    expect(safeRec.GR.candidate).toBeNull();

    // Unsafe window -> Starters MUST be filtered out!
    const unsafeRec = recommendRotationBySector(queue, false);
    expect(unsafeRec.ATA.candidate?.playerName).toBe("Nwaneri");
    expect(unsafeRec.ATA.filteredStartersCount).toBe(1);
    expect(unsafeRec.MED.candidate).toBeNull();
    expect(unsafeRec.MED.filteredStartersCount).toBe(1);
    expect(unsafeRec.MED.reason).toContain("Janela insegura");
    expect(unsafeRec.DEF.candidate?.playerName).toBe("Lewis-Skelly");
  });

  it("8. Formats edge-case durations cleanly in HH:MM:SS", () => {
    expect(formatDurationHMS(-5000)).toBe("00:00:00");
    expect(formatDurationHMS(0)).toBe("00:00:00");
    expect(formatDurationHMS(3661_000)).toBe("01:01:01");
  });

  it("9. Detects near-level-up progressPct (>= 75%) and returns Training Ground bonus labels", () => {
    expect(isNearLevelUp(90)).toBe(true);
    expect(isNearLevelUp(75)).toBe(true);
    expect(isNearLevelUp(74)).toBe(false);
    expect(isNearLevelUp(1)).toBe(false);
    expect(isNearLevelUp(null)).toBe(false);
    expect(isNearLevelUp(undefined)).toBe(false);

    expect(getTrainingGroundBonusLabel(0)).toContain("Nv.0");
    expect(getTrainingGroundBonusLabel(1)).toContain("+25%");
    expect(getTrainingGroundBonusLabel(2)).toContain("+50%");
    expect(getTrainingGroundBonusLabel(3)).toContain("Máximo");
  });

  it("10. Recommends best free candidate for 5th Universal coach excluding active core players", () => {
    const queue: QueueCandidateInput[] = [
      { id: "q1", slotId: "s1", sector: "ATA", playerName: "Mendy", playerAge: 19, overall: 74, isStarter: false, priority: 1 },
      { id: "q2", slotId: "s1", sector: "MED", playerName: "Romano", playerAge: 20, overall: 78, isStarter: true, priority: 1 },
      { id: "q3", slotId: "s1", sector: "MED", playerName: "Liteta", playerAge: 20, overall: 72, isStarter: false, priority: 2 },
    ];

    const exclude = new Set(["Mendy"]);
    const safeRec = recommendUniversalCandidate(queue, true, exclude);
    expect(safeRec.candidate?.playerName).toBe("Romano");

    const unsafeRec = recommendUniversalCandidate(queue, false, exclude);
    expect(unsafeRec.candidate?.playerName).toBe("Liteta");
    expect(unsafeRec.filteredStartersCount).toBe(1);
  });

  it("11. Validates UNIVERSAL sector and optional progressPct (0–99) cleanly", () => {
    const valid = validateSingleSessionInput(
      {
        sector: "UNIVERSAL",
        playerName: "Alessandro Romano",
        playerAge: 20,
        overall: 78,
        isStarter: true,
        progressPct: 85,
        remainingMinutes: 348,
      },
      480
    );
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.data.sector).toBe("UNIVERSAL");
      expect(valid.data.progressPct).toBe(85);
    }

    const invalidPct = validateSingleSessionInput(
      {
        sector: "UNIVERSAL",
        playerName: "Alessandro Romano",
        playerAge: 20,
        overall: 78,
        progressPct: 105,
      },
      480
    );
    expect(invalidPct.ok).toBe(false);
  });
});
