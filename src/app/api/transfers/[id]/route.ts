import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { validateTransferUpdate } from "@/lib/transfer-validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const existing = await prisma.transferTrade.findUnique({ where: { id } });

    if (!existing) {
      return NextResponse.json(
        { error: "Operação de mercado não encontrada." },
        { status: 404 }
      );
    }

    const body = (await request.json()) as Record<string, unknown>;
    const validation = validateTransferUpdate(body, existing);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const updated = await prisma.transferTrade.update({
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

    return NextResponse.json({ trade: updated });
  } catch (error) {
    console.error("PATCH /api/transfers/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar a transferência." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const existing = await prisma.transferTrade.findUnique({ where: { id } });

    if (!existing) {
      return NextResponse.json(
        { error: "Operação de mercado não encontrada." },
        { status: 404 }
      );
    }

    await prisma.transferTrade.delete({ where: { id } });
    return NextResponse.json({ deletedId: id });
  } catch (error) {
    console.error("DELETE /api/transfers/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao remover a transferência." },
      { status: 500 }
    );
  }
}
