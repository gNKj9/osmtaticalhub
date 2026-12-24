export const OPPONENT_FORMATIONS = [
  "4-3-3A",
  "4-3-3B",
  "4-4-2A",
  "4-4-2B",
  "4-5-1",
  "4-2-3-1",
  "5-4-1A",
  "5-4-1B",
  "5-3-1-1",
  "5-2-3A",
  "5-2-3B",
  "5-3-2",
  "3-4-3A",
  "3-4-3B",
  "3-3-2-2",
  "6-3-1",
  "6-3-1A",
] as const;

export type Formation = (typeof OPPONENT_FORMATIONS)[number];

export const PLAY_STYLES = [
  "Jogo de Passes",
  "Pelas Alas",
  "Contra-ataque",
  "Remate de Longe",
  "Bola Longa",
] as const;

export type PlayStyle = (typeof PLAY_STYLES)[number];

export const VENUES = ["Casa", "Fora"] as const;
export type Venue = (typeof VENUES)[number];

export const STADIUM_LEVELS = [0, 1, 2, 3] as const;
export type StadiumLevel = (typeof STADIUM_LEVELS)[number];

export const SQUAD_STRENGTHS = [
  "Muito Superior",
  "Superior",
  "Equilibrado",
  "Inferior",
  "Muito Inferior",
] as const;
export type SquadStrength = (typeof SQUAD_STRENGTHS)[number];

export const REFEREE_SEVERITIES = [
  "Verde",
  "Azul",
  "Amarelo",
  "Laranja",
  "Vermelho",
] as const;
export type RefereeSeverity = (typeof REFEREE_SEVERITIES)[number];

export const REFEREE_OSM_LABELS: Record<RefereeSeverity, string> = {
  Verde: "Permissivo",
  Azul: "Brando",
  Amarelo: "Médio",
  Laranja: "Rigoroso",
  Vermelho: "Muito rigoroso",
};

export type AggressionLevel = "Cuidadoso" | "Normal" | "Agressivo" | "Bruto";
export type MarkingType = "Zona" | "Homem";

export type AttackInstruction =
  | "Apenas Ataque"
  | "Apoiar Meio-Campo"
  | "Defender Profundo";

export type MidfieldInstruction =
  | "Avançar"
  | "Manter Posição"
  | "Proteger a Defesa";

export type DefenseInstruction =
  | "Defender Profundo"
  | "Apoiar Meio-Campo"
  | "Laterais Ofensivos";

export interface LineInstructions {
  attack: AttackInstruction;
  midfield: MidfieldInstruction;
  defense: DefenseInstruction;
}

export interface TacticalSliders {
  pressing: number;
  style: number;
  tempo: number;
}

export interface TacticalInput {
  opponentFormation: Formation;
  opponentStyle: PlayStyle;
  venue: Venue;
  opponentStadiumLevel: StadiumLevel;
  squadStrength: SquadStrength;
  refereeSeverity: RefereeSeverity;
  opponentTrainingCamp: boolean;
  ownDefRating?: number | null;
  opponentAttRating?: number | null;
}

export interface TacticSetup {
  label: "Recomendada" | "Alternativa Conservadora" | "Alternativa Ofensiva";
  formation: Formation;
  playStyle: PlayStyle;
  lineInstructions: LineInstructions;
  marking: MarkingType;
  offsideTrap: boolean;
  sliders: TacticalSliders;
  aggression: AggressionLevel;
  rationale: string;
  contextualNotes: string[];
}

export interface AppliedModifiers {
  base: TacticalSliders;
  squadStrength: TacticalSliders;
  venue: TacticalSliders;
  opponentStadium: TacticalSliders;
  opponentStyle: TacticalSliders;
  trainingCamp: TacticalSliders;
}

export interface TacticalRecommendation {
  input: TacticalInput;
  profileUsed: "favorable" | "underdog";
  primary: TacticSetup;
  conservative: TacticSetup;
  offensive: TacticSetup;
  alerts: string[];
  contextualNotes: string[];
  appliedModifiers: AppliedModifiers;
}

export interface BaseTacticTemplate {
  formation: Formation;
  playStyle: PlayStyle;
  lineInstructions: LineInstructions;
  marking: MarkingType;
  offsideTrap: boolean;
  baseSliders: TacticalSliders;
  rationale: string;
}

export interface VariantTemplate {
  formation: Formation;
  playStyle: PlayStyle;
  lineInstructions: LineInstructions;
  marking: MarkingType;
  offsideTrap: boolean;
  sliderDelta: TacticalSliders;
  rationale: string;
}

export interface FormationCounterRule {
  favorable: BaseTacticTemplate;
  underdog: BaseTacticTemplate;
  conservative: VariantTemplate;
  offensive: VariantTemplate;
}

export interface OpponentStyleModifier {
  sliderDelta: TacticalSliders;
  forceDisableOffsideTrap?: boolean;
  preferredMarking?: MarkingType;
  note: string;
}

export interface RefereeRule {
  primary: AggressionLevel;
  conservative: AggressionLevel;
  offensive: AggressionLevel;
  note: string;
}

export interface TacticsMatrixConfig {
  metaVersion: string;
  description: string;
  sliderBounds: {
    min: number;
    max: number;
  };
  formations: Record<Formation, FormationCounterRule>;
  opponentStyleModifiers: Record<PlayStyle, OpponentStyleModifier>;
  modifiers: {
    squadStrength: Record<SquadStrength, TacticalSliders>;
    venue: Record<Venue, TacticalSliders>;
    opponentStadiumAway: Record<string, TacticalSliders>;
    opponentTrainingCamp: TacticalSliders;
  };
  refereeAggression: Record<RefereeSeverity, RefereeRule>;
}
