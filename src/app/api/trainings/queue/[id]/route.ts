import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { validateQueuePlayerInput } from "@/lib/training-validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const existing = await prisma.trainingQueuePlayer.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Jogador não encontrado na fila." },
        { status: 404 }
      );
    }

    const body = (await request.json()) as Record<string, unknown>;
    const merged: Record<string, unknown> = {
      sector: body.sector ?? existing.sector,
      playerName: body.playerName ?? existing.playerName,
      playerAge: body.playerAge ?? existing.playerAge,
      overall: body.overall ?? existing.overall,
      isStarter: body.isStarter ?? existing.isStarter,
      priority: body.priority ?? existing.priority,
    };

    const validation = validateQueuePlayerInput(merged, false);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const updated = await prisma.trainingQueuePlayer.update({
      where: { id },
      data: {
        sector: validation.data.sector,
        playerName: validation.data.playerName,
        playerAge: validation.data.playerAge,
        overall: validation.data.overall,
        isStarter: validation.data.isStarter,
        priority: validation.data.priority,
      },
    });

    return NextResponse.json({ player: updated });
  } catch (error) {
    console.error("PATCH /api/trainings/queue/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar jogador na fila." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const existing = await prisma.trainingQueuePlayer.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Jogador não encontrado na fila." },
        { status: 404 }
      );
    }

    await prisma.trainingQueuePlayer.delete({ where: { id } });
    return NextResponse.json({ deletedId: id });
  } catch (error) {
    console.error("DELETE /api/trainings/queue/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao remover jogador da fila." },
      { status: 500 }
    );
  }
}
