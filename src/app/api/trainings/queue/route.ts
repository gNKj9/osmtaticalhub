import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { validateQueuePlayerInput } from "@/lib/training-validation";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const slotId = searchParams.get("slotId")?.trim() || undefined;

    const players = await prisma.trainingQueuePlayer.findMany({
      where: slotId ? { slotId } : {},
      orderBy: [{ priority: "asc" }, { playerAge: "asc" }, { createdAt: "asc" }],
    });

    return NextResponse.json({ players });
  } catch (error) {
    console.error("GET /api/trainings/queue error:", error);
    return NextResponse.json(
      { error: "Erro ao carregar a fila de rotação." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const validation = validateQueuePlayerInput(body, true);

    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const slot = await prisma.slot.findUnique({
      where: { id: validation.data.slotId! },
    });
    if (!slot) {
      return NextResponse.json(
        { error: "Slot selecionado não encontrado." },
        { status: 404 }
      );
    }

    const player = await prisma.trainingQueuePlayer.create({
      data: {
        slotId: validation.data.slotId!,
        sector: validation.data.sector,
        playerName: validation.data.playerName,
        playerAge: validation.data.playerAge,
        overall: validation.data.overall,
        isStarter: validation.data.isStarter,
        priority: validation.data.priority,
      },
    });

    return NextResponse.json({ player }, { status: 201 });
  } catch (error) {
    console.error("POST /api/trainings/queue error:", error);
    return NextResponse.json(
      { error: "Erro ao adicionar jogador à fila." },
      { status: 500 }
    );
  }
}
