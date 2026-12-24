import { describe, expect, it } from "vitest";
import {
  mapOsmRefereeSeverity,
  normalizeOsmFormation,
  parseOsmSnapshot,
  parseRemainingDurationMinutes,
  stripShirtPrefix,
} from "@/lib/snapshot-importer";

describe("OSM Snapshot Importer (Parser & Normalizer)", () => {
  it("1. Parses a complete Cagliari-style OSM snapshot including 5th Universal coach, 4/4 market, and next match", () => {
    const raw = {
      captured_at: "2026-12-24T02:25:00Z",
      club: {
        name: "Cagliari",
        league: "OSM SERIE A",
        objective: 14,
        squad_value_m: 124.0,
        club_funds_m: 3.4,
        sector_ratings: { gk: 80, def: 80, mid: 76, att: 80, overall: 79 },
        stadium: { pitch_level: 0, training_ground_level: 1 },
      },
      squad: [
        { name: "Torres", pos: "PL", sector: "ATA", age: 26, att: 85, def: 8, ovr: 46, statuses: ["Na Lista"] },
        { name: "Mendy", pos: "PL", sector: "ATA", age: 19, att: 74, def: 6, ovr: 40, statuses: ["Em Treino"] },
        { name: "Trepy", pos: "PL", sector: "ATA", age: 20, att: 70, def: 9, ovr: 39, statuses: [] },
        { name: "Romano", pos: "MCD", sector: "MED", age: 20, att: 75, def: 82, ovr: 78, statuses: ["Em Treino"] },
        { name: "Liteta", pos: "MC", sector: "MED", age: 20, att: 72, def: 73, ovr: 72, statuses: [] },
        { name: "M. Nunes", pos: "DD", sector: "DEF", age: 28, att: 46, def: 87, ovr: 66, statuses: ["Em Treino"] },
        { name: "J. Rodríguez", pos: "DC", sector: "DEF", age: 21, att: 10, def: 75, ovr: 42, statuses: [] },
        { name: "Caprile", pos: "GR", sector: "GR", age: 25, att: 0, def: 80, ovr: 40, statuses: ["Em Treino"] },
      ],
      active_trainings: [
        { coach: "Treinador universal (47h)", sector: "MED", player: "4 Alessandro Romano", pos: "MCD", age: 20, rating: 78, progress_pct: 1, remaining: "05h 47m 56s" },
        { coach: "Treinador de avançados", sector: "ATA", player: "31 Paul Mendy", pos: "PL", age: 19, rating: 74, progress_pct: 85, remaining: "01h 59m 09s" },
        { coach: "Treinador de médios", sector: "MED", player: "8 Michel Adopo", pos: "MC", age: 26, rating: 76, progress_pct: 90, remaining: "01h 59m 02s" },
        { coach: "Treinador de defesas", sector: "DEF", player: "Matheus Luiz Nunes", pos: "DD", age: 28, rating: 87, progress_pct: 73, remaining: "01h 59m 04s" },
        { coach: "Treinador de guarda-redes", sector: "GR", player: "1 Elia Caprile", pos: "GR", age: 25, rating: 80, progress_pct: 68, remaining: "01h 58m 54s" },
      ],
      transfer_listings: {
        slots_used: 4,
        slots_max: 4,
        players: [
          { name: "Torres", pos: "PL", age: 26, att: 85, def: 8, ovr: 46, base_value_m: 13.4, listed_price_m: 33.5, badges: ["NEW"] },
          { name: "Nzola", pos: "PL", age: 30, att: 75, def: 16, ovr: 45, base_value_m: 5.3, listed_price_m: 13.3, badges: [] },
          { name: "Winks", pos: "MCD", age: 30, att: 74, def: 77, ovr: 75, base_value_m: 4.9, listed_price_m: 12.3, badges: [] },
          { name: "Obert", pos: "DE", age: 24, att: 30, def: 76, ovr: 53, base_value_m: 4.6, listed_price_m: 10.8, badges: [] },
        ],
      },
      next_match: {
        matchday: 1,
        simulation_time: "16:35",
        venue: "Away",
        referee: { name: "Maria Sole Ferrieri Caputi", severity: "Médio" },
        opponent: {
          name: "Bologna",
          manager: "AfonsoMS2019",
          formation: "4-3-3 A",
          squad_value_m: 201.0,
          sector_ratings: { gk: 80, def: 90, mid: 79, att: 93, overall: 87 },
          star_player: { name: "Mbappé", rating: 102 },
          spy_report_sent: false,
          play_style: null,
          stadium_level: null,
          training_camp: null,
        },
      },
    };

    const parsed = parseOsmSnapshot(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.data.club.clubName).toBe("Cagliari");
    expect(parsed.data.club.objective).toBe("14º");
    expect(parsed.data.club.squadValue).toBe(124);
    expect(parsed.data.club.clubFunds).toBe(3.4);
    expect(parsed.data.club.overallRating).toBe(79);
    expect(parsed.data.club.simulationTime).toBe("16:35");
    expect(parsed.data.club.trainingGroundLevel).toBe(1);

    // 5 trainings including UNIVERSAL + shirt number stripped + progressPct preserved
    expect(parsed.data.activeTrainings).toHaveLength(5);
    const universal = parsed.data.activeTrainings.find((t) => t.sector === "UNIVERSAL");
    expect(universal?.playerName).toBe("Alessandro Romano");
    expect(universal?.progressPct).toBe(1);
    expect(universal?.remainingMinutes).toBe(348);
    expect(universal?.durationMinutes).toBe(480);

    const ata = parsed.data.activeTrainings.find((t) => t.sector === "ATA");
    expect(ata?.playerName).toBe("Paul Mendy");
    expect(ata?.progressPct).toBe(85);
    expect(ata?.remainingMinutes).toBe(119);

    // Rotation queue skips listed players (Torres) and picks youth
    expect(parsed.data.queue.some((q) => q.playerName === "Torres")).toBe(false);
    expect(parsed.data.queue.some((q) => q.playerName === "Mendy")).toBe(true);

    // 4/4 market listings
    expect(parsed.data.transfers).toHaveLength(4);
    expect(parsed.data.transfers[0]?.position).toBe("ATA");
    expect(parsed.data.transfers[0]?.overall).toBe(85);
    expect(parsed.data.transfers[0]?.notes).toContain("NEW");

    // Next match auto-calculated against Bologna
    expect(parsed.data.nextMatch).not.toBeNull();
    expect(parsed.data.nextMatch?.opponentName).toBe("Bologna");
    expect(parsed.data.nextMatch?.opponentFormation).toBe("4-3-3A");
    expect(parsed.data.nextMatch?.isHome).toBe(false);
    expect(parsed.data.nextMatch?.refereeColor).toBe("Amarelo");
    expect(parsed.data.nextMatch?.strengthDiff).toBe("Inferior");
    expect(parsed.data.nextMatch?.isHumanOpponent).toBe(true);
    expect(parsed.data.nextMatch?.usedFormation).toBe("4-5-1");
  });

  it("2. Parses OSM duration strings and strips shirt prefixes cleanly", () => {
    expect(parseRemainingDurationMinutes("05h 47m 56s")).toBe(348);
    expect(parseRemainingDurationMinutes("01h 59m 09s")).toBe(119);
    expect(parseRemainingDurationMinutes("45m")).toBe(45);
    expect(parseRemainingDurationMinutes("02:15:00")).toBe(135);
    expect(parseRemainingDurationMinutes("invalid")).toBeNull();

    expect(stripShirtPrefix("31 Paul Mendy")).toBe("Paul Mendy");
    expect(stripShirtPrefix("4 Alessandro Romano")).toBe("Alessandro Romano");
    expect(stripShirtPrefix("Matheus Luiz Nunes")).toBe("Matheus Luiz Nunes");
  });

  it("3. Normalizes OSM formations and maps all 5 PT referee severity labels", () => {
    expect(normalizeOsmFormation("4-3-3 A")).toBe("4-3-3A");
    expect(normalizeOsmFormation("4-4-2 B")).toBe("4-4-2B");
    expect(normalizeOsmFormation("5-3-1-1")).toBe("5-3-1-1");
    expect(normalizeOsmFormation("unknown")).toBe("4-3-3A");

    expect(mapOsmRefereeSeverity("Permissivo")).toBe("Verde");
    expect(mapOsmRefereeSeverity("Brando")).toBe("Azul");
    expect(mapOsmRefereeSeverity("Médio")).toBe("Amarelo");
    expect(mapOsmRefereeSeverity("Rigoroso")).toBe("Laranja");
    expect(mapOsmRefereeSeverity("Muito rigoroso")).toBe("Vermelho");
  });

  it("4. Rejects malformed or incomplete snapshot payloads with clear error messages", () => {
    expect(parseOsmSnapshot(null).ok).toBe(false);
    expect(parseOsmSnapshot({}).ok).toBe(false);
    expect(parseOsmSnapshot({ club: { name: "A", squad_value_m: 100 } }).ok).toBe(false);
    expect(parseOsmSnapshot({ club: { name: "Cagliari", squad_value_m: -5 } }).ok).toBe(false);
  });
});
