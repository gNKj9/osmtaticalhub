import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { squadPlayerPatchSchema } from "@/lib/squad-validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; playerId: string }> }
) {
  try {
    const { id: slotId, playerId } = await context.params;

    const existing = await prisma.squadPlayer.findFirst({
      where: { id: playerId, slotId },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Jogador não encontrado neste slot." },
        { status: 404 }
      );
    }

    const raw = (await request.json().catch(() => null)) as unknown;
    const parsed = squadPlayerPatchSchema.safeParse(raw);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      const path = first?.path.length ? `${first.path.join(".")}: ` : "";
      return NextResponse.json(
        {
          error: `Atualização inválida — ${path}${first?.message ?? "verifica os campos."}`,
        },
        { status: 400 }
      );
    }

    const updated = await prisma.squadPlayer.update({
      where: { id: playerId },
      data: parsed.data,
    });

    return NextResponse.json({ player: updated });
  } catch (error) {
    console.error("PATCH /api/slots/[id]/squad/[playerId] error:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar jogador." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; playerId: string }> }
) {
  try {
    const { id: slotId, playerId } = await context.params;

    const existing = await prisma.squadPlayer.findFirst({
      where: { id: playerId, slotId },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Jogador não encontrado neste slot." },
        { status: 404 }
      );
    }

    await prisma.squadPlayer.delete({ where: { id: playerId } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/slots/[id]/squad/[playerId] error:", error);
    return NextResponse.json(
      { error: "Erro ao remover jogador." },
      { status: 500 }
    );
  }
}
