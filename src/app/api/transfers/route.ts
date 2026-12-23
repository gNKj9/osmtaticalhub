import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { validateTransferCreate } from "@/lib/transfer-validation";
import { DEFAULT_MARKET_RULES } from "@/lib/market-engine";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const slotId = searchParams.get("slotId")?.trim() || undefined;
    const status = searchParams.get("status")?.trim() || undefined;

    const trades = await prisma.transferTrade.findMany({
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
          },
        },
      },
      orderBy: [{ status: "asc" }, { listedAt: "desc" }],
    });

    return NextResponse.json({ trades });
  } catch (error) {
    console.error("GET /api/transfers error:", error);
    return NextResponse.json(
      { error: "Erro ao carregar as transferências." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const validation = validateTransferCreate(body);

    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const slot = await prisma.slot.findUnique({
      where: { id: validation.data.slotId },
    });
    if (!slot) {
      return NextResponse.json(
        { error: "Slot selecionado não encontrado." },
        { status: 404 }
      );
    }

    const existingListedCount = await prisma.transferTrade.count({
      where: {
        slotId: validation.data.slotId,
        status: "LISTED",
      },
    });

    const created = await prisma.transferTrade.create({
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

    const nextListedCount =
      created.status === "LISTED"
        ? existingListedCount + 1
        : existingListedCount;

    const limitWarning =
      created.status === "LISTED" &&
      nextListedCount > DEFAULT_MARKET_RULES.maxTransferSlots
        ? `Aviso: este slot tem agora ${nextListedCount}/${DEFAULT_MARKET_RULES.maxTransferSlots} jogadores listados (override aplicado — marca um vendido assim que libertar vaga).`
        : null;

    return NextResponse.json(
      {
        trade: created,
        listedCount: nextListedCount,
        limitWarning,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/transfers error:", error);
    return NextResponse.json(
      { error: "Erro ao registar a transferência." },
      { status: 500 }
    );
  }
}
