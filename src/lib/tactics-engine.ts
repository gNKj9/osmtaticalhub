import defaultMatrixJson from "@/config/tactics-matrix.json";
import type {
  AggressionLevel,
  AppliedModifiers,
  Formation,
  LineInstructions,
  MarkingType,
  PlayStyle,
  RefereeSeverity,
  SquadStrength,
  TacticalInput,
  TacticalRecommendation,
  TacticalSliders,
  TacticsMatrixConfig,
  TacticSetup,
} from "@/lib/tactics-types";
import type { MetaOverrideInput } from "@/lib/meta-pack-schema";

export const DEFAULT_TACTICS_MATRIX =
  defaultMatrixJson as unknown as TacticsMatrixConfig;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function addSliders(...slidersList: TacticalSliders[]): TacticalSliders {
  return slidersList.reduce<TacticalSliders>(
    (acc, cur) => ({
      pressing: acc.pressing + cur.pressing,
      style: acc.style + cur.style,
      tempo: acc.tempo + cur.tempo,
    }),
    { pressing: 0, style: 0, tempo: 0 }
  );
}

function clampSliders(
  sliders: TacticalSliders,
  min: number,
  max: number
): TacticalSliders {
  return {
    pressing: clamp(sliders.pressing, min, max),
    style: clamp(sliders.style, min, max),
    tempo: clamp(sliders.tempo, min, max),
  };
}

function clampSlidersToStyleBand(
  sliders: TacticalSliders,
  playStyle: PlayStyle,
  min: number,
  max: number
): TacticalSliders {
  const next = clampSliders(sliders, min, max);

  if (playStyle === "Pelas Alas") {
    next.tempo = clamp(next.tempo, Math.max(min, 44), Math.min(max, 74));
  } else if (playStyle === "Jogo de Passes") {
    next.tempo = clamp(next.tempo, Math.max(min, 40), Math.min(max, 60));
  } else if (playStyle === "Contra-ataque") {
    next.style = clamp(next.style, min, Math.min(max, 45));
    next.tempo = clamp(next.tempo, Math.max(min, 65), max);
  }

  return next;
}

export const FORWARD_DEFENSE_THRESHOLD_NOTE =
  "Apenas usar 'Apoiar Meio-Campo' se o(s) avançado(s) tiverem > 20 de Defesa; caso contrário, manter em 'Atacar Apenas'.";

export const CONDITIONAL_MAN_MARKING_NOTE =
  "DEF superior ao ATA rival: podes testar Marcação Homem-a-Homem (sempre com Fora-de-Jogo: Não).";

const FIVE_OR_SIX_BACK_ANTIDOTE_TARGETS = new Set<Formation>([
  "6-3-1A",
  "5-4-1B",
  "5-4-1A",
]);

function is433Formation(formation: Formation): boolean {
  return formation === "4-3-3A" || formation === "4-3-3B";
}

function buildContextualNotes(
  setup: {
    formation: Formation;
    playStyle: PlayStyle;
    lineInstructions: LineInstructions;
    marking: MarkingType;
    sliders: TacticalSliders;
  },
  input: TacticalInput
): string[] {
  const notes: string[] = [];

  // 1. Regra DEF > 20 para Avançados
  if (setup.lineInstructions.attack === "Apoiar Meio-Campo") {
    notes.push(FORWARD_DEFENSE_THRESHOLD_NOTE);
  }

  // 2. Marcação Homem-a-Homem condicional em blocos baixos (4/5 defesas) quando DEF > ATA rival
  const isFourOrFiveBack = /^[45]-/.test(setup.formation);
  const isLowBlock =
    setup.playStyle === "Contra-ataque" ||
    setup.playStyle === "Remate de Longe" ||
    setup.sliders.style <= 48 ||
    setup.lineInstructions.midfield === "Proteger a Defesa";
  const hasOwnDefAdvantage =
    isValidRating(input.ownDefRating) &&
    isValidRating(input.opponentAttRating) &&
    input.ownDefRating > input.opponentAttRating;

  if (
    isFourOrFiveBack &&
    isLowBlock &&
    setup.marking === "Zona" &&
    hasOwnDefAdvantage
  ) {
    notes.push(CONDITIONAL_MAN_MARKING_NOTE);
  }

  return notes;
}

