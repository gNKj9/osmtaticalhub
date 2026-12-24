import { describe, expect, it } from "vitest";
import {
  extractOpponentRatingsFromNotes,
  findNextPendingMatchForSlot,
  mapPendingMatchToTacticsContext,
} from "@/lib/pending-match-context";
import type { MatchLogDTO } from "@/lib/match-validation";

function makeMatchDto(overrides: Partial<MatchLogDTO> = {}): MatchLogDTO {
  return {
    id: overrides.id ?? "m-1",
    slotId: overrides.slotId ?? "slot-1",
    createdAt: "2026-12-24T12:00:00Z",
    matchDate: overrides.matchDate ?? "2026-12-24T16:35:00Z",
    opponentName: overrides.opponentName ?? "Bologna",
    opponentFormation: overrides.opponentFormation ?? "4-3-3A",
    opponentStyle: overrides.opponentStyle ?? "Pelas Alas",
    isHome: overrides.isHome ?? false,
    stadiumLevel: overrides.stadiumLevel ?? 1,
    strengthDiff: overrides.strengthDiff ?? "Muito Inferior",
    refereeColor: overrides.refereeColor ?? "Amarelo",
    opponentCamp: overrides.opponentCamp ?? false,
    isHumanOpponent: overrides.isHumanOpponent ?? true,
    usedFormation: overrides.usedFormation ?? "4-5-1",
    usedStyle: overrides.usedStyle ?? "Remate de Longe",
    usedMarking: "Zona",
    usedOffside: false,
    usedAggression: "Agressivo",
    sliderPressing: 28,
    sliderStyle: 13,
    sliderTempo: 43,
    usedCamp: false,
    sourcePreset: "principal",
    status: overrides.status ?? "PENDING",
    goalsFor: null,
    goalsAgainst: null,
    shotsFor: null,
    shotsAgainst: null,
    possessionFor: null,
    notes:
      overrides.notes !== undefined
        ? overrides.notes
        : "Jornada 1 · Bologna 90 OVR (GR 92 · DEF 91 · MÉD 84 · ATA 94) · Espião: 4-3-3A Pelas Alas",
  };
}

describe("Pending Match Auto-Loader for /contra-taticas", () => {
  it("1. Finds the earliest PENDING match for the active slot and ignores COMPLETED or other slots", () => {
    const matches: MatchLogDTO[] = [
      makeMatchDto({ id: "done", slotId: "slot-1", status: "COMPLETED", matchDate: "2026-12-23T16:35:00Z" }),
      makeMatchDto({ id: "later", slotId: "slot-1", status: "PENDING", opponentName: "Frosinone", matchDate: "2026-12-25T16:35:00Z" }),
      makeMatchDto({ id: "next", slotId: "slot-1", status: "PENDING", opponentName: "Bologna", matchDate: "2026-12-24T16:35:00Z" }),
      makeMatchDto({ id: "other-slot", slotId: "slot-2", status: "PENDING", opponentName: "Inter", matchDate: "2026-12-24T14:00:00Z" }),
    ];

    expect(findNextPendingMatchForSlot(matches, "slot-1")?.id).toBe("next");
    expect(findNextPendingMatchForSlot(matches, "slot-2")?.id).toBe("other-slot");
    expect(findNextPendingMatchForSlot(matches, "slot-3")).toBeNull();
  });

  it("2. Extracts opponent OVR and sector ratings (GR/DEF/MÉD/ATA) from structured match notes", () => {
    const parsed = extractOpponentRatingsFromNotes(
      "Jornada 1 · Bologna 90 OVR (GR 92 · DEF 91 · MÉD 84 · ATA 94) · Espião OK"
    );
    expect(parsed).toEqual({
      overall: 90,
      gk: 92,
      def: 91,
      mid: 84,
      att: 94,
    });

    const altFormat = extractOpponentRatingsFromNotes("Nota Rival: 87 · GR 80 · MED 79");
    expect(altFormat.overall).toBe(87);
    expect(altFormat.gk).toBe(80);
    expect(altFormat.mid).toBe(79);
    expect(altFormat.def).toBeNull();

    expect(extractOpponentRatingsFromNotes(null)).toEqual({
      overall: null,
      gk: null,
      def: null,
      mid: null,
      att: null,
    });
  });

  it("3. Maps a PENDING match and active slot into complete /contra-taticas state", () => {
    const match = makeMatchDto();
    const ctx = mapPendingMatchToTacticsContext(match, {
      overallRating: 80,
      squadValue: 133,
      simulationTime: "16:35",
    });

    expect(ctx.opponentName).toBe("Bologna");
    expect(ctx.simulationTime).toBe("16:35");
    expect(ctx.input).toEqual({
      opponentFormation: "4-3-3A",
      opponentStyle: "Pelas Alas",
      venue: "Fora",
      opponentStadiumLevel: 1,
      squadStrength: "Muito Inferior",
      refereeSeverity: "Amarelo",
      opponentTrainingCamp: false,
    });
    expect(ctx.comparator).toEqual({
      ownRating: "80",
      oppRating: "90",
      ownValue: "133",
      oppValue: "",
      oppGk: "92",
      oppDef: "91",
      oppMid: "84",
      oppAtt: "94",
    });
  });
});
