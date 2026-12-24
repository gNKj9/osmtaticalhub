import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getDurationMinutesForMode,
  type TrainingEventMode,
} from "@/lib/training-engine";
import { TRAINING_SESSION_STATUSES } from "@/lib/training-validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const SLOT_SELECT = {
  id: true,
  slotNumber: true,
  clubName: true,
  league: true,
  simulationTime: true,
  trainingGroundLevel: true,
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const existing = await prisma.trainingSession.findUnique({ where: { id } });

    if (!existing) {
      return NextResponse.json(
        { error: "Sessão de treino não encontrada." },
        { status: 404 }
      );
    }

    const body = (await request.json()) as Record<string, unknown>;

    // Renew cycle immediately with the same player using current event mode duration
    if (body.action === "renew") {
      const config = await prisma.trainingConfig.upsert({
        where: { id: 1 },
        update: {},
        create: { id: 1 },
      });
      const durationMinutes =
        typeof body.durationMinutes === "number" &&
        [120, 240, 480].includes(body.durationMinutes)
          ? body.durationMinutes
          : getDurationMinutesForMode(config.eventMode as TrainingEventMode);

      const now = new Date();
      const endsAt = new Date(now.getTime() + durationMinutes * 60_000);

      const renewed = await prisma.$transaction(async (tx) => {
        await tx.trainingSession.update({
          where: { id },
          data: { status: "COMPLETED" },
        });

        return tx.trainingSession.create({
          data: {
            slotId: existing.slotId,
            sector: existing.sector,
            playerName: existing.playerName,
            playerAge: existing.playerAge,
            overall: existing.overall,
            isStarter: existing.isStarter,
            progressPct: null,
            durationMinutes,
            startedAt: now,
            endsAt,
            status: "ACTIVE",
            notifiedLead: false,
            notifiedDone: false,
          },
          include: { slot: { select: SLOT_SELECT } },
        });
      });

      return NextResponse.json({ session: renewed });
    }

    const data: Record<string, unknown> = {};

    if (body.status !== undefined) {
      if (
        typeof body.status !== "string" ||
        !(TRAINING_SESSION_STATUSES as readonly string[]).includes(body.status)
      ) {
        return NextResponse.json(
          { error: "Estado de sessão inválido." },
          { status: 400 }
        );
      }
      data.status = body.status;
    }

    if (body.remainingMinutes !== undefined) {
      const rem = Number(body.remainingMinutes);
      if (
        !Number.isInteger(rem) ||
        rem < 1 ||
        rem > existing.durationMinutes
      ) {
        return NextResponse.json(
          {
            error: `Minutos restantes deve ser um inteiro entre 1 e ${existing.durationMinutes}.`,
          },
          { status: 400 }
        );
      }
      const now = new Date();
      const endsAt = new Date(now.getTime() + rem * 60_000);
      const startedAt = new Date(
        endsAt.getTime() - existing.durationMinutes * 60_000
      );
      data.startedAt = startedAt;
      data.endsAt = endsAt;
      data.status = "ACTIVE";
      data.notifiedLead = false;
      data.notifiedDone = false;
    }

    if (body.progressPct !== undefined) {
      if (body.progressPct === null || body.progressPct === "") {
        data.progressPct = null;
      } else {
        const pct = Number(body.progressPct);
        if (!Number.isInteger(pct) || pct < 0 || pct > 99) {
          return NextResponse.json(
            { error: "Progressão (%) deve ser um inteiro entre 0 e 99." },
            { status: 400 }
          );
        }
        data.progressPct = pct;
      }
    }

    if (typeof body.notifiedLead === "boolean") {
      data.notifiedLead = body.notifiedLead;
    }
    if (typeof body.notifiedDone === "boolean") {
      data.notifiedDone = body.notifiedDone;
    }

    const updated = await prisma.trainingSession.update({
      where: { id },
      data,
      include: { slot: { select: SLOT_SELECT } },
    });

    return NextResponse.json({ session: updated });
  } catch (error) {
    console.error("PATCH /api/trainings/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar a sessão de treino." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const existing = await prisma.trainingSession.findUnique({ where: { id } });

    if (!existing) {
      return NextResponse.json(
        { error: "Sessão de treino não encontrada." },
        { status: 404 }
      );
    }

    await prisma.trainingSession.delete({ where: { id } });
    return NextResponse.json({ deletedId: id });
  } catch (error) {
    console.error("DELETE /api/trainings/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao remover a sessão de treino." },
      { status: 500 }
    );
  }
}
