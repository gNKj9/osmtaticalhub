import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getDurationMinutesForMode,
  type TrainingEventMode,
} from "@/lib/training-engine";
import {
  validateSingleSessionInput,
  type ValidatedSessionInput,
} from "@/lib/training-validation";

async function getCurrentDurationMinutes(overrideDuration?: unknown): Promise<number> {
  if (typeof overrideDuration === "number" && [120, 240, 480].includes(overrideDuration)) {
    return overrideDuration;
  }
  const config = await prisma.trainingConfig.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1 },
  });
  return getDurationMinutesForMode(config.eventMode as TrainingEventMode);
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const slotId = searchParams.get("slotId")?.trim() || undefined;
    const status = searchParams.get("status")?.trim() || undefined;

    const sessions = await prisma.trainingSession.findMany({
      where: {
        ...(slotId ? { slotId } : {}),
        ...(status ? { status } : {}),
      },
      include: {
        slot: {
          select: {
            id: true,
            slotNumber: true,
            clubName: true,
            league: true,
            simulationTime: true,
            trainingGroundLevel: true,
          },
        },
      },
      orderBy: [{ endsAt: "asc" }, { createdAt: "desc" }],
    });

    return NextResponse.json({ sessions });
  } catch (error) {
    console.error("GET /api/trainings error:", error);
    return NextResponse.json(
      { error: "Erro ao carregar as sessões de treino." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;

    if (typeof body.slotId !== "string" || body.slotId.trim().length === 0) {
      return NextResponse.json(
        { error: "Seleciona um slot válido." },
        { status: 400 }
      );
    }

    const slotId = body.slotId.trim();
    const slot = await prisma.slot.findUnique({ where: { id: slotId } });
    if (!slot) {
      return NextResponse.json(
        { error: "Slot selecionado não encontrado." },
        { status: 404 }
      );
    }

    const durationMinutes = await getCurrentDurationMinutes(body.durationMinutes);

    // Support either batch { slotId, sessions: [...] } or single { slotId, sector, ... }
    const rawItems: Record<string, unknown>[] = Array.isArray(body.sessions)
      ? (body.sessions as Record<string, unknown>[])
      : [body];

    if (rawItems.length === 0 || rawItems.length > 5) {
      return NextResponse.json(
        { error: "Envia entre 1 e 5 setores para iniciar o treino." },
        { status: 400 }
      );
    }

    const validated: ValidatedSessionInput[] = [];
    for (const item of rawItems) {
      const check = validateSingleSessionInput(item, durationMinutes);
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      validated.push(check.data);
    }

    const now = new Date();
    const createdSessions = await prisma.$transaction(async (tx) => {
      const created = [];

      for (const item of validated) {
        // Close any existing ACTIVE session for the same (slotId, sector)
        await tx.trainingSession.updateMany({
          where: {
            slotId,
            sector: item.sector,
            status: "ACTIVE",
          },
          data: {
            status: "COMPLETED",
          },
        });

        const remainingMs =
          (item.remainingMinutes ?? durationMinutes) * 60_000;
        const endsAt = new Date(now.getTime() + remainingMs);
        const startedAt = new Date(endsAt.getTime() - durationMinutes * 60_000);

        const session = await tx.trainingSession.create({
          data: {
            slotId,
            sector: item.sector,
            playerName: item.playerName,
            playerAge: item.playerAge,
            overall: item.overall,
            isStarter: item.isStarter,
            progressPct: item.progressPct ?? null,
            durationMinutes,
            startedAt,
            endsAt,
            status: "ACTIVE",
            notifiedLead: false,
            notifiedDone: false,
          },
          include: {
            slot: {
              select: {
                id: true,
                slotNumber: true,
                clubName: true,
                league: true,
                simulationTime: true,
                trainingGroundLevel: true,
              },
            },
          },
        });

        created.push(session);
      }

      return created;
    });

    return NextResponse.json(
      {
        sessions: createdSessions,
        session: createdSessions[0] ?? null,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/trainings error:", error);
    return NextResponse.json(
      { error: "Erro ao iniciar o treino." },
      { status: 500 }
    );
  }
}