function sanitizePresetForCoherence(
  setup: {
    formation: Formation;
    playStyle: PlayStyle;
    lineInstructions: LineInstructions;
    marking: MarkingType;
    offsideTrap: boolean;
    sliders: TacticalSliders;
    aggression: AggressionLevel;
  },
  input: TacticalInput,
  min: number,
  max: number
): {
  lineInstructions: LineInstructions;
  offsideTrap: boolean;
  sliders: TacticalSliders;
} {
  const sliders = clampSlidersToStyleBand(
    setup.sliders,
    setup.playStyle,
    min,
    max
  );

  // Rule 4 guard: Pressing > 60 + Agressivo/Bruto under Laranja/Vermelho referee
  const isStrictRef =
    input.refereeSeverity === "Laranja" ||
    input.refereeSeverity === "Vermelho";
  const isHighAggression =
    setup.aggression === "Agressivo" || setup.aggression === "Bruto";
  if (isStrictRef && isHighAggression && sliders.pressing > 60) {
    sliders.pressing = Math.max(min, Math.min(max, 60));
  }

  // Rule 1 & Rule 2 guard: never combine offside trap with Man marking, 5/6-back or Contra-ataque
  const isFiveOrSixBack = /^[56]-/.test(setup.formation);
  const offsideTrap =
    setup.marking === "Homem" ||
    isFiveOrSixBack ||
    setup.playStyle === "Contra-ataque"
      ? false
      : setup.offsideTrap;

  // Rule 5 guard: never push midfield forward when underdog (Inferior / Muito Inferior) or heavy ATT vs DEF gap
  const hasHeavyAttGap =
    isValidRating(input.opponentAttRating) &&
    isValidRating(input.ownDefRating) &&
    input.opponentAttRating >= input.ownDefRating + 8;

  const lineInstructions: LineInstructions = { ...setup.lineInstructions };
  if (
    (input.squadStrength === "Inferior" ||
      input.squadStrength === "Muito Inferior" ||
      hasHeavyAttGap) &&
    lineInstructions.midfield === "Avançar"
  ) {
    lineInstructions.midfield = "Manter Posição";
  }

  return { lineInstructions, offsideTrap, sliders };
}

function shouldUseUnderdogProfile(input: TacticalInput): boolean {
  if (
    input.squadStrength === "Inferior" ||
    input.squadStrength === "Muito Inferior"
  ) {
    return true;
  }

  if (input.squadStrength === "Equilibrado") {
    if (input.opponentTrainingCamp) return true;
    if (input.venue === "Fora") return true;
  }

  if (
    input.squadStrength === "Superior" &&
    input.venue === "Fora" &&
    input.opponentTrainingCamp &&
    input.opponentStadiumLevel >= 2
  ) {
    return true;
  }

  return false;
}

function adjustLineInstructionsForContext(
  base: LineInstructions,
  input: TacticalInput
): LineInstructions {
  const adjusted: LineInstructions = { ...base };

  if (
    input.opponentTrainingCamp &&
    input.squadStrength !== "Muito Superior"
  ) {
    if (adjusted.midfield === "Avançar") {
      adjusted.midfield = "Manter Posição";
    } else if (
      adjusted.midfield === "Manter Posição" &&
      (input.venue === "Fora" ||
        input.squadStrength === "Inferior" ||
        input.squadStrength === "Muito Inferior")
    ) {
      adjusted.midfield = "Proteger a Defesa";
    }
    if (adjusted.defense === "Laterais Ofensivos") {
      adjusted.defense = "Defender Profundo";
    }
  }

  if (
    input.squadStrength === "Muito Inferior" &&
    input.venue === "Fora"
  ) {
    adjusted.midfield = "Proteger a Defesa";
    adjusted.defense = "Defender Profundo";
  }

  return adjusted;
}

function buildContextSummary(input: TacticalInput): string {
  const parts: string[] = [];

  if (input.venue === "Fora") {
    parts.push(
      input.opponentStadiumLevel > 0
        ? `jogo fora (Estádio Nível ${input.opponentStadiumLevel})`
        : "jogo fora"
    );
  } else {
    parts.push("jogo em casa");
  }

  parts.push(`plantel ${input.squadStrength.toLowerCase()}`);

  if (input.opponentTrainingCamp) {
    parts.push("estágio adversário ativo");
  }

  return parts.join(", ");
}

export function getSliderDescriptor(
  type: keyof TacticalSliders,
  value: number
): string {
  if (type === "pressing") {
    if (value < 20) return "Recuado";
    if (value < 40) return "Sentar Fundo";
    if (value < 60) return "Equilibrado";
    if (value < 80) return "Pressionar Adversário";
    return "Pressão Total";
  }
  if (type === "style") {
    if (value < 20) return "Autocarro";
    if (value < 40) return "Defensivo";
    if (value < 60) return "Neutro";
    if (value < 80) return "Ofensivo";
    return "Ataque Total";
  }
  if (value < 20) return "Lento";
  if (value < 40) return "Construção Lenta";
  if (value < 60) return "Equilibrado";
  if (value < 80) return "Passe Rápido";
  return "Um Toque";
}

