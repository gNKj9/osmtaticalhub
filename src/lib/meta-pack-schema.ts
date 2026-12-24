import { z } from "zod";
import {
  OPPONENT_FORMATIONS,
  PLAY_STYLES,
  type AttackInstruction,
  type DefenseInstruction,
  type Formation,
  type MarkingType,
  type MidfieldInstruction,
  type PlayStyle,
} from "@/lib/tactics-types";

export const OVERRIDE_STRENGTH_TIERS = [
  "favorable",
  "underdog",
  "all",
] as const;
export type OverrideStrengthTier = (typeof OVERRIDE_STRENGTH_TIERS)[number];

const ATTACK_LINES: readonly [AttackInstruction, ...AttackInstruction[]] = [
  "Apenas Ataque",
  "Apoiar Meio-Campo",
  "Defender Profundo",
];

const MIDFIELD_LINES: readonly [MidfieldInstruction, ...MidfieldInstruction[]] = [
  "Avançar",
  "Manter Posição",
  "Proteger a Defesa",
];

const DEFENSE_LINES: readonly [DefenseInstruction, ...DefenseInstruction[]] = [
  "Defender Profundo",
  "Apoiar Meio-Campo",
  "Laterais Ofensivos",
];

const MARKING_OPTIONS: readonly [MarkingType, ...MarkingType[]] = [
  "Zona",
  "Homem",
];

export const metaOverrideInputSchema = z.object({
  rivalFormation: z.enum(OPPONENT_FORMATIONS as unknown as [Formation, ...Formation[]]),
  strengthTier: z.enum(OVERRIDE_STRENGTH_TIERS),
  formation: z.enum(OPPONENT_FORMATIONS as unknown as [Formation, ...Formation[]]),
  playStyle: z.enum(PLAY_STYLES as unknown as [PlayStyle, ...PlayStyle[]]),
  attackLine: z.enum(ATTACK_LINES),
  midfieldLine: z.enum(MIDFIELD_LINES),
  defenseLine: z.enum(DEFENSE_LINES),
  marking: z.enum(MARKING_OPTIONS),
  offsideTrap: z.boolean(),
  sliderPressing: z.coerce.number().int().min(0).max(100),
  sliderStyle: z.coerce.number().int().min(0).max(100),
  sliderTempo: z.coerce.number().int().min(0).max(100),
  notes: z.string().trim().max(400).nullable().optional(),
  metaVersion: z.string().trim().min(1).max(40).optional().default("custom"),
});

export type MetaOverrideInput = z.infer<typeof metaOverrideInputSchema>;

export interface TacticMetaOverrideDTO extends MetaOverrideInput {
  id: string;
  notes: string | null;
  metaVersion: string;
  createdAt: string;
  updatedAt: string;
}

export const metaPackSchema = z.object({
  schemaVersion: z.literal("osm-meta-pack/v1"),
  metaVersion: z.string().trim().min(1).max(40),
  exportedAt: z.string().optional(),
  overrides: z.array(metaOverrideInputSchema).min(1).max(60),
});

export type MetaPackPayload = z.infer<typeof metaPackSchema>;

export function buildMetaPackExport(
  overrides: readonly TacticMetaOverrideDTO[],
  metaVersion = "2026.2-custom"
): MetaPackPayload {
  return {
    schemaVersion: "osm-meta-pack/v1",
    metaVersion,
    exportedAt: new Date().toISOString(),
    overrides: overrides.map((o) => ({
      rivalFormation: o.rivalFormation,
      strengthTier: o.strengthTier,
      formation: o.formation,
      playStyle: o.playStyle,
      attackLine: o.attackLine,
      midfieldLine: o.midfieldLine,
      defenseLine: o.defenseLine,
      marking: o.marking,
      offsideTrap: o.offsideTrap,
      sliderPressing: o.sliderPressing,
      sliderStyle: o.sliderStyle,
      sliderTempo: o.sliderTempo,
      notes: o.notes ?? null,
      metaVersion: o.metaVersion || metaVersion,
    })),
  };
}

export function parseMetaPackJson(
  raw: unknown
): { ok: true; data: MetaPackPayload } | { ok: false; error: string } {
  const result = metaPackSchema.safeParse(raw);
  if (!result.success) {
    const first = result.error.issues[0];
    const path = first?.path.length ? `${first.path.join(".")}: ` : "";
    return {
      ok: false,
      error: `Meta Pack inválido — ${path}${first?.message ?? "verifica a estrutura JSON."}`,
    };
  }
  return { ok: true, data: result.data };
}
