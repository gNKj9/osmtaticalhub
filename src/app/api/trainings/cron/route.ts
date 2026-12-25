import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { timingSafeEqualStrings } from "@/lib/auth";
import { evaluateSessionState } from "@/lib/training-engine";
import { findPendingMatchesForPreMatchAlert } from "@/lib/match-readiness";
import {
  sendPreMatchTelegramAlert,
  sendTrainingTelegramAlert,
} from "@/lib/telegram";

async function authorizeCronRequest(
  request: Request
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) {
    return {
      ok: false,
      status: 500,
      error: "CRON_SECRET não está configurado no servidor.",
    };
  }

  const authHeader = request.headers.get("authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return {
      ok: false,
      status: 401,
      error: "Header Authorization Bearer ausente ou inválido.",
    };
  }

  const providedToken = authHeader.slice("Bearer ".length).trim();
  if (!providedToken) {
    return {
      ok: false,
      status: 401,
      error: "Token Bearer vazio.",
    };
  }

  const matches = await timingSafeEqualStrings(providedToken, cronSecret);
  if (!matches) {
    return {
      ok: false,
      status: 401,
      error: "CRON_SECRET inválido.",
    };
  }

  return { ok: true };
}

async function handleCron(request: Request) {
  const auth = await authorizeCronRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const config = await prisma.trainingConfig.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });

    const activeSessions = await prisma.trainingSession.findMany({
      where: { status: "ACTIVE" },
      include: {
        slot: {
          select: {
            id: true,
            slotNumber: true,
            clubName: true,
          },
        },
      },
      orderBy: { endsAt: "asc" },
    });

    const pendingMatches = await prisma.matchLog.findMany({
      where: {
        status: "PENDING",
        preMatchAlertSentAt: null,
      },
      include: {
        slot: {
          select: {
            slotNumber: true,
            clubName: true,
            simulationTime: true,
          },
        },
      },
      orderBy: { matchDate: "asc" },
    });

    const telegramReady =
      config.telegramAlertsEnabled &&
      Boolean(config.telegramChatId?.trim()) &&
      Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim());

    if (!telegramReady) {
      return NextResponse.json({
        ok: true,
        checked: activeSessions.length,
        checkedMatches: pendingMatches.length,
        telegramReady: false,
        sentLead: 0,
        sentDone: 0,
        sentPreMatch: 0,
        skippedReason:
          "Alertas Telegram desativados ou sem TELEGRAM_BOT_TOKEN / Chat ID configurados.",
        errors: [],
      });
    }

    const chatId = config.telegramChatId!.trim();
    const now = new Date();
    let sentLead = 0;
    let sentDone = 0;
    let sentPreMatch = 0;
    const errors: string[] = [];

    for (const session of activeSessions) {
      const evalState = evaluateSessionState(
        session,
        now,
        config.alertLeadMinutes
      );
      const clubName = session.slot
        ? `S${session.slot.slotNumber} ${session.slot.clubName}`
        : "OSM Tactical Hub";

      if (evalState.runtimeState === "IDLE_EXPIRED" && !session.notifiedDone) {
        const sendRes = await sendTrainingTelegramAlert({
          chatId,
          clubName,
          sector: session.sector,
          playerName: session.playerName,
          stateLabel: "Concluído — Setor Parado! Renova já (Zero Downtime).",
        });

        if (!sendRes.ok) {
          errors.push(`${session.id}: ${sendRes.error}`);
          continue;
        }

        sentDone += 1;
        await prisma.trainingSession.update({
          where: { id: session.id },
          data: {
            notifiedDone: true,
            notifiedLead: true,
          },
        });
      } else if (
        evalState.runtimeState === "ENDING_SOON" &&
        !session.notifiedLead
      ) {
        const sendRes = await sendTrainingTelegramAlert({
          chatId,
          clubName,
          sector: session.sector,
          playerName: session.playerName,
          stateLabel: `A terminar em ${evalState.remainingFormatted}`,
        });

        if (!sendRes.ok) {
          errors.push(`${session.id}: ${sendRes.error}`);
          continue;
        }

        sentLead += 1;
        await prisma.trainingSession.update({
          where: { id: session.id },
          data: { notifiedLead: true },
        });
      }
    }

    // Check PENDING matches starting within the next 15–20 minutes with incomplete readiness checklist
    const preMatchCandidates = findPendingMatchesForPreMatchAlert(
      pendingMatches,
      now
    );

    for (const candidate of preMatchCandidates) {
      const sendRes = await sendPreMatchTelegramAlert({
        chatId,
        clubName: candidate.clubName,
        opponentName: candidate.opponentName,
        simulationTime: candidate.simulationTime,
        minutesUntilKickoff: candidate.minutesUntilKickoff,
        missingItems: candidate.missingItems.map((i) => i.label),
      });

      if (!sendRes.ok) {
        errors.push(`match:${candidate.matchId}: ${sendRes.error}`);
        continue;
      }

      sentPreMatch += 1;
      await prisma.matchLog.update({
        where: { id: candidate.matchId },
        data: { preMatchAlertSentAt: now },
      });
    }

    return NextResponse.json({
      ok: true,
      checked: activeSessions.length,
      checkedMatches: pendingMatches.length,
      telegramReady,
      sentLead,
      sentDone,
      sentPreMatch,
      errors,
    });
  } catch (error) {
    console.error("Cron /api/trainings/cron error:", error);
    return NextResponse.json(
      { error: "Erro ao processar alertas de treino em background." },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  return handleCron(request);
}

export async function POST(request: Request) {
  return handleCron(request);
}
