import { getMaxAllowedListPrice } from "@/lib/market-engine";

export const PLAYER_POSITIONS = ["ATA", "MED", "DEF", "GR"] as const;
export type PlayerPosition = (typeof PLAYER_POSITIONS)[number];

export const TRANSFER_STATUSES = ["LISTED", "SOLD"] as const;
export type TransferStatus = (typeof TRANSFER_STATUSES)[number];

export interface TransferSlotSummary {
  id: string;
  slotNumber: number;
  clubName: string;
  league: string;
}

export interface TransferTradeDTO {
  id: string;
  slotId: string;
  slot?: TransferSlotSummary;
  createdAt: string;
  updatedAt: string;

  playerName: string;
  position: PlayerPosition;
  age: number;
  overall: number;

  baseValue: number;
  buyPrice: number;
  listPrice: number;
  soldPrice: number | null;

  status: TransferStatus;
  listedAt: string;
  soldAt: string | null;
  notes: string | null;
}

export interface TransferCreatePayload {
  slotId: string;
  playerName: string;
  position: PlayerPosition;
  age: number;
  overall: number;
  baseValue: number;
  buyPrice: number;
  listPrice: number;
  soldPrice?: number | null;
  status?: TransferStatus;
  listedAt?: string;
  soldAt?: string | null;
  notes?: string | null;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function isIncluded<T extends string>(
  list: readonly T[],
  value: unknown
): value is T {
  return typeof value === "string" && (list as readonly string[]).includes(value);
}

function parsePositiveFloat(
  value: unknown,
  label: string,
  min = 0.1,
  max = 500
): { ok: true; value: number } | { ok: false; error: string } {
  const n =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number(value.replace(",", "."))
        : NaN;
  if (!Number.isFinite(n) || n < min || n > max) {
    return {
      ok: false,
      error: `${label} deve ser um valor em M€ entre ${min} e ${max}.`,
    };
  }
  return { ok: true, value: round2(n) };
}

function parseIntInRange(
  value: unknown,
  label: string,
  min: number,
  max: number
): { ok: true; value: number } | { ok: false; error: string } {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    return {
      ok: false,
      error: `${label} deve ser um número inteiro entre ${min} e ${max}.`,
    };
  }
  return { ok: true, value: n };
}

export function validateTransferCreate(
  body: Record<string, unknown>
):
  | {
      ok: true;
      data: {
        slotId: string;
        playerName: string;
        position: PlayerPosition;
        age: number;
        overall: number;
        baseValue: number;
        buyPrice: number;
        listPrice: number;
        soldPrice: number | null;
        status: TransferStatus;
        listedAt: Date;
        soldAt: Date | null;
        notes: string | null;
      };
    }
  | { ok: false; error: string } {
  if (typeof body.slotId !== "string" || body.slotId.trim().length === 0) {
    return { ok: false, error: "Seleciona um slot válido." };
  }

  if (
    typeof body.playerName !== "string" ||
    body.playerName.trim().length < 2
  ) {
    return {
      ok: false,
      error: "O nome do jogador deve ter pelo menos 2 caracteres.",
    };
  }

  if (!isIncluded(PLAYER_POSITIONS, body.position)) {
    return { ok: false, error: "Posição inválida (ATA, MED, DEF ou GR)." };
  }

  const ageCheck = parseIntInRange(body.age, "Idade", 15, 45);
  if (!ageCheck.ok) return ageCheck;

  const ovrCheck = parseIntInRange(body.overall, "Overall", 40, 140);
  if (!ovrCheck.ok) return ovrCheck;

  const baseCheck = parsePositiveFloat(body.baseValue, "Valor base");
  if (!baseCheck.ok) return baseCheck;

  const buyCheck = parsePositiveFloat(body.buyPrice, "Preço de compra");
  if (!buyCheck.ok) return buyCheck;

  const listCheck = parsePositiveFloat(body.listPrice, "Preço de venda");
  if (!listCheck.ok) return listCheck;

  const maxAllowed = getMaxAllowedListPrice(baseCheck.value);
  if (listCheck.value > maxAllowed) {
    return {
      ok: false,
      error: `O preço de venda não pode exceder o teto do OSM de 2.5× o valor base (até ${maxAllowed.toFixed(2)}M€ com margem de arredondamento).`,
    };
  }

  const status: TransferStatus = isIncluded(TRANSFER_STATUSES, body.status)
    ? body.status
    : "LISTED";

  let soldPrice: number | null = null;
  let soldAt: Date | null = null;

  if (status === "SOLD") {
    const soldCheck = parsePositiveFloat(
      body.soldPrice ?? listCheck.value,
      "Preço vendido"
    );
    if (!soldCheck.ok) return soldCheck;
    soldPrice = soldCheck.value;
    soldAt =
      typeof body.soldAt === "string" && !Number.isNaN(new Date(body.soldAt).getTime())
        ? new Date(body.soldAt)
        : new Date();
  }

  const listedAt =
    typeof body.listedAt === "string" && !Number.isNaN(new Date(body.listedAt).getTime())
      ? new Date(body.listedAt)
      : new Date();

  const notes =
    typeof body.notes === "string" && body.notes.trim().length > 0
      ? body.notes.trim().slice(0, 400)
      : null;

  return {
    ok: true,
    data: {
      slotId: body.slotId.trim(),
      playerName: body.playerName.trim().slice(0, 60),
      position: body.position,
      age: ageCheck.value,
      overall: ovrCheck.value,
      baseValue: baseCheck.value,
      buyPrice: buyCheck.value,
      listPrice: listCheck.value,
      soldPrice,
      status,
      listedAt,
      soldAt,
      notes,
    },
  };
}