export function calculateCounterTactic(
  input: TacticalInput,
  config: TacticsMatrixConfig = DEFAULT_TACTICS_MATRIX
): TacticalRecommendation {
  const formationRule = config.formations[input.opponentFormation];
  if (!formationRule) {
    throw new Error(`Formação adversária não suportada: ${input.opponentFormation}`);
  }

  const styleMod = config.opponentStyleModifiers[input.opponentStyle];
  const strengthMod = config.modifiers.squadStrength[input.squadStrength];
  const venueMod = config.modifiers.venue[input.venue];
  const stadiumMod: TacticalSliders =
    input.venue === "Fora"
      ? config.modifiers.opponentStadiumAway[String(input.opponentStadiumLevel)] ?? {
          pressing: 0,
          style: 0,
          tempo: 0,
        }
      : { pressing: 0, style: 0, tempo: 0 };
  const campMod: TacticalSliders = input.opponentTrainingCamp
    ? config.modifiers.opponentTrainingCamp
    : { pressing: 0, style: 0, tempo: 0 };

  const refereeRule = config.refereeAggression[input.refereeSeverity];
  let profileUsed: "favorable" | "underdog" = shouldUseUnderdogProfile(input)
    ? "underdog"
    : "favorable";
  let baseTemplate = formationRule[profileUsed];
  let away433GuardTriggered = false;

  // Away 4-3-3 A/B risk guard: reserve 4-3-3 A/B as Principal for Home matches
  // (or Away ONLY when Muito Superior). Otherwise fall back to safer underdog block.
  if (
    input.venue === "Fora" &&
    input.squadStrength !== "Muito Superior" &&
    is433Formation(baseTemplate.formation) &&
    !is433Formation(formationRule.underdog.formation)
  ) {
    profileUsed = "underdog";
    baseTemplate = formationRule.underdog;
    away433GuardTriggered = true;
  }

  const { min, max } = config.sliderBounds;

  const isLowBlockAntidoteTarget =
    FIVE_OR_SIX_BACK_ANTIDOTE_TARGETS.has(input.opponentFormation) &&
    profileUsed === "favorable" &&
    (input.squadStrength === "Superior" ||
      input.squadStrength === "Muito Superior");

  const rawPrimarySliders = isLowBlockAntidoteTarget
    ? baseTemplate.baseSliders
    : addSliders(
        baseTemplate.baseSliders,
        strengthMod,
        venueMod,
        stadiumMod,
        styleMod.sliderDelta,
        campMod
      );
  const basePrimarySliders = clampSliders(rawPrimarySliders, min, max);

  const primaryMarking = styleMod.preferredMarking ?? baseTemplate.marking;
  const ownDefMeetsOppAtt =
    !isValidRating(input.ownDefRating) ||
    !isValidRating(input.opponentAttRating) ||
    input.ownDefRating >= input.opponentAttRating;

  const rawPrimaryOffsideTrap =
    styleMod.forceDisableOffsideTrap ||
    (input.opponentTrainingCamp &&
      !(input.squadStrength === "Muito Superior" && input.venue === "Casa"))
      ? false
      : isLowBlockAntidoteTarget
        ? ownDefMeetsOppAtt
        : baseTemplate.offsideTrap;

  const rawPrimaryLines = adjustLineInstructionsForContext(
    baseTemplate.lineInstructions,
    input
  );

  const sanitizedPrimary = sanitizePresetForCoherence(
    {
      formation: baseTemplate.formation,
      playStyle: baseTemplate.playStyle,
      lineInstructions: rawPrimaryLines,
      marking: primaryMarking,
      offsideTrap: rawPrimaryOffsideTrap,
      sliders: basePrimarySliders,
      aggression: refereeRule.primary,
    },
    input,
    min,
    max
  );
  const primarySliders = sanitizedPrimary.sliders;

  const contextSummary = buildContextSummary(input);

  const primaryContextualNotes = buildContextualNotes(
    {
      formation: baseTemplate.formation,
      playStyle: baseTemplate.playStyle,
      lineInstructions: sanitizedPrimary.lineInstructions,
      marking: primaryMarking,
      sliders: primarySliders,
    },
    input
  );

  const primary: TacticSetup = {
    label: "Recomendada",
    formation: baseTemplate.formation,
    playStyle: baseTemplate.playStyle,
    lineInstructions: sanitizedPrimary.lineInstructions,
    marking: primaryMarking,
    offsideTrap: sanitizedPrimary.offsideTrap,
    sliders: primarySliders,
    aggression: refereeRule.primary,
    rationale: `${baseTemplate.rationale} Sliders ajustados para ${contextSummary}. ${styleMod.note}`,
    contextualNotes: primaryContextualNotes,
  };

  // Conservative alternative: guaranteed <= primary on pressing & style
  const rawConservativeSliders = addSliders(
    primarySliders,
    formationRule.conservative.sliderDelta
  );
  const baseConservativeSliders: TacticalSliders = {
    pressing: clamp(
      Math.min(rawConservativeSliders.pressing, primarySliders.pressing),
      min,
      max
    ),
    style: clamp(
      Math.min(rawConservativeSliders.style, primarySliders.style),
      min,
      max
    ),
    tempo: clamp(rawConservativeSliders.tempo, min, max),
  };

  const conservativeMarking =
    styleMod.preferredMarking ?? formationRule.conservative.marking;
  const rawConservativeOffsideTrap = styleMod.forceDisableOffsideTrap
    ? false
    : formationRule.conservative.offsideTrap;

  const sanitizedConservative = sanitizePresetForCoherence(
    {
      formation: formationRule.conservative.formation,
      playStyle: formationRule.conservative.playStyle,
      lineInstructions: { ...formationRule.conservative.lineInstructions },
      marking: conservativeMarking,
      offsideTrap: rawConservativeOffsideTrap,
      sliders: baseConservativeSliders,
      aggression: refereeRule.conservative,
    },
    input,
    min,
    max
  );

  const conservativeContextualNotes = buildContextualNotes(
    {
      formation: formationRule.conservative.formation,
      playStyle: formationRule.conservative.playStyle,
      lineInstructions: sanitizedConservative.lineInstructions,
      marking: conservativeMarking,
      sliders: sanitizedConservative.sliders,
    },
    input
  );

  const conservative: TacticSetup = {
    label: "Alternativa Conservadora",
    formation: formationRule.conservative.formation,
    playStyle: formationRule.conservative.playStyle,
    lineInstructions: sanitizedConservative.lineInstructions,
    marking: conservativeMarking,
    offsideTrap: sanitizedConservative.offsideTrap,
    sliders: sanitizedConservative.sliders,
    aggression: refereeRule.conservative,
    rationale: `${formationRule.conservative.rationale} Ideal se quiseres minimizar risco defensivo e gerir vantagem ou empatar fora.`,
    contextualNotes: conservativeContextualNotes,
  };

  // Offensive alternative: guaranteed >= primary on pressing & style
  const rawOffensiveSliders = addSliders(
    primarySliders,
    formationRule.offensive.sliderDelta
  );
  const baseOffensiveSliders: TacticalSliders = {
    pressing: clamp(
      Math.max(rawOffensiveSliders.pressing, primarySliders.pressing),
      min,
      max
    ),
    style: clamp(
      Math.max(rawOffensiveSliders.style, primarySliders.style),
      min,
      max
    ),
    tempo: clamp(rawOffensiveSliders.tempo, min, max),
  };

  const rawOffensiveOffsideTrap =
    styleMod.forceDisableOffsideTrap || input.opponentTrainingCamp
      ? false
      : formationRule.offensive.offsideTrap;

  const sanitizedOffensive = sanitizePresetForCoherence(
    {
      formation: formationRule.offensive.formation,
      playStyle: formationRule.offensive.playStyle,
      lineInstructions: { ...formationRule.offensive.lineInstructions },
      marking: formationRule.offensive.marking,
      offsideTrap: rawOffensiveOffsideTrap,
      sliders: baseOffensiveSliders,
      aggression: refereeRule.offensive,
    },
    input,
    min,
    max
  );

  const offensiveContextualNotes = buildContextualNotes(
    {
      formation: formationRule.offensive.formation,
      playStyle: formationRule.offensive.playStyle,
      lineInstructions: sanitizedOffensive.lineInstructions,
      marking: formationRule.offensive.marking,
      sliders: sanitizedOffensive.sliders,
    },
    input
  );

  const offensive: TacticSetup = {
    label: "Alternativa Ofensiva",
    formation: formationRule.offensive.formation,
    playStyle: formationRule.offensive.playStyle,
    lineInstructions: sanitizedOffensive.lineInstructions,
    marking: formationRule.offensive.marking,
    offsideTrap: sanitizedOffensive.offsideTrap,
    sliders: sanitizedOffensive.sliders,
    aggression: refereeRule.offensive,
    rationale: `${formationRule.offensive.rationale} Opção para procurar a vitória obrigatória ou anular desvantagem pontual.`,
    contextualNotes: offensiveContextualNotes,
  };

  const alerts: string[] = [];
  if (away433GuardTriggered) {
    alerts.push(
      `Jogo fora sem superioridade esmagadora: 4-3-3 A/B evitado fora de casa — priorizado ${primary.formation} (${primary.playStyle}) para máxima consistência.`
    );
  }
  if (input.opponentTrainingCamp) {
    alerts.push(
      "Estágio adversário detetado (+25% bónus rival): sliders reduzidos para conter o ímpeto inicial e fora de jogo desativado. Considera responder com Estágio se o jogo for decisivo."
    );
  }
  if (input.venue === "Fora" && input.opponentStadiumLevel === 3) {
    alerts.push(
      "Estádio adversário Nível 3 fora de casa (+6% bónus casa): postura mais compacta recomendada para absorver pressão."
    );
  } else if (input.venue === "Fora" && input.opponentStadiumLevel === 2) {
    alerts.push(
      "Estádio adversário Nível 2 fora de casa: sliders ajustados defensivamente para compensar o fator casa."
    );
  }
  if (input.refereeSeverity === "Vermelho") {
    alerts.push(
      `Árbitro Vermelho: ${refereeRule.note}`
    );
  } else if (input.refereeSeverity === "Laranja") {
    alerts.push(
      `Árbitro Laranja: ${refereeRule.note}`
    );
  }
  if (
    input.opponentStyle === "Contra-ataque" ||
    input.opponentStyle === "Bola Longa"
  ) {
    alerts.push(
      `Adversário em ${input.opponentStyle}: armadilha de fora de jogo mantida desligada para evitar bolas nas costas.`
    );
  }

  const appliedModifiers: AppliedModifiers = {
    base: baseTemplate.baseSliders,
    squadStrength: strengthMod,
    venue: venueMod,
    opponentStadium: stadiumMod,
    opponentStyle: styleMod.sliderDelta,
    trainingCamp: campMod,
  };

  return {
    input,
    profileUsed,
    primary,
    conservative,
    offensive,
    alerts,
    contextualNotes: primaryContextualNotes,
    appliedModifiers,
  };
}

