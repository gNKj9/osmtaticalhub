import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  parseSquadTextLines,
  SECTOR_SORT_ORDER,
  squadBulkImportSchema,
  squadPlayerCreateSchema,
  type SquadPlayerCreateInput,
  type SquadSector,
} from "@/lib/squad-validation";

function sortSquadPlayers<T extends { sector: string; overall: number; name: string }>(
  players: T[]
): T[] {
  return [...players].sort((a, b) => {
    const sa = SECTOR_SORT_ORDER[a.sector as SquadSector] ?? 99;
    const sb = SECTOR_SORT_ORDER[b.sector as SquadSector] ?? 99;
    if (sa !== sb) return sa - sb;
    if (b.overall !== a.overall) return b.overall - a.overall;
    return a.name.localeCompare(b.name, "pt");
  });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: slotId } = await context.params;

    const slot = await prisma.slot.findUnique({
      where: { id: slotId },
      select: { id: true },
    });
    if (!slot) {
      return NextResponse.json(
        { error: "Slot não encontrado." },
        { status: 404 }
      );
    }

    const players = await prisma.squadPlayer.findMany({
      where: { slotId },
      orderBy: [{ overall: "desc" }, { name: "asc" }],
    });

    return NextResponse.json({ players: sortSquadPlayers(players) });
  } catch (error) {
    console.error("GET /api/slots/[id]/squad error:", error);
    return NextResponse.json(
      { error: "Erro ao carregar o plantel do slot." },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: slotId } = await context.params;

    const slot = await prisma.slot.findUnique({
      where: { id: slotId },
      select: { id: true },
    });
    if (!slot) {
      return NextResponse.json(
        { error: "Slot não encontrado." },
        { status: 404 }
      );
    }

    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Corpo do pedido inválido." },
        { status: 400 }
      );
    }

    // Case 1: Batch import via raw pasted text
    if (typeof body.rawText === "string") {
      const mode = body.mode === "replace" ? "replace" : "merge";
      const parsedText = parseSquadTextLines(body.rawText);
      if (parsedText.players.length === 0) {
        return NextResponse.json(
          {
            error:
              parsedText.errors[0] ??
              "Nenhum jogador válido encontrado no texto colado.",
            errors: parsedText.errors,
          },
          { status: 400 }
        );
      }

      const players = await persistSquadBatch(
        slotId,
        parsedText.players,
        mode
      );

      return NextResponse.json(
        {
          importedCount: parsedText.players.length,
          warnings: parsedText.errors,
          players: sortSquadPlayers(players),
        },
        { status: 201 }
      );
    }

    // Case 2: Batch import via JSON array (`players`)
    if (Array.isArray(body.players)) {
      const parsedBatch = squadBulkImportSchema.safeParse(body);
      if (!parsedBatch.success) {
        const first = parsedBatch.error.issues[0];
        const path = first?.path.length ? `${first.path.join(".")}: ` : "";
        return NextResponse.json(
          {
            error: `Importação inválida — ${path}${first?.message ?? "verifica os jogadores."}`,
          },
          { status: 400 }
        );
      }

      const players = await persistSquadBatch(
        slotId,
        parsedBatch.data.players,
        parsedBatch.data.mode
      );

      return NextResponse.json(
        {
          importedCount: parsedBatch.data.players.length,
          players: sortSquadPlayers(players),
        },
        { status: 201 }
      );
    }

    // Case 3: Single player creation
    const parsedSingle = squadPlayerCreateSchema.safeParse(body);
    if (!parsedSingle.success) {
      const first = parsedSingle.error.issues[0];
      const path = first?.path.length ? `${first.path.join(".")}: ` : "";
      return NextResponse.json(
        {
          error: `Jogador inválido — ${path}${first?.message ?? "verifica os campos."}`,
        },
        { status: 400 }
      );
    }

    const created = await prisma.squadPlayer.create({
      data: {
        slotId,
        ...parsedSingle.data,
      },
    });

    return NextResponse.json({ player: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/slots/[id]/squad error:", error);
    return NextResponse.json(
      { error: "Erro ao guardar jogador(es) no plantel." },
      { status: 500 }
    );
  }
}

async function persistSquadBatch(
  slotId: string,
  incoming: readonly SquadPlayerCreateInput[],
  mode: "merge" | "replace"
) {
  return prisma.$transaction(async (tx) => {
    if (mode === "replace") {
      await tx.squadPlayer.deleteMany({ where: { slotId } });
      await tx.squadPlayer.createMany({
        data: incoming.map((p) => ({
          slotId,
          ...p,
        })),
      });
    } else {
      const existing = await tx.squadPlayer.findMany({
        where: { slotId },
        select: { id: true, name: true },
      });
      const existingByName = new Map(
        existing.map((e) => [e.name.trim().toLowerCase(), e.id])
      );

      for (const p of incoming) {
        const key = p.name.trim().toLowerCase();
        const existingId = existingByName.get(key);
        if (existingId) {
          await tx.squadPlayer.update({
            where: { id: existingId },
            data: { ...p },
          });
        } else {
          const created = await tx.squadPlayer.create({
            data: { slotId, ...p },
          });
          existingByName.set(key, created.id);
        }
      }
    }

    return tx.squadPlayer.findMany({
      where: { slotId },
      orderBy: [{ overall: "desc" }, { name: "asc" }],
    });
  });
}
