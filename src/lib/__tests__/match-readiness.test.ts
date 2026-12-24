import { describe, expect, it } from "vitest";
import {
  evaluateMatchReadiness,
  MATCH_READINESS_ITEMS,
  READINESS_URGENT_WINDOW_MINUTES,
} from "@/lib/match-readiness";

describe("OSM Matchday Readiness Checklist", () => {
  it("1. Counts completed items (0/4, 2/4, 4/4) and lists missing items accurately", () => {
    const empty = evaluateMatchReadiness({});
    expect(empty.completedCount).toBe(0);
    expect(empty.totalCount).toBe(MATCH_READINESS_ITEMS.length);
    expect(empty.isReady).toBe(false);
    expect(empty.missingItems).toHaveLength(4);

    const partial = evaluateMatchReadiness({
      prepLineupReady: true,
      prepSpecialistsReady: true,
      prepNoListedStarters: false,
      prepSpySent: false,
    });
    expect(partial.completedCount).toBe(2);
    expect(partial.isReady).toBe(false);
    expect(partial.missingItems.map((i) => i.key)).toEqual([
      "prepNoListedStarters",
      "prepSpySent",
    ]);

    const ready = evaluateMatchReadiness({
      prepLineupReady: true,
      prepNoListedStarters: true,
      prepSpecialistsReady: true,
      prepSpySent: true,
    });
    expect(ready.completedCount).toBe(4);
    expect(ready.isReady).toBe(true);
    expect(ready.missingItems).toHaveLength(0);
  });

  it("2. Triggers urgent window highlight inside the last 2h30 (150 min) before kickoff when incomplete", () => {
    // 14:35 -> 16:35 kickoff = 120 min <= 150 -> urgent!
    const twoHoursBefore = new Date(2026, 11, 24, 14, 35, 0);
    const urgent = evaluateMatchReadiness(
      { prepLineupReady: true },
      "16:35",
      twoHoursBefore
    );
    expect(urgent.minutesUntilKickoff).toBe(120);
    expect(urgent.isUrgentWindow).toBe(true);
    expect(READINESS_URGENT_WINDOW_MINUTES).toBe(150);

    // 13:00 -> 16:35 kickoff = 215 min > 150 -> not urgent yet
    const early = evaluateMatchReadiness(
      { prepLineupReady: true },
      "16:35",
      new Date(2026, 11, 24, 13, 0, 0)
    );
    expect(early.minutesUntilKickoff).toBe(215);
    expect(early.isUrgentWindow).toBe(false);

    // 4/4 ready even 30 min before kickoff -> NOT urgent
    const readyLate = evaluateMatchReadiness(
      {
        prepLineupReady: true,
        prepNoListedStarters: true,
        prepSpecialistsReady: true,
        prepSpySent: true,
      },
      "16:35",
      new Date(2026, 11, 24, 16, 5, 0)
    );
    expect(readyLate.isReady).toBe(true);
    expect(readyLate.isUrgentWindow).toBe(false);
  });

  it("3. Handles midnight rollover accurately for late-night kickoffs", () => {
    // 23:30 -> 01:00 next day = 90 min -> urgent!
    const lateNight = new Date(2026, 11, 24, 23, 30, 0);
    const res = evaluateMatchReadiness({}, "01:00", lateNight);
    expect(res.minutesUntilKickoff).toBe(90);
    expect(res.isUrgentWindow).toBe(true);
  });

  it("4. Tracks optional Nationality Bonus (6+) without penalizing the 4 mandatory readiness checks", () => {
    const readyWithoutBonus = evaluateMatchReadiness(
      {
        prepLineupReady: true,
        prepNoListedStarters: true,
        prepSpecialistsReady: true,
        prepSpySent: true,
        prepNationalityBonus: false,
      },
      "16:35",
      new Date(2026, 11, 24, 15, 30, 0)
    );
    expect(readyWithoutBonus.completedCount).toBe(4);
    expect(readyWithoutBonus.isReady).toBe(true);
    expect(readyWithoutBonus.isUrgentWindow).toBe(false);
    expect(readyWithoutBonus.hasNationalityBonus).toBe(false);

    const incompleteWithBonus = evaluateMatchReadiness(
      {
        prepLineupReady: true,
        prepNationalityBonus: true,
      },
      "16:35",
      new Date(2026, 11, 24, 15, 30, 0)
    );
    expect(incompleteWithBonus.completedCount).toBe(1);
    expect(incompleteWithBonus.isReady).toBe(false);
    expect(incompleteWithBonus.hasNationalityBonus).toBe(true);
  });
});