export interface SquadStrengthEstimateInput {
  ownRating?: number | null;
  opponentRating?: number | null;
  ownValue?: number | null;
  opponentValue?: number | null;
}

export interface SquadStrengthEstimateResult {
  strength: SquadStrength;
  basis: string;
}

export function estimateSquadStrength(
  params: SquadStrengthEstimateInput
): SquadStrengthEstimateResult | null {
  const hasRatings =
    typeof params.ownRating === "number" &&
    Number.isFinite(params.ownRating) &&
    params.ownRating > 0 &&
    typeof params.opponentRating === "number" &&
    Number.isFinite(params.opponentRating) &&
    params.opponentRating > 0;

  const hasValues =
    typeof params.ownValue === "number" &&
    Number.isFinite(params.ownValue) &&
    params.ownValue > 0 &&
    typeof params.opponentValue === "number" &&
    Number.isFinite(params.opponentValue) &&
    params.opponentValue > 0;

  if (!hasRatings && !hasValues) {
    return null;
  }

  if (hasRatings) {
    const ownR = params.ownRating!;
    const oppR = params.opponentRating!;
    const diff = ownR - oppR;

    let strength: SquadStrength = "Equilibrado";
    if (diff >= 10) strength = "Muito Superior";
    else if (diff >= 4) strength = "Superior";
    else if (diff <= -10) strength = "Muito Inferior";
    else if (diff <= -4) strength = "Inferior";

    const signedDiff = diff > 0 ? `+${diff}` : String(diff);
    const valueNote = hasValues
      ? ` · Plantel ${params.ownValue!.toFixed(1)}M€ vs ${params.opponentValue!.toFixed(1)}M€`
      : "";

    return {
      strength,
      basis: `Nota ${ownR} vs ${oppR} (${signedDiff})${valueNote}`,
    };
  }

  const ownV = params.ownValue!;
  const oppV = params.opponentValue!;
  const ratio = ownV / oppV;

  let strength: SquadStrength = "Equilibrado";
  if (ratio >= 1.65) strength = "Muito Superior";
  else if (ratio >= 1.2) strength = "Superior";
  else if (ratio <= 0.6) strength = "Muito Inferior";
  else if (ratio <= 0.82) strength = "Inferior";

  return {
    strength,
    basis: `Valor ${ownV.toFixed(1)}M€ vs ${oppV.toFixed(1)}M€ (${Math.round(
      ratio * 100
    )}%)`,
  };
}

