import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendTrainingTelegramAlert } from "@/lib/telegram";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;

    const config = await prisma.trainingConfig.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });

    const chatId =
      typeof body.chatId === "string" && body.chatId.trim().length > 0
        ? body.chatId.trim()
        : config.telegramChatId ?? "";

    const clubName =
      typeof body.clubName === "string" && body.clubName.trim().length > 0
        ? body.clubName.trim()
        : "OSM Tactical Hub";
    const sector =
      typeof body.sector === "string" && body.sector.trim().length > 0
        ? body.sector.trim()
        : "GERAL";
    const playerName =
      typeof body.playerName === "string" && body.playerName.trim().length > 0
        ? body.playerName.trim()
        : "Teste de Alerta";
    const stateLabel =
      typeof body.stateLabel === "string" && body.stateLabel.trim().length > 0
        ? body.stateLabel.trim()
        : "Ligação Telegram ativa";

    const result = await sendTrainingTelegramAlert({
      chatId,
      clubName,
      sector,
      playerName,
      stateLabel,
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json({
      ok: true,
      message: "Alerta enviado para o Telegram.",
    });
  } catch (error) {
    console.error("POST /api/trainings/notify error:", error);
    return NextResponse.json(
      { error: "Erro ao contactar a API do Telegram." },
      { status: 500 }
    );
  }
}
