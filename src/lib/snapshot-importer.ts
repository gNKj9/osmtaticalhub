import {
  calculateCounterTactic,
  estimateSquadStrength,
} from "@/lib/tactics-engine";
import {
  OPPONENT_FORMATIONS,
  PLAY_STYLES,
  type Formation,
  type PlayStyle,
  type RefereeSeverity,
  type SquadStrength,
  type StadiumLevel,
} from "@/lib/tactics-types";
import type {
  TrainingSector,
  TrainingSessionSector,
} from "@/lib/training-engine";
import type { PlayerPosition } from "@/lib/transfer-validation";

export interface NormalizedSnapshotClub {
  clubName: string;
  league: string;
  objective: string;
  squadValue: number;
  simulationTime: string;
  clubFunds: number | null;
  overallRating: number | null;
  attRating: number | null;
  midRating: number | null;
  defRating: number | null;
  gkRating: number | null;
  pitchLevel: number;
  trainingGroundLevel: number;
}

export interface NormalizedSnapshotQueuePlayer {
  sector: TrainingSector;
  playerName: string;
  playerAge: number;
  overall: number;
  isStarter: boolean;
  priority: number;
}

export interface NormalizedSnapshotTraining {
  sector: TrainingSessionSector;
  playerName: string;
  playerAge: number;
  overall: number;
  isStarter: boolean;
  progressPct: number | null;
  remainingMinutes: number;
  durationMinutes: number;
}

export interface NormalizedSnapshotTransfer {
  playerName: string;
  position: PlayerPosition;
  age: number;
  overall: number;
  baseValue: number;
  buyPrice: number;
  listPrice: number;
  notes: string | null;
}

export interface NormalizedSnapshotNextMatch {
  opponentName: string;
  opponentFormation: Formation;
  opponentStyle: PlayStyle;
  isHome: boolean;
  stadiumLevel: StadiumLevel;
  strengthDiff: SquadStrength;
  refereeColor: RefereeSeverity;
  opponentCamp: boolean;
  isHumanOpponent: boolean;
  usedFormation: Formation;
  usedStyle: PlayStyle;
  usedMarking: "Zona" | "Homem";
  usedOffside: boolean;
  usedAggression: "Cuidadoso" | "Normal" | "Agressivo" | "Bruto";
  sliderPressing: number;
  sliderStyle: number;
  sliderTempo: number;
  notes: string | null;
}

export interface NormalizedOsmSnapshot {
  capturedAt: string | null;
  club: NormalizedSnapshotClub;
  queue: NormalizedSnapshotQueuePlayer[];
  activeTrainings: NormalizedSnapshotTraining[];
  transfers: NormalizedSnapshotTransfer[];
  nextMatch: NormalizedSnapshotNextMatch | null;
}

const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim().length > 0) {
    const n = Number(value.replace(",", "."));
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function toIntInRange(value: unknown, min: number, max: number): number | null {
  const n = toFiniteNumber(value);
  if (n === null) return null;
  const rounded = Math.round(n);
  if (rounded < min || rounded > max) return null;
  return rounded;
}

export function stripShirtPrefix(name: string): string {
  return name.replace(/^\s*\d+\s+/, "").trim().slice(0, 60);
}

export function parseRemainingDurationMinutes(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
    return Math.max(1, Math.round(raw));
  }
  if (typeof raw !== "string") return null;
  const text = raw.trim().toLowerCase();
  if (!text) return null;

  // Supports "05h 47m 56s", "01h 59m", "45m", "02:30:00"
  const hmsColon = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(text);
  if (hmsColon) {
    const h = Number(hmsColon[1] ?? 0);
    const m = Number(hmsColon[2] ?? 0);
    const s = Number(hmsColon[3] ?? 0);
    const total = h * 60 + m + (s >= 30 ? 1 : 0);
    return total > 0 ? total : 1;
  }

  const hMatch = /(\d+)\s*h/.exec(text);
  const mMatch = /(\d+)\s*m/.exec(text);
  const sMatch = /(\d+)\s*s/.exec(text);

  if (!hMatch && !mMatch && !sMatch) return null;

  const h = hMatch ? Number(hMatch[1]) : 0;
  const m = mMatch ? Number(mMatch[1]) : 0;
  const s = sMatch ? Number(sMatch[1]) : 0;
  const total = h * 60 + m + (s >= 30 ? 1 : 0);
  return total > 0 ? total : 1;
}

