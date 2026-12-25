import { z } from "zod";

export const SQUAD_POSITIONS = [
  "GR",
  "DE",
  "DC",
  "DD",
  "MCD",
  "MC",
  "ME",
  "MD",
  "MCO",
  "EE",
  "PL",
  "ED",
] as const;

export type SquadPosition = (typeof SQUAD_POSITIONS)[number];

export const SQUAD_SECTORS = ["GR", "DEF", "MED", "ATA"] as const;
export type SquadSector = (typeof SQUAD_SECTORS)[number];

export const SECTOR_SORT_ORDER: Record<SquadSector, number> = {
  GR: 0,
  DEF: 1,
  MED: 2,
  ATA: 3,
};

export function inferSectorFromPosition(position: SquadPosition): SquadSector {
  if (position === "GR") return "GR";
  if (position === "DE" || position === "DC" || position === "DD") return "DEF";
  if (position === "EE" || position === "PL" || position === "ED") return "ATA";
  return "MED";
}

const POSITION_ALIASES: Record<string, SquadPosition> = {
  GR: "GR",
  GK: "GR",
  DE: "DE",
  LB: "DE",
  DC: "DC",
  CB: "DC",
  DD: "DD",
  RB: "DD",
  MCD: "MCD",
  CDM: "MCD",
  DM: "MCD",
  MC: "MC",
  CM: "MC",
  ME: "ME",
  LM: "ME",
  MD: "MD",
  RM: "MD",
  MCO: "MCO",
  CAM: "MCO",
  AM: "MCO",
  EE: "EE",
  LW: "EE",
  PL: "PL",
  ST: "PL",
  CF: "PL",
  ED: "ED",
  RW: "ED",
};

export function normalizeSquadPosition(raw: string): SquadPosition | null {
  const key = raw.trim().toUpperCase();
  return POSITION_ALIASES[key] ?? null;
}

export const squadPlayerCreateSchema = z
  .object({
    name: z.string().trim().min(1, "Nome é obrigatório").max(80),
    position: z.enum(SQUAD_POSITIONS),
    sector: z.enum(SQUAD_SECTORS).optional(),
    attack: z.coerce.number().int().min(1).max(150),
    defense: z.coerce.number().int().min(1).max(150),
    overall: z.coerce.number().int().min(1).max(150),
    age: z.coerce.number().int().min(15).max(48),
    condition: z.coerce.number().int().min(0).max(100).optional().default(100),
    isListed: z.boolean().optional().default(false),
    isTraining: z.boolean().optional().default(false),
    isSuspended: z.boolean().optional().default(false),
    isInjured: z.boolean().optional().default(false),
    nationality: z
      .string()
      .trim()
      .max(50)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
  })
  .transform((data) => ({
    ...data,
    sector: data.sector ?? inferSectorFromPosition(data.position),
  }));

export type SquadPlayerCreateInput = z.infer<typeof squadPlayerCreateSchema>;

export const squadPlayerPatchSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    position: z.enum(SQUAD_POSITIONS).optional(),
    sector: z.enum(SQUAD_SECTORS).optional(),
    attack: z.coerce.number().int().min(1).max(150).optional(),
    defense: z.coerce.number().int().min(1).max(150).optional(),
    overall: z.coerce.number().int().min(1).max(150).optional(),
    age: z.coerce.number().int().min(15).max(48).optional(),
    condition: z.coerce.number().int().min(0).max(100).optional(),
    isListed: z.boolean().optional(),
    isTraining: z.boolean().optional(),
    isSuspended: z.boolean().optional(),
    isInjured: z.boolean().optional(),
    nationality: z
      .string()
      .trim()
      .max(50)
      .nullable()
      .optional()
      .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
  })
  .transform((data) => {
    if (data.position && !data.sector) {
      return {
        ...data,
        sector: inferSectorFromPosition(data.position),
      };
    }
    return data;
  });

export type SquadPlayerPatchInput = z.infer<typeof squadPlayerPatchSchema>;

export const squadBulkImportSchema = z.object({
  mode: z.enum(["merge", "replace"]).optional().default("merge"),
  players: z.array(squadPlayerCreateSchema).min(1).max(60),
});

export interface SquadPlayerDTO {
  id: string;
  slotId: string;
  name: string;
  position: SquadPosition;
  sector: SquadSector;
  attack: number;
  defense: number;
  overall: number;
  age: number;
  condition: number;
  isListed: boolean;
  isTraining: boolean;
  isSuspended: boolean;
  isInjured: boolean;
  nationality: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Parses pasted squad lines in format:
 *   Nome | Pos | Ata | Def | OVR | Idade | Nacionalidade
 * Also supports semicolon/tab delimiters and ignores blank/header lines.
 */
export function parseSquadTextLines(rawText: string): {
  players: SquadPlayerCreateInput[];
  errors: string[];
} {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const players: SquadPlayerCreateInput[] = [];
  const errors: string[] = [];

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx]!;
    const sep = line.includes("|")
      ? "|"
      : line.includes(";")
        ? ";"
        : line.includes("\t")
          ? "\t"
          : ",";
    const cols = line.split(sep).map((c) => c.trim());

    // Skip header row if detected
    if (
      idx === 0 &&
      cols[0] &&
      /^(nome|player|jogador)/i.test(cols[0])
    ) {
      continue;
    }

    if (cols.length < 6) {
      errors.push(
        `Linha ${idx + 1}: formato inválido (esperado: Nome | Pos | Ata | Def | OVR | Idade | Nacionalidade).`
      );
      continue;
    }

    const pos = normalizeSquadPosition(cols[1] ?? "");
    if (!pos) {
      errors.push(`Linha ${idx + 1}: posição desconhecida "${cols[1] ?? ""}".`);
      continue;
    }

    const parsed = squadPlayerCreateSchema.safeParse({
      name: cols[0],
      position: pos,
      attack: cols[2],
      defense: cols[3],
      overall: cols[4],
      age: cols[5],
      nationality: cols[6] ?? null,
    });

    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      errors.push(
        `Linha ${idx + 1} (${cols[0] ?? "?"}): ${issue?.message ?? "valores inválidos"}.`
      );
      continue;
    }

    players.push(parsed.data);
  }

  return { players, errors };
}
