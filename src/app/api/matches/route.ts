import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { validateMatchCreate } from "@/lib/match-validation";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const slotId = searchParams.get("slotId")?.trim() || undefined;
    const status = searchParams.get("status")?.trim() || undefined;
    const opponentFormation =
      searchParams.get("opponentFormation")?.trim() || undefined;
    const usedFormation =
      searchParams.get("usedFormation")?.trim() || undefined;

    const matches = await prisma.matchLog.findMany({
      where: {
        ...(slotId ? { slotId } : {}),
        ...(status ? { status } : {}),
        ...(opponentFormation ? { opponentFormation } : {}),
        ...(usedFormation ? { usedFormation } : {}),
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
      orderBy: [{ matchDate: "desc" }, { createdAt: "desc" }],
    });

    return NextResponse.json({ matches });
  } catch (error) {
    console.error("GET /api/matches error:", error);
    return NextResponse.json(
      { error: "Erro ao carregar o Match Log." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const validation = validateMatchCreate(body);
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

    const { matchDateObj, ...rest } = validation.data;

    const created = await prisma.matchLog.create({
      data: {
        slotId: rest.slotId,
        clubNameSnapshot:
          typeof body.clubNameSnapshot === "string" &&
          body.clubNameSnapshot.trim().length > 0
            ? body.clubNameSnapshot.trim().slice(0, 80)
            : slot.clubName,
        matchDate: matchDateObj,
        opponentName: rest.opponentName,
        opponentFormation: rest.opponentFormation,
        opponentStyle: rest.opponentStyle,
        isHome: rest.isHome,
        stadiumLevel: rest.stadiumLevel,
        strengthDiff: rest.strengthDiff,
        refereeColor: rest.refereeColor,
        opponentCamp: rest.opponentCamp,
        isHumanOpponent: rest.isHumanOpponent ?? true,
        usedFormation: rest.usedFormation,
        usedStyle: rest.usedStyle,
        usedMarking: rest.usedMarking,
        usedOffside: rest.usedOffside,
        usedAggression: rest.usedAggression,
        sliderPressing: rest.sliderPressing,
        sliderStyle: rest.sliderStyle,
        sliderTempo: rest.sliderTempo,
        usedCamp: rest.usedCamp,
        sourcePreset: rest.sourcePreset,
        prepLineupReady: rest.prepLineupReady ?? false,
        prepNoListedStarters: rest.prepNoListedStarters ?? false,
        prepSpecialistsReady: rest.prepSpecialistsReady ?? false,
        prepSpySent: rest.prepSpySent ?? false,
        prepNationalityBonus: rest.prepNationalityBonus ?? false,
        status: rest.status,
        goalsFor: rest.goalsFor ?? null,
        goalsAgainst: rest.goalsAgainst ?? null,
        shotsFor: rest.shotsFor ?? null,
        shotsAgainst: rest.shotsAgainst ?? null,
        shotAccuracyFor: rest.shotAccuracyFor ?? null,
        possessionFor: rest.possessionFor ?? null,
        notes: rest.notes ?? null,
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
    });

    return NextResponse.json({ match: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/matches error:", error);
    return NextResponse.json(
      { error: "Erro ao registar o jogo." },
      { status: 500 }
    );
  }
}