export function normalizeOsmFormation(raw: unknown): Formation {
  if (typeof raw !== "string") return "4-3-3A";
  const compact = raw.replace(/\s+/g, "").toUpperCase();
  for (const f of OPPONENT_FORMATIONS) {
    if (f.toUpperCase() === compact) {
      return f;
    }
  }
  return "4-3-3A";
}

export function mapOsmRefereeSeverity(raw: unknown): RefereeSeverity {
  if (typeof raw !== "string") return "Amarelo";
  const normalized = raw
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (normalized.includes("verde") || normalized.includes("permiss")) {
    return "Verde";
  }
  if (normalized.includes("azul") || normalized.includes("brando")) {
    return "Azul";
  }
  if (normalized.includes("muito rigor") || normalized.includes("vermelho")) {
    return "Vermelho";
  }
  if (normalized.includes("rigor") || normalized.includes("laranja")) {
    return "Laranja";
  }
  return "Amarelo";
}

export function mapPosToSector(
  pos: unknown,
  fallbackSector?: unknown
): TrainingSector {
  if (
    fallbackSector === "ATA" ||
    fallbackSector === "MED" ||
    fallbackSector === "DEF" ||
    fallbackSector === "GR"
  ) {
    return fallbackSector;
  }
  const p = typeof pos === "string" ? pos.trim().toUpperCase() : "";
  if (["GR", "GK"].includes(p)) return "GR";
  if (["DC", "DD", "DE", "CB", "RB", "LB", "DEF"].includes(p)) return "DEF";
  if (["MC", "MCD", "MCO", "ME", "MD", "CM", "CDM", "CAM", "MED"].includes(p)) {
    return "MED";
  }
  return "ATA";
}

function getPrimaryRating(
  sector: TrainingSector,
  att: number | null,
  def: number | null,
  ovr: number | null
): number {
  let picked: number | null = null;
  if (sector === "ATA") {
    picked = att ?? ovr;
  } else if (sector === "DEF" || sector === "GR") {
    picked = def ?? ovr;
  } else {
    picked = ovr ?? att ?? def;
  }
  if (picked === null) return 75;
  return Math.max(40, Math.min(140, Math.round(picked)));
}

function inferTrainingDurationMinutes(remainingMinutes: number): number {
  if (remainingMinutes > 240) return 480;
  if (remainingMinutes > 120) return 240;
  return 480;
}

