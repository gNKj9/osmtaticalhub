import scoutPresetsJson from "@/data/scout-presets.json";

export type ScoutPositionCode = "ATA" | "MED" | "DEF" | "GR";

export interface ScoutCriteria {
  position: ScoutPositionCode;
  style: string;
  quality: string;
  age: string;
  league: string;
  nationality: string;
}

export interface ScoutPositionOption {
  code: ScoutPositionCode;
  label: string;
  styles: string[];
}

export interface ScoutQualityOption {
  id: string;
  label: string;
  minM: number;
  maxM: number;
}

export interface ScoutAgeOption {
  id: string;
  label: string;
  valueFactor: number;
}

export interface ScoutPreset {
  id: string;
  name: string;
  badge: string;
  description: string;
  criteria: ScoutCriteria;
  tip: string;
}

export interface ScoutCatalog {
  metaVersion: string;
  positions: ScoutPositionOption[];
  qualities: ScoutQualityOption[];
  ages: ScoutAgeOption[];
  leagues: string[];
  nationalities: string[];
  presets: ScoutPreset[];
}

export interface ScoutFilterCard {
  positionLabel: string;
  style: string;
  quality: string;
  ageLabel: string;
  league: string;
  nationality: string;
  estimatedMinM: number;
  estimatedMaxM: number;
  tip: string;
  copyText: string;
}

export const SCOUT_CATALOG = scoutPresetsJson as unknown as ScoutCatalog;

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function getStylesForPosition(position: ScoutPositionCode): string[] {
  const found = SCOUT_CATALOG.positions.find((p) => p.code === position);
  return found ? found.styles : ["Qualquer"];
}

export function buildScoutFilterCard(
  criteria: ScoutCriteria,
  customTip?: string
): ScoutFilterCard {
  const posObj =
    SCOUT_CATALOG.positions.find((p) => p.code === criteria.position) ??
    SCOUT_CATALOG.positions[0];
  const qualObj =
    SCOUT_CATALOG.qualities.find((q) => q.id === criteria.quality) ??
    SCOUT_CATALOG.qualities[1];
  const ageObj =
    SCOUT_CATALOG.ages.find((a) => a.id === criteria.age) ??
    SCOUT_CATALOG.ages[0];

  const posFactor =
    criteria.position === "ATA"
      ? 1.08
      : criteria.position === "GR"
        ? 0.9
        : 1.0;

  const minM = round1(
    (qualObj?.minM ?? 5) * (ageObj?.valueFactor ?? 1) * posFactor
  );
  const maxM = round1(
    (qualObj?.maxM ?? 12) * (ageObj?.valueFactor ?? 1) * posFactor
  );

  const defaultTip =
    criteria.quality === "75–79" || criteria.quality === "< 75"
      ? "Faixa excelente para flipping rápido (2.2×–2.5×) com risco mínimo de empancar."
      : criteria.quality === "80–84"
        ? "Equilíbrio ideal entre reforço imediato de plantel e boa margem de revenda (1.9×–2.2×)."
        : "Alvos de topo para elevar o onze titular; em flipping, privilegia eventos Transfer Madness.";

  const positionLabel = posObj?.label ?? criteria.position;
  const ageLabel = ageObj?.label ?? criteria.age;
  const tip = customTip ?? defaultTip;

  const copyText = [
    "OSM Olheiro — Filtros Recomendados:",
    `• Posição: ${positionLabel} (${criteria.position})`,
    `• Estilo: ${criteria.style}`,
    `• Qualidade: ${criteria.quality}`,
    `• Idade: ${ageLabel}`,
    `• Liga: ${criteria.league}`,
    `• Nacionalidade: ${criteria.nationality}`,
    `• Valor Estimado: ${minM.toFixed(1)}M€ – ${maxM.toFixed(1)}M€`,
  ].join("\n");

  return {
    positionLabel,
    style: criteria.style,
    quality: criteria.quality,
    ageLabel,
    league: criteria.league,
    nationality: criteria.nationality,
    estimatedMinM: minM,
    estimatedMaxM: maxM,
    tip,
    copyText,
  };
}
