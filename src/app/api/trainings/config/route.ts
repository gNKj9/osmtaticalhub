import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { validateTrainingConfigPatch } from "@/lib/training-validation";

export async function GET() {
  try {
    const config = await prisma.trainingConfig.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });

    return NextResponse.json({
      config,
      telegramTokenConfigured: Boolean(process.env.TELEGRAM_BOT_TOKEN),
    });
  } catch (error) {
    console.error("GET /api/trainings/config error:", error);
    return NextResponse.json(
      { error: "Erro ao carregar a configuração de treinos." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const validation = validateTrainingConfigPatch(body);

    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const config = await prisma.trainingConfig.upsert({
      where: { id: 1 },
      update: validation.data,
      create: {
        id: 1,
        ...validation.data,
      },
    });

    return NextResponse.json({
      config,
      telegramTokenConfigured: Boolean(process.env.TELEGRAM_BOT_TOKEN),
    });
  } catch (error) {
    console.error("PATCH /api/trainings/config error:", error);
    return NextResponse.json(
      { error: "Erro ao guardar a configuração de treinos." },
      { status: 500 }
    );
  }
}
