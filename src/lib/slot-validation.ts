export const MAX_SLOTS = 4;

export interface SlotDTO {
  id: string;
  slotNumber: number;
  clubName: string;
  league: string;
  objective: string;
  squadValue: number;
  simulationTime: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SlotPayload {
  slotNumber?: number;
  clubName: string;
  league: string;
  objective: string;
  squadValue: number;
  simulationTime: string;
  isActive?: boolean;
}

const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function validateSlotInput(
  body: Record<string, unknown>,
  partial = false
): { ok: true; data: Partial<SlotPayload> } | { ok: false; error: string } {
  const data: Partial<SlotPayload> = {};

  if (!partial || body.clubName !== undefined) {
    if (typeof body.clubName !== "string" || body.clubName.trim().length < 2) {
      return { ok: false, error: "O nome do clube deve ter pelo menos 2 caracteres." };
    }
    data.clubName = body.clubName.trim().slice(0, 60);
  }

  if (!partial || body.league !== undefined) {
    if (typeof body.league !== "string" || body.league.trim().length < 2) {
      return { ok: false, error: "Indica uma liga válida." };
    }
    data.league = body.league.trim().slice(0, 60);
  }

  if (!partial || body.objective !== undefined) {
    if (typeof body.objective !== "string" || body.objective.trim().length < 1) {
      return { ok: false, error: "Indica o objetivo do clube (ex: 1º, 4º, 7º)." };
    }
    data.objective = body.objective.trim().slice(0, 24);
  }

  if (!partial || body.squadValue !== undefined) {
    const parsed =
      typeof body.squadValue === "number"
        ? body.squadValue
        : typeof body.squadValue === "string"
          ? Number(body.squadValue.replace(",", "."))
          : NaN;

    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100000) {
      return {
        ok: false,
        error: "O valor do plantel (M€) deve ser um número válido (>= 0).",
      };
    }
    data.squadValue = Math.round(parsed * 10) / 10;
  }

  if (!partial || body.simulationTime !== undefined) {
    if (
      typeof body.simulationTime !== "string" ||
      !TIME_REGEX.test(body.simulationTime.trim())
    ) {
      return {
        ok: false,
        error: "A hora da simulação deve estar no formato HH:MM (ex: 20:00).",
      };
    }
    data.simulationTime = body.simulationTime.trim();
  }

  if (body.slotNumber !== undefined) {
    const slotNum = Number(body.slotNumber);
    if (!Number.isInteger(slotNum) || slotNum < 1 || slotNum > MAX_SLOTS) {
      return { ok: false, error: "Número de slot inválido (1 a 4)." };
    }
    data.slotNumber = slotNum;
  }

  if (body.isActive !== undefined) {
    if (typeof body.isActive !== "boolean") {
      return { ok: false, error: "Campo isActive inválido." };
    }
    data.isActive = body.isActive;
  }

  return { ok: true, data };
}