export function validateTransferUpdate(
  body: Record<string, unknown>,
  existing: { baseValue: number; listPrice: number; status: string }
):
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; error: string } {
  const data: Record<string, unknown> = {};

  if (body.playerName !== undefined) {
    if (
      typeof body.playerName !== "string" ||
      body.playerName.trim().length < 2
    ) {
      return {
        ok: false,
        error: "O nome do jogador deve ter pelo menos 2 caracteres.",
      };
    }
    data.playerName = body.playerName.trim().slice(0, 60);
  }

  if (body.position !== undefined) {
    if (!isIncluded(PLAYER_POSITIONS, body.position)) {
      return { ok: false, error: "Posição inválida." };
    }
    data.position = body.position;
  }

  if (body.age !== undefined) {
    const check = parseIntInRange(body.age, "Idade", 15, 45);
    if (!check.ok) return check;
    data.age = check.value;
  }

  if (body.overall !== undefined) {
    const check = parseIntInRange(body.overall, "Overall", 40, 140);
    if (!check.ok) return check;
    data.overall = check.value;
  }

  let effectiveBaseValue = existing.baseValue;
  if (body.baseValue !== undefined) {
    const check = parsePositiveFloat(body.baseValue, "Valor base");
    if (!check.ok) return check;
    effectiveBaseValue = check.value;
    data.baseValue = check.value;
  }

  if (body.buyPrice !== undefined) {
    const check = parsePositiveFloat(body.buyPrice, "Preço de compra");
    if (!check.ok) return check;
    data.buyPrice = check.value;
  }

  const maxAllowed = getMaxAllowedListPrice(effectiveBaseValue);
  if (body.listPrice !== undefined) {
    const check = parsePositiveFloat(body.listPrice, "Preço de venda");
    if (!check.ok) return check;
    if (check.value > maxAllowed) {
      return {
        ok: false,
        error: `O preço de venda não pode exceder 2.5× o valor base (até ${maxAllowed.toFixed(2)}M€ com margem de arredondamento).`,
      };
    }
    data.listPrice = check.value;
  }

  if (body.status !== undefined) {
    if (!isIncluded(TRANSFER_STATUSES, body.status)) {
      return { ok: false, error: "Estado inválido (LISTED ou SOLD)." };
    }
    data.status = body.status;

    if (body.status === "SOLD") {
      const targetSold =
        body.soldPrice !== undefined
          ? body.soldPrice
          : (data.listPrice ?? existing.listPrice);
      const check = parsePositiveFloat(targetSold, "Preço vendido");
      if (!check.ok) return check;
      data.soldPrice = check.value;
      data.soldAt =
        typeof body.soldAt === "string" &&
        !Number.isNaN(new Date(body.soldAt).getTime())
          ? new Date(body.soldAt)
          : new Date();
    } else if (body.status === "LISTED") {
      data.soldPrice = null;
      data.soldAt = null;
    }
  } else if (body.soldPrice !== undefined) {
    const check = parsePositiveFloat(body.soldPrice, "Preço vendido");
    if (!check.ok) return check;
    data.soldPrice = check.value;
  }

  if (body.notes !== undefined) {
    data.notes =
      typeof body.notes === "string" && body.notes.trim().length > 0
        ? body.notes.trim().slice(0, 400)
        : null;
  }

  return { ok: true, data };
}
