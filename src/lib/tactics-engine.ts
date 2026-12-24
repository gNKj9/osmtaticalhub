import defaultMatrixJson from "@/config/tactics-matrix.json";
import type {
  AppliedModifiers,
  LineInstructions,
  SquadStrength,
  TacticalInput,
  TacticalRecommendation,
  TacticalSliders,
  TacticsMatrixConfig,
  TacticSetup,
} from "@/lib/tactics-types";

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

function shouldUseUnderdogProfile(input: TacticalInput): boolean {
  if (
    input.squadStrength === "Inferior" ||
    input.squadStrength === "Muito Inferior"
  ) {
    return true;
  }

  if (input.squadStrength === "Equilibrado") {
    if (input.opponentTrainingCamp) return true;
    if (input.venue === "Fora" && input.opponentStadiumLevel >= 2) return true;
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
  const profileUsed = shouldUseUnderdogProfile(input) ? "underdog" : "favorable";
  const baseTemplate = formationRule[profileUsed];

  const { min, max } = config.sliderBounds;

  const rawPrimarySliders = addSliders(
    baseTemplate.baseSliders,
    strengthMod,
    venueMod,
    stadiumMod,
    styleMod.sliderDelta,
    campMod
  );
  const primarySliders = clampSliders(rawPrimarySliders, min, max);

  const primaryMarking = styleMod.preferredMarking ?? baseTemplate.marking;
  const primaryOffsideTrap =
    styleMod.forceDisableOffsideTrap ||
    (input.opponentTrainingCamp &&
      !(input.squadStrength === "Muito Superior" && input.venue === "Casa"))
      ? false
      : baseTemplate.offsideTrap;

  const primaryLines = adjustLineInstructionsForContext(
    baseTemplate.lineInstructions,
    input
  );

  const contextSummary = buildContextSummary(input);

  const primary: TacticSetup = {
    label: "Recomendada",
    formation: baseTemplate.formation,
    playStyle: baseTemplate.playStyle,
    lineInstructions: primaryLines,
    marking: primaryMarking,
    offsideTrap: primaryOffsideTrap,
    sliders: primarySliders,
    aggression: refereeRule.primary,
    rationale: `${baseTemplate.rationale} Sliders ajustados para ${contextSummary}. ${styleMod.note}`,
  };

  // Conservative alternative: guaranteed <= primary on pressing & style
  const rawConservativeSliders = addSliders(
    primarySliders,
    formationRule.conservative.sliderDelta
  );
  const conservativeSliders: TacticalSliders = {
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

  const conservativeOffsideTrap = styleMod.forceDisableOffsideTrap
    ? false
    : formationRule.conservative.offsideTrap;

  const conservative: TacticSetup = {
    label: "Alternativa Conservadora",
    formation: formationRule.conservative.formation,
    playStyle: formationRule.conservative.playStyle,
    lineInstructions: { ...formationRule.conservative.lineInstructions },
    marking: styleMod.preferredMarking ?? formationRule.conservative.marking,
    offsideTrap: conservativeOffsideTrap,
    sliders: conservativeSliders,
    aggression: refereeRule.conservative,
    rationale: `${formationRule.conservative.rationale} Ideal se quiseres minimizar risco defensivo e gerir vantagem ou empatar fora.`,
  };

  // Offensive alternative: guaranteed >= primary on pressing & style
  const rawOffensiveSliders = addSliders(
    primarySliders,
    formationRule.offensive.sliderDelta
  );
  const offensiveSliders: TacticalSliders = {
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

  const offensiveOffsideTrap =
    styleMod.forceDisableOffsideTrap || input.opponentTrainingCamp
      ? false
      : formationRule.offensive.offsideTrap;

  const offensive: TacticSetup = {
    label: "Alternativa Ofensiva",
    formation: formationRule.offensive.formation,
    playStyle: formationRule.offensive.playStyle,
    lineInstructions: { ...formationRule.offensive.lineInstructions },
    marking: formationRule.offensive.marking,
    offsideTrap: offensiveOffsideTrap,
    sliders: offensiveSliders,
    aggression: refereeRule.offensive,
    rationale: `${formationRule.offensive.rationale} Opção para procurar a vitória obrigatória ou anular desvantagem pontual.`,
  };

  const alerts: string[] = [];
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