export function parseOsmSnapshot(
  raw: unknown
):
  | { ok: true; data: NormalizedOsmSnapshot }
  | { ok: false; error: string } {
  if (!isRecord(raw)) {
    return {
      ok: false,
      error: "JSON inválido: o snapshot deve ser um objeto JSON.",
    };
  }

  const rawClub = raw.club;
  if (!isRecord(rawClub)) {
    return {
      ok: false,
      error: 'Campo obrigatório "club" em falta no snapshot JSON.',
    };
  }

  const clubName =
    typeof rawClub.name === "string" ? rawClub.name.trim().slice(0, 60) : "";
  if (clubName.length < 2) {
    return {
      ok: false,
      error: 'O nome do clube ("club.name") deve ter pelo menos 2 caracteres.',
    };
  }

  const league =
    typeof rawClub.league === "string" && rawClub.league.trim().length >= 2
      ? rawClub.league.trim().slice(0, 60)
      : "Liga OSM";

  const rawObjective = rawClub.objective;
  const objective =
    typeof rawObjective === "number" && Number.isInteger(rawObjective)
      ? `${rawObjective}º`
      : typeof rawObjective === "string" && rawObjective.trim().length > 0
        ? /^\d+$/.test(rawObjective.trim())
          ? `${rawObjective.trim()}º`
          : rawObjective.trim().slice(0, 24)
        : "1º";

  const squadValueNum = toFiniteNumber(rawClub.squad_value_m);
  if (squadValueNum === null || squadValueNum < 0) {
    return {
      ok: false,
      error: 'Valor do plantel ("club.squad_value_m") inválido.',
    };
  }
  const squadValue = Math.round(squadValueNum * 10) / 10;

  const clubFundsNum = toFiniteNumber(rawClub.club_funds_m);
  const clubFunds =
    clubFundsNum !== null && clubFundsNum >= 0
      ? Math.round(clubFundsNum * 10) / 10
      : null;

  const sectorRatings = isRecord(rawClub.sector_ratings)
    ? rawClub.sector_ratings
    : {};
  const overallRating = toIntInRange(sectorRatings.overall, 1, 150);
  const attRating = toIntInRange(sectorRatings.att, 1, 150);
  const midRating = toIntInRange(sectorRatings.mid, 1, 150);
  const defRating = toIntInRange(sectorRatings.def, 1, 150);
  const gkRating = toIntInRange(sectorRatings.gk, 1, 150);

  const stadium = isRecord(rawClub.stadium) ? rawClub.stadium : {};
  const pitchLevel = toIntInRange(stadium.pitch_level, 0, 3) ?? 0;
  const trainingGroundLevel =
    toIntInRange(stadium.training_ground_level, 0, 3) ?? 1;

  const rawNextMatch = isRecord(raw.next_match) ? raw.next_match : null;
  const rawSimTime =
    rawNextMatch && typeof rawNextMatch.simulation_time === "string"
      ? rawNextMatch.simulation_time.trim()
      : "";
  const simulationTime = TIME_REGEX.test(rawSimTime) ? rawSimTime : "20:00";

  const club: NormalizedSnapshotClub = {
    clubName,
    league,
    objective,
    squadValue,
    simulationTime,
    clubFunds,
    overallRating,
    attRating,
    midRating,
    defRating,
    gkRating,
    pitchLevel,
    trainingGroundLevel,
  };

  // Parse Squad -> top rotation queue candidates per sector (max 3 per sector)
  const rawSquad = Array.isArray(raw.squad) ? raw.squad : [];
  const parsedSquadPlayers: Array<{
    name: string;
    sector: TrainingSector;
    age: number;
    rating: number;
    isListed: boolean;
  }> = [];

  for (const item of rawSquad) {
    if (!isRecord(item)) continue;
    const rawName = typeof item.name === "string" ? item.name.trim() : "";
    if (rawName.length < 2) continue;
    const sector = mapPosToSector(item.pos, item.sector);
    const age = toIntInRange(item.age, 15, 45) ?? 23;
    const rating = getPrimaryRating(
      sector,
      toFiniteNumber(item.att),
      toFiniteNumber(item.def),
      toFiniteNumber(item.ovr)
    );
    const statuses = Array.isArray(item.statuses)
      ? item.statuses.filter((s): s is string => typeof s === "string")
      : [];
    const isListed = statuses.some((s) =>
      s.toLowerCase().includes("na lista")
    );
    parsedSquadPlayers.push({
      name: stripShirtPrefix(rawName),
      sector,
      age,
      rating,
      isListed,
    });
  }

  // Build rotation queue: top 3 non-listed candidates per sector prioritizing youth & high rating
  const queue: NormalizedSnapshotQueuePlayer[] = [];
  const starterNamesBySector = new Set<string>();
  const sectors: readonly TrainingSector[] = ["ATA", "MED", "DEF", "GR"];

  for (const sector of sectors) {
    const inSector = parsedSquadPlayers.filter(
      (p) => p.sector === sector && !p.isListed
    );
    if (inSector.length === 0) continue;

    // Identify highest-rated players in sector as starters (top 1 GR, top 2 others)
    const byRating = [...inSector].sort((a, b) => b.rating - a.rating);
    const starterQuota = sector === "GR" ? 1 : 2;
    for (const s of byRating.slice(0, starterQuota)) {
      starterNamesBySector.add(`${sector}:${s.name.toLowerCase()}`);
    }

    // Rank training candidates: youngest first, then rating desc
    const candidates = [...inSector]
      .sort((a, b) => {
        if (a.age !== b.age) return a.age - b.age;
        return b.rating - a.rating;
      })
      .slice(0, 3);

    candidates.forEach((cand, idx) => {
      const isStarter = starterNamesBySector.has(
        `${sector}:${cand.name.toLowerCase()}`
      );
      queue.push({
        sector,
        playerName: cand.name,
        playerAge: cand.age,
        overall: cand.rating,
        isStarter,
        priority: Math.min(5, idx + 1),
      });
    });
  }

  // Parse Active Trainings (including 5th Universal coach!)
  const rawTrainings = Array.isArray(raw.active_trainings)
    ? raw.active_trainings
    : [];
  const activeTrainings: NormalizedSnapshotTraining[] = [];
  const seenTrainingSectors = new Set<TrainingSessionSector>();

  for (const item of rawTrainings) {
    if (!isRecord(item)) continue;
    const rawPlayer =
      typeof item.player === "string"
        ? item.player
        : typeof item.playerName === "string"
          ? item.playerName
          : "";
    const playerName = stripShirtPrefix(rawPlayer);
    if (playerName.length < 2) continue;

    const coachLabel = typeof item.coach === "string" ? item.coach : "";
    const isUniversal = coachLabel.toLowerCase().includes("universal");
    const sector: TrainingSessionSector = isUniversal
      ? "UNIVERSAL"
      : mapPosToSector(item.pos, item.sector);

    if (seenTrainingSectors.has(sector)) continue;
    seenTrainingSectors.add(sector);

    const playerAge = toIntInRange(item.age, 15, 45) ?? 22;
    const overall = toIntInRange(item.rating ?? item.overall, 40, 140) ?? 78;
    const progressPct = toIntInRange(item.progress_pct, 0, 99);
    const remainingMinutes =
      parseRemainingDurationMinutes(item.remaining) ?? 120;
    const durationMinutes = inferTrainingDurationMinutes(remainingMinutes);

    const matchedSquad = parsedSquadPlayers.find(
      (p) =>
        playerName.toLowerCase().includes(p.name.toLowerCase()) ||
        p.name.toLowerCase().includes(playerName.toLowerCase())
    );
    const isStarter = matchedSquad
      ? starterNamesBySector.has(
          `${matchedSquad.sector}:${matchedSquad.name.toLowerCase()}`
        )
      : overall >= 80;

    activeTrainings.push({
      sector,
      playerName,
      playerAge,
      overall,
      isStarter,
      progressPct,
      remainingMinutes: Math.min(remainingMinutes, durationMinutes),
      durationMinutes,
    });
  }

  // Parse Transfer Listings
  const rawTransferListings = isRecord(raw.transfer_listings)
    ? raw.transfer_listings
    : null;
  const rawTransferPlayers =
    rawTransferListings && Array.isArray(rawTransferListings.players)
      ? rawTransferListings.players
      : [];

  const transfers: NormalizedSnapshotTransfer[] = [];
  for (const item of rawTransferPlayers) {
    if (!isRecord(item)) continue;
    const rawName = typeof item.name === "string" ? item.name.trim() : "";
    if (rawName.length < 2) continue;

    const position = mapPosToSector(item.pos, item.sector);
    const age = toIntInRange(item.age, 15, 45) ?? 25;
    const overall = getPrimaryRating(
      position,
      toFiniteNumber(item.att),
      toFiniteNumber(item.def),
      toFiniteNumber(item.ovr)
    );
    const baseValueNum = toFiniteNumber(item.base_value_m);
    const listPriceNum = toFiniteNumber(item.listed_price_m);
    if (
      baseValueNum === null ||
      baseValueNum <= 0 ||
      listPriceNum === null ||
      listPriceNum <= 0
    ) {
      continue;
    }

    const baseValue = Math.round(baseValueNum * 100) / 100;
    const listPrice = Math.round(listPriceNum * 100) / 100;
    const badges = Array.isArray(item.badges)
      ? item.badges.filter((b): b is string => typeof b === "string")
      : [];
    const notes =
      badges.length > 0
        ? `Importado OSM · Badges: ${badges.join(", ")}`
        : "Importado via Snapshot OSM";

    transfers.push({
      playerName: stripShirtPrefix(rawName),
      position,
      age,
      overall,
      baseValue,
      buyPrice: baseValue,
      listPrice,
      notes,
    });
  }

  // Parse Next Match -> PENDING MatchLog with auto-calculated counter-tactic
  let nextMatch: NormalizedSnapshotNextMatch | null = null;
  if (rawNextMatch && isRecord(rawNextMatch.opponent)) {
    const opp = rawNextMatch.opponent;
    const oppName =
      typeof opp.name === "string" ? opp.name.trim().slice(0, 60) : "";

    if (oppName.length >= 2) {
      const opponentFormation = normalizeOsmFormation(opp.formation);
      const rawStyle = opp.play_style;
      const opponentStyle: PlayStyle =
        typeof rawStyle === "string" &&
        (PLAY_STYLES as readonly string[]).includes(rawStyle)
          ? (rawStyle as PlayStyle)
          : opponentFormation.startsWith("4-3-3") ||
              opponentFormation.startsWith("3-4-3")
            ? "Pelas Alas"
            : "Jogo de Passes";

      const venueRaw =
        typeof rawNextMatch.venue === "string"
          ? rawNextMatch.venue.trim().toLowerCase()
          : "away";
      const isHome = venueRaw === "home" || venueRaw === "casa";

      const stadiumLevel = (toIntInRange(opp.stadium_level, 0, 3) ??
        (isHome ? 0 : 1)) as StadiumLevel;

      const oppRatings = isRecord(opp.sector_ratings)
        ? opp.sector_ratings
        : {};
      const oppOverall = toIntInRange(oppRatings.overall, 1, 150);
      const oppValue = toFiniteNumber(opp.squad_value_m);

      const strengthEstimate = estimateSquadStrength({
        ownRating: overallRating,
        opponentRating: oppOverall,
        ownValue: squadValue,
        opponentValue: oppValue,
      });
      const strengthDiff: SquadStrength =
        strengthEstimate?.strength ?? "Equilibrado";

      const rawRef = isRecord(rawNextMatch.referee) ? rawNextMatch.referee : {};
      const refereeColor = mapOsmRefereeSeverity(rawRef.severity);
      const opponentCamp = opp.training_camp === true;
      const isHumanOpponent =
        typeof opp.manager === "string" && opp.manager.trim().length > 0;

      const rec = calculateCounterTactic({
        opponentFormation,
        opponentStyle,
        venue: isHome ? "Casa" : "Fora",
        opponentStadiumLevel: stadiumLevel,
        squadStrength: strengthDiff,
        refereeSeverity: refereeColor,
        opponentTrainingCamp: opponentCamp,
      });

      const noteParts: string[] = [];
      if (typeof rawNextMatch.matchday === "number") {
        noteParts.push(`Jornada ${rawNextMatch.matchday}`);
      }
      if (isHumanOpponent && typeof opp.manager === "string") {
        noteParts.push(`Manager: ${opp.manager.trim()}`);
      } else {
        noteParts.push("Adversário Bot/CPU");
      }
      if (oppOverall !== null) {
        noteParts.push(`Nota Rival: ${oppOverall}`);
      }
      if (isRecord(opp.star_player) && typeof opp.star_player.name === "string") {
        const starRating = toIntInRange(opp.star_player.rating, 1, 150);
        noteParts.push(
          `Estrela: ${opp.star_player.name}${starRating ? ` (${starRating})` : ""}`
        );
      }
      if (opp.spy_report_sent === false) {
        noteParts.push("Espião ainda não enviado");
      }

      nextMatch = {
        opponentName: oppName,
        opponentFormation,
        opponentStyle,
        isHome,
        stadiumLevel,
        strengthDiff,
        refereeColor,
        opponentCamp,
        isHumanOpponent,
        usedFormation: rec.primary.formation,
        usedStyle: rec.primary.playStyle,
        usedMarking: rec.primary.marking,
        usedOffside: rec.primary.offsideTrap,
        usedAggression: rec.primary.aggression,
        sliderPressing: rec.primary.sliders.pressing,
        sliderStyle: rec.primary.sliders.style,
        sliderTempo: rec.primary.sliders.tempo,
        notes: noteParts.join(" · ").slice(0, 500),
      };
    }
  }

  return {
    ok: true,
    data: {
      capturedAt:
        typeof raw.captured_at === "string" ? raw.captured_at : null,
      club,
      queue,
      activeTrainings,
      transfers,
      nextMatch,
    },
  };
}