export interface SectorRatingsInput {
  gk?: number | null;
  def?: number | null;
  mid?: number | null;
  att?: number | null;
}

export type SectorComparisonStatus =
  | "advantage"
  | "even"
  | "danger"
  | "critical";

export interface SectorComparisonItem {
  sector: "GR" | "DEF" | "MÉD" | "ATA";
  own: number;
  opponent: number;
  delta: number;
  status: SectorComparisonStatus;
  label: string;
}

export interface SectorTacticalAlert {
  severity: "critical" | "warning" | "tip";
  title: string;
  detail: string;
}

export interface SectorMatchupAnalysis {
  sectors: SectorComparisonItem[];
  alerts: SectorTacticalAlert[];
  suggestsMidfieldOverload: boolean;
  suggestsDisableOffside: boolean;
  suggestsShootOnSight: boolean;
}

function isValidRating(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function classifyDelta(delta: number): {
  status: SectorComparisonStatus;
  label: string;
} {
  if (delta >= 5) return { status: "advantage", label: "Vantagem" };
  if (delta <= -10) return { status: "critical", label: "Perigo Crítico" };
  if (delta <= -4) return { status: "danger", label: "Desvantagem" };
  return { status: "even", label: "Equilibrado" };
}

export function analyzeSectorMatchup(
  own: SectorRatingsInput,
  opponent: SectorRatingsInput
): SectorMatchupAnalysis | null {
  const specs: Array<{
    sector: "GR" | "DEF" | "MÉD" | "ATA";
    ownVal: number | null | undefined;
    oppVal: number | null | undefined;
  }> = [
    { sector: "GR", ownVal: own.gk, oppVal: opponent.gk },
    { sector: "DEF", ownVal: own.def, oppVal: opponent.def },
    { sector: "MÉD", ownVal: own.mid, oppVal: opponent.mid },
    { sector: "ATA", ownVal: own.att, oppVal: opponent.att },
  ];

  const sectors: SectorComparisonItem[] = [];
  for (const s of specs) {
    if (isValidRating(s.ownVal) && isValidRating(s.oppVal)) {
      const delta = Math.round(s.ownVal - s.oppVal);
      const cls = classifyDelta(delta);
      sectors.push({
        sector: s.sector,
        own: Math.round(s.ownVal),
        opponent: Math.round(s.oppVal),
        delta,
        status: cls.status,
        label: cls.label,
      });
    }
  }

  if (sectors.length === 0) {
    return null;
  }

  const alerts: SectorTacticalAlert[] = [];
  let suggestsMidfieldOverload = false;
  let suggestsDisableOffside = false;
  let suggestsShootOnSight = false;

  // Cross-line check 1: Opponent ATT vs Own DEF (primary goal threat)
  if (isValidRating(opponent.att) && isValidRating(own.def)) {
    const attVsDefGap = Math.round(opponent.att - own.def);
    if (attVsDefGap >= 8) {
      suggestsDisableOffside = true;
      alerts.push({
        severity: "critical",
        title: `Perigo ATA rival (${opponent.att}) vs tua DEF (${own.def})`,
        detail: `Diferença de -${attVsDefGap} na linha defensiva: desliga o Fora-de-Jogo, baixa Pressão/Estilo e usa Médios a "Proteger a Defesa".`,
      });
    } else if (attVsDefGap >= 4) {
      alerts.push({
        severity: "warning",
        title: `Ataque rival superior (${opponent.att} vs DEF ${own.def})`,
        detail:
          "Mantém os defesas profundos e evita subir laterais para não abrir espaços nas costas.",
      });
    }
  }

  // Cross-line check 2: Midfield battle (opportunity for 4-5-1 control)
  if (isValidRating(own.mid) && isValidRating(opponent.mid)) {
    const midDelta = Math.round(own.mid - opponent.mid);
    const hasHeavyOppAttack =
      isValidRating(opponent.att) &&
      isValidRating(own.def) &&
      opponent.att - own.def >= 6;

    if (midDelta >= 4) {
      suggestsMidfieldOverload = true;
      alerts.push({
        severity: "tip",
        title: `Vantagem no Meio-Campo (${own.mid} vs ${opponent.mid})`,
        detail:
          "Tens superioridade na zona central — formações com 4–5 médios (4-5-1 / 4-4-2B) maximizam posse e controlo do jogo.",
      });
    } else if (midDelta >= -4 && hasHeavyOppAttack) {
      suggestsMidfieldOverload = true;
      alerts.push({
        severity: "tip",
        title: `Meio-Campo disputável (${own.mid} vs ${opponent.mid}) — Sugestão 4-5-1`,
        detail:
          "O meio-campo rival é o elo menos desequilibrado: superpovoar com 4-5-1 (5 médios) trava a ligação ao ataque forte adversário.",
      });
    }
  }

  // Cross-line check 3: Strong opponent DEF vs Own ATT + approachable GK -> Shoot on Sight
  if (isValidRating(opponent.def) && isValidRating(own.att)) {
    const defVsAttGap = Math.round(opponent.def - own.att);
    const oppGkVulnerable =
      !isValidRating(opponent.gk) ||
      opponent.gk <= opponent.def - 6 ||
      (isValidRating(own.gk) && opponent.gk <= own.gk + 2);

    if (defVsAttGap >= 8 && oppGkVulnerable) {
      suggestsShootOnSight = true;
      alerts.push({
        severity: "tip",
        title: `Defesa rival fechada (${opponent.def} vs teu ATA ${own.att})`,
        detail: isValidRating(opponent.gk)
          ? `Entrar na área será difícil, mas o GR rival (${opponent.gk}) é acessível — "Remate de Longe" contorna os centrais adversários.`
          : 'Entrar na área será difícil — considera "Remate de Longe" ou "Contra-ataque" para contornar o bloco defensivo rival.',
      });
    } else if (Math.round(own.att - opponent.def) >= 6) {
      alerts.push({
        severity: "tip",
        title: `Vantagem do teu Ataque (${own.att} vs DEF ${opponent.def})`,
        detail:
          "Superioridade clara no último terço: podes subir Pressão/Estilo e explorar Pelas Alas ou Jogo de Passes.",
      });
    }
  }

  return {
    sectors,
    alerts,
    suggestsMidfieldOverload,
    suggestsDisableOffside,
    suggestsShootOnSight,
  };
}

export type CoherenceGrade = "OTIMO" | "ATENCAO" | "CRITICO";

export interface CoherenceIssue {
  code:
    | "MAN_MARKING_OFFSIDE"
    | "LOW_BLOCK_OFFSIDE"
    | "STYLE_SLIDER_BAND"
    | "HIGH_PRESS_STRICT_REF"
    | "MIDFIELD_PUSH_UNDERDOG";
  severity: "critical" | "warning";
  penalty: number;
  title: string;
  detail: string;
}

export interface TacticCoherenceInput {
  formation: Formation;
  playStyle: PlayStyle;
  marking: MarkingType;
  offsideTrap: boolean;
  sliders: TacticalSliders;
  aggression: AggressionLevel;
  lineInstructions: LineInstructions;
  refereeSeverity?: RefereeSeverity;
  squadStrength?: SquadStrength;
  ownDefRating?: number | null;
  opponentAttRating?: number | null;
}

export interface TacticCoherenceResult {
  score: number;
  grade: CoherenceGrade;
  issues: CoherenceIssue[];
}

export function evaluateTacticCoherence(
  config: TacticCoherenceInput
): TacticCoherenceResult {
  const issues: CoherenceIssue[] = [];

  // 1. Critical (-35): Homem-a-Homem + Fora-de-Jogo = Sim
  if (config.marking === "Homem" && config.offsideTrap) {
    issues.push({
      code: "MAN_MARKING_OFFSIDE",
      severity: "critical",
      penalty: 35,
      title: "Homem-a-Homem + Fora-de-Jogo ativo",
      detail:
        "Marcação individual quebra o alinhamento da linha defensiva — desliga o Fora-de-Jogo ou muda para Marcação à Zona.",
    });
  }

  // 2. Critical (-30): 5/6 defenders OR Contra-ataque + Fora-de-Jogo = Sim
  const isFiveOrSixBack = /^[56]-/.test(config.formation);
  const isCounterStyle = config.playStyle === "Contra-ataque";
  if ((isFiveOrSixBack || isCounterStyle) && config.offsideTrap) {
    issues.push({
      code: "LOW_BLOCK_OFFSIDE",
      severity: "critical",
      penalty: 30,
      title: isFiveOrSixBack
        ? `Linha de ${config.formation.slice(0, 1)} defesas com Fora-de-Jogo ativo`
        : "Contra-Ataque com Fora-de-Jogo ativo",
      detail:
        "Blocos recuados (5/6 defesas ou Contra-Ataque) jogam baixo; ativar a armadilha de fora-de-jogo abre bolas mortais nas costas.",
    });
  }

  // 3. Warning (-15): Sliders outside safe band for chosen Play Style
  if (
    config.playStyle === "Jogo de Passes" &&
    (config.sliders.tempo < 40 || config.sliders.tempo > 60)
  ) {
    issues.push({
      code: "STYLE_SLIDER_BAND",
      severity: "warning",
      penalty: 15,
      title: `Tempo (${config.sliders.tempo}) fora da banda do Jogo de Passes`,
      detail:
        "Banda segura para Jogo de Passes: Tempo entre 40 e 60 para manter posse controlada sem precipitar passes.",
    });
  } else if (
    config.playStyle === "Pelas Alas" &&
    (config.sliders.tempo < 44 || config.sliders.tempo > 74)
  ) {
    issues.push({
      code: "STYLE_SLIDER_BAND",
      severity: "warning",
      penalty: 15,
      title: `Tempo (${config.sliders.tempo}) fora da banda de Pelas Alas`,
      detail:
        "Banda segura para Pelas Alas: Tempo entre 44 e 74 para equilibrar amplitude e precisão dos cruzamentos.",
    });
  } else if (
    config.playStyle === "Contra-ataque" &&
    (config.sliders.style > 45 || config.sliders.tempo < 65)
  ) {
    issues.push({
      code: "STYLE_SLIDER_BAND",
      severity: "warning",
      penalty: 15,
      title: `Sliders desalinhados do Contra-Ataque (E:${config.sliders.style} / T:${config.sliders.tempo})`,
      detail:
        "Banda segura para Contra-Ataque: Estilo ≤ 45 (bloco baixo) e Tempo ≥ 65 (transição rápida).",
    });
  }

  // 4. Warning (-20): Pressing > 60 + Agressivo/Bruto with Laranja/Vermelho referee
  const isStrictRef =
    config.refereeSeverity === "Laranja" ||
    config.refereeSeverity === "Vermelho";
  const isHighAggression =
    config.aggression === "Agressivo" || config.aggression === "Bruto";
  if (config.sliders.pressing > 60 && isHighAggression && isStrictRef) {
    issues.push({
      code: "HIGH_PRESS_STRICT_REF",
      severity: "warning",
      penalty: 20,
      title: `Risco de cartões: Pressão ${config.sliders.pressing} + ${config.aggression} (Árbitro ${config.refereeSeverity})`,
      detail:
        "Pressão alta combinada com desarme agressivo sob árbitro rigoroso dispara o risco de expulsão ou penálti.",
    });
  }

  // 5. Warning (-15): Médios = Avançar (Apoiar avançados) when underdog OR opp ATT >= own DEF + 8
  const isInferiorStrength =
    config.squadStrength === "Inferior" ||
    config.squadStrength === "Muito Inferior";
  const hasHeavyAttGap =
    isValidRating(config.opponentAttRating) &&
    isValidRating(config.ownDefRating) &&
    config.opponentAttRating >= config.ownDefRating + 8;

  if (
    config.lineInstructions.midfield === "Avançar" &&
    (isInferiorStrength || hasHeavyAttGap)
  ) {
    issues.push({
      code: "MIDFIELD_PUSH_UNDERDOG",
      severity: "warning",
      penalty: 15,
      title: "Médios a Apoiar Avançados em desvantagem defensiva",
      detail:
        "Subir o meio-campo contra um adversário superior (ou ATA rival ≥ tua DEF + 8) deixa os centrais expostos; prefere Manter Posição ou Proteger a Defesa.",
    });
  }

  const totalPenalty = issues.reduce((acc, item) => acc + item.penalty, 0);
  const score = clamp(100 - totalPenalty, 0, 100);
  const hasCritical = issues.some((i) => i.severity === "critical");

  const grade: CoherenceGrade =
    score >= 80 && !hasCritical
      ? "OTIMO"
      : score >= 55
        ? "ATENCAO"
        : "CRITICO";

  return { score, grade, issues };
}

export function applyMetaOverridesToMatrix(
  baseConfig: TacticsMatrixConfig,
  overrides: readonly Pick<
    MetaOverrideInput,
    | "rivalFormation"
    | "strengthTier"
    | "formation"
    | "playStyle"
    | "attackLine"
    | "midfieldLine"
    | "defenseLine"
    | "marking"
    | "offsideTrap"
    | "sliderPressing"
    | "sliderStyle"
    | "sliderTempo"
    | "notes"
    | "metaVersion"
  >[]
): TacticsMatrixConfig {
  if (overrides.length === 0) {
    return baseConfig;
  }

  const merged: TacticsMatrixConfig = structuredClone(baseConfig);
  const latestVersion = overrides[0]?.metaVersion;
  if (latestVersion) {
    merged.metaVersion = `${baseConfig.metaVersion}+${latestVersion}`;
  }

  for (const ov of overrides) {
    const rule = merged.formations[ov.rivalFormation];
    if (!rule) continue;

    const templatePatch = {
      formation: ov.formation,
      playStyle: ov.playStyle,
      lineInstructions: {
        attack: ov.attackLine,
        midfield: ov.midfieldLine,
        defense: ov.defenseLine,
      },
      marking: ov.marking,
      offsideTrap: ov.offsideTrap,
      baseSliders: {
        pressing: clamp(ov.sliderPressing, 0, 100),
        style: clamp(ov.sliderStyle, 0, 100),
        tempo: clamp(ov.sliderTempo, 0, 100),
      },
      rationale:
        ov.notes && ov.notes.trim().length > 0
          ? `[Meta Override] ${ov.notes.trim()}`
          : `[Meta Override ${ov.metaVersion ?? "custom"}] Regra personalizada aplicada contra ${ov.rivalFormation}.`,
    };

    if (ov.strengthTier === "all" || ov.strengthTier === "favorable") {
      rule.favorable = { ...templatePatch };
    }
    if (ov.strengthTier === "all" || ov.strengthTier === "underdog") {
      rule.underdog = { ...templatePatch };
    }
  }

  return merged;
}
