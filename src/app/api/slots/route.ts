import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { MAX_SLOTS, validateSlotInput } from "@/lib/slot-validation";

export async function GET() {
  try {
    const slots = await prisma.slot.findMany({
      orderBy: { slotNumber: "asc" },
    });
    return NextResponse.json({ slots });
  } catch (error) {
    console.error("GET /api/slots error:", error);
    return NextResponse.json(
      { error: "Erro ao carregar os slots." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const validation = validateSlotInput(body, false);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const existingSlots = await prisma.slot.findMany({
      orderBy: { slotNumber: "asc" },
    });

    if (existingSlots.length >= MAX_SLOTS) {
      return NextResponse.json(
        { error: `Limite máximo de ${MAX_SLOTS} clubes ativos atingido.` },
        { status: 400 }
      );
    }

    const usedNumbers = new Set(existingSlots.map((s) => s.slotNumber));
    let targetSlotNumber = validation.data.slotNumber;

    if (targetSlotNumber !== undefined) {
      if (usedNumbers.has(targetSlotNumber)) {
        return NextResponse.json(
          { error: `O Slot ${targetSlotNumber} já está ocupado.` },
          { status: 409 }
        );
      }
    } else {
      for (let i = 1; i <= MAX_SLOTS; i += 1) {
        if (!usedNumbers.has(i)) {
          targetSlotNumber = i;
          break;
        }
      }
    }

    if (!targetSlotNumber) {
      return NextResponse.json(
        { error: "Não existem slots livres." },
        { status: 400 }
      );
    }

    const shouldActivate =
      existingSlots.length === 0 || validation.data.isActive === true;

    const created = await prisma.$transaction(async (tx) => {
      if (shouldActivate) {
        await tx.slot.updateMany({
          data: { isActive: false },
        });
      }

      return tx.slot.create({
        data: {
          slotNumber: targetSlotNumber,
          clubName: validation.data.clubName!,
          league: validation.data.league!,
          objective: validation.data.objective!,
          squadValue: validation.data.squadValue!,
          simulationTime: validation.data.simulationTime!,
          isActive: shouldActivate,
          ...(validation.data.clubFunds !== undefined && {
            clubFunds: validation.data.clubFunds,
          }),
          ...(validation.data.overallRating !== undefined && {
            overallRating: validation.data.overallRating,
          }),
          ...(validation.data.attRating !== undefined && {
            attRating: validation.data.attRating,
          }),
          ...(validation.data.midRating !== undefined && {
            midRating: validation.data.midRating,
          }),
          ...(validation.data.defRating !== undefined && {
            defRating: validation.data.defRating,
          }),
          ...(validation.data.gkRating !== undefined && {
            gkRating: validation.data.gkRating,
          }),
          ...(validation.data.pitchLevel !== undefined && {
            pitchLevel: validation.data.pitchLevel,
          }),
          ...(validation.data.trainingGroundLevel !== undefined && {
            trainingGroundLevel: validation.data.trainingGroundLevel,
          }),
        },
      });
    });

    return NextResponse.json({ slot: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/slots error:", error);
    return NextResponse.json(
      { error: "Erro ao criar o slot." },
      { status: 500 }
    );
  }
}
