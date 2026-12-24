import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const existing = await prisma.tacticMetaOverride.findUnique({
      where: { id },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Override de meta não encontrado." },
        { status: 404 }
      );
    }

    await prisma.tacticMetaOverride.delete({ where: { id } });
    return NextResponse.json({ deletedId: id });
  } catch (error) {
    console.error("DELETE /api/tactics/overrides/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao remover override de meta." },
      { status: 500 }
    );
  }
}
