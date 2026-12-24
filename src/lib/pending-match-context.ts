import {
  OPPONENT_FORMATIONS,
  PLAY_STYLES,
  REFEREE_SEVERITIES,
  SQUAD_STRENGTHS,
  type Formation,
  type PlayStyle,
  type RefereeSeverity,
  type SquadStrength,
  type StadiumLevel,
  type TacticalInput,
} from "@/lib/tactics-types";
import type { MatchLogDTO } from "@/lib/match-validation";
import type { SlotDTO } from "@/lib/slot-validation";

export interface ExtractedOpponentRatings {
  overall: number | null;
  gk: number | null;
  def: number | null;
  mid: number | null;
  att: number | null;
}

export interface PendingMatchTacticsContext {
  matchId: string;
  opponentName: string;
  simulationTime: string | null;
  input: TacticalInput;
  comparator: {
    ownRating: string;
    oppRating: string;
    ownValue: string;
    oppValue: string;
    oppGk: string;
    oppDef: string;
    oppMid: string;
    oppAtt: string;
  };
}

function isIncluded<T extends string>(
  list: readonly T[],
  value: string
): value is T {
  return (list as readonly string[]).includes(value);
}

function parseOptionalRating(match: RegExpExecArray | null): number | null {
  if (!match?.[1]) return null;
  const n = Number(match[1]);
  if (!Number.isInteger(n) || n < 1 || n > 150) return null;
  return n;
}

export function extractOpponentRatingsFromNotes(
  notes: string | null | undefined
): ExtractedOpponentRatings {
  if (!notes || notes.trim().length === 0) {
    return { overall: null, gk: null, def: null, mid: null, att: null };
  }

  const overall =
    parseOptionalRating(/Nota\s+Rival\s*[: ]?\s*(\d{2,3})/i.exec(notes)) ??
    parseOptionalRating(/\b(\d{2,3})\s*OVR\b/i.exec(notes));
  const gk = parseOptionalRating(/\bGR\s*[: ]?\s*(\d{2,3})\b/i.exec(notes));
  const def = parseOptionalRating(/\bDEF\s*[: ]?\s*(\d{2,3})\b/i.exec(notes));
  const mid = parseOptionalRating(/\bM[EÉ]D\s*[: ]?\s*(\d{2,3})\b/i.exec(notes));
  const att = parseOptionalRating(/\bATA\s*[: ]?\s*(\d{2,3})\b/i.exec(notes));

  return { overall, gk, def, mid, att };
}

export function findNextPendingMatchForSlot(
  matches: readonly MatchLogDTO[],
  slotId: string | null
): MatchLogDTO | null {
  const pending = matches
    .filter(
      (m) => m.status === "PENDING" && (!slotId || m.slotId === slotId)
    )
    .sort(
      (a, b) =>
        new Date(a.matchDate).getTime() - new Date(b.matchDate).getTime()
    );

  return pending[0] ?? null;
}

export function mapPendingMatchToTacticsContext(
  match: MatchLogDTO,
  slot: Pick<SlotDTO, "overallRating" | "squadValue" | "simulationTime"> | null
): PendingMatchTacticsContext {
  const opponentFormation: Formation = isIncluded(
    OPPONENT_FORMATIONS,
    match.opponentFormation
  )
    ? match.opponentFormation
    : "4-3-3A";

  const opponentStyle: PlayStyle = isIncluded(PLAY_STYLES, match.opponentStyle)
    ? match.opponentStyle
    : "Pelas Alas";

  const squadStrength: SquadStrength = isIncluded(
    SQUAD_STRENGTHS,
    match.strengthDiff
  )
    ? match.strengthDiff
    : "Equilibrado";

  const refereeSeverity: RefereeSeverity = isIncluded(
    REFEREE_SEVERITIES,
    match.refereeColor
  )
    ? match.refereeColor
    : "Amarelo";

  const clampedStadium = Math.max(
    0,
    Math.min(3, Math.round(match.stadiumLevel))
  ) as StadiumLevel;

  const extracted = extractOpponentRatingsFromNotes(match.notes);

  return {
    matchId: match.id,
    opponentName: match.opponentName,
    simulationTime: slot?.simulationTime ?? null,
    input: {
      opponentFormation,
      opponentStyle,
      venue: match.isHome ? "Casa" : "Fora",
      opponentStadiumLevel: clampedStadium,
      squadStrength,
      refereeSeverity,
      opponentTrainingCamp: Boolean(match.opponentCamp),
    },
    comparator: {
      ownRating: slot?.overallRating != null ? String(slot.overallRating) : "",
      oppRating: extracted.overall != null ? String(extracted.overall) : "",
      ownValue: slot ? String(slot.squadValue) : "",
      oppValue: "",
      oppGk: extracted.gk != null ? String(extracted.gk) : "",
      oppDef: extracted.def != null ? String(extracted.def) : "",
      oppMid: extracted.mid != null ? String(extracted.mid) : "",
      oppAtt: extracted.att != null ? String(extracted.att) : "",
    },
  };
}
