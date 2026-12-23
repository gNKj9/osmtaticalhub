import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { validateMatchUpdate } from "@/lib/match-validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const existing = await prisma.matchLog.findUnique({ where: { id } });

    if (!existing) {
      return NextResponse.json(
        { error: "Registo de jogo não encontrado." },
        { status: 404 }
      );
    }

    const body = (await request.json()) as Record<string, unknown>;
    const validation = validateMatchUpdate(body, existing.status);

    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const nextStatus =
      typeof validation.data.status === "string"
        ? validation.data.status
        : existing.status;

    const nextGoalsFor =
      validation.data.goalsFor !== undefined
        ? validation.data.goalsFor
        : existing.goalsFor;
    const nextGoalsAgainst =
      validation.data.goalsAgainst !== undefined
        ? validation.data.goalsAgainst
        : existing.goalsAgainst;

    if (
      nextStatus === "COMPLETED" &&
      (nextGoalsFor === null || nextGoalsAgainst === null)
    ) {
      return NextResponse.json(
        {
          error:
            "Para concluir um jogo, indica os golos marcados e sofridos.",
        },
        { status: 400 }
      );
    }

    const updated = await prisma.matchLog.update({
      where: { id },
      data: validation.data,
      include: {
        slot: {
          select: {
            id: true,
            slotNumber: true,
            clubName: true,
            league: true,
          },
        },
      },
    });

    return NextResponse.json({ match: updated });
  } catch (error) {
    console.error("PATCH /api/matches/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar o registo de jogo." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const existing = await prisma.matchLog.findUnique({ where: { id } });

    if (!existing) {
      return NextResponse.json(
        { error: "Registo de jogo não encontrado." },
        { status: 404 }
      );
    }

    await prisma.matchLog.delete({ where: { id } });
    return NextResponse.json({ deletedId: id });
  } catch (error) {
    console.error("DELETE /api/matches/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao remover o registo de jogo." },
      { status: 500 }
    );
  }
}
