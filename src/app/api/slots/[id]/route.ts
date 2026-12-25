import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { validateSlotInput } from "@/lib/slot-validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;
    const validation = validateSlotInput(body, true);

    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const existing = await prisma.slot.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Slot não encontrado." },
        { status: 404 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (validation.data.isActive === true) {
        await tx.slot.updateMany({
          where: { id: { not: id } },
          data: { isActive: false },
        });
      }

      return tx.slot.update({
        where: { id },
        data: {
          ...(validation.data.clubName !== undefined && {
            clubName: validation.data.clubName,
          }),
          ...(validation.data.league !== undefined && {
            league: validation.data.league,
          }),
          ...(validation.data.objective !== undefined && {
            objective: validation.data.objective,
          }),
          ...(validation.data.squadValue !== undefined && {
            squadValue: validation.data.squadValue,
          }),
          ...(validation.data.simulationTime !== undefined && {
            simulationTime: validation.data.simulationTime,
          }),
          ...(validation.data.isActive !== undefined && {
            isActive: validation.data.isActive,
          }),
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

    return NextResponse.json({ slot: updated });
  } catch (error) {
    console.error("PATCH /api/slots/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar o slot." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;

    const existing = await prisma.slot.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Slot não encontrado." },
        { status: 404 }
      );
    }

    await prisma.$transaction(async (tx) => {
      // Preserve club name snapshot on all MatchLogs before slot deletion (onDelete: SetNull)
      await tx.matchLog.updateMany({
        where: {
          slotId: id,
          clubNameSnapshot: null,
        },
        data: {
          clubNameSnapshot: existing.clubName,
        },
      });

      await tx.slot.delete({ where: { id } });

      if (existing.isActive) {
        const nextSlot = await tx.slot.findFirst({
          orderBy: { slotNumber: "asc" },
        });
        if (nextSlot) {
          await tx.slot.update({
            where: { id: nextSlot.id },
            data: { isActive: true },
          });
        }
      }
    });

    return NextResponse.json({ deletedId: id });
  } catch (error) {
    console.error("DELETE /api/slots/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao remover o slot." },
      { status: 500 }
    );
  }
}
