export interface TelegramTrainingAlertInput {
  chatId: string;
  clubName: string;
  sector: string;
  playerName: string;
  stateLabel: string;
}

export interface TelegramPreMatchAlertInput {
  chatId: string;
  clubName: string;
  opponentName: string;
  simulationTime: string;
  minutesUntilKickoff: number;
  missingItems: readonly string[];
}

export type TelegramSendResult =
  | { ok: true }
  | { ok: false; status: number; error: string };

async function sendTelegramTextMessage(
  chatIdInput: string,
  text: string
): Promise<TelegramSendResult> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    return {
      ok: false,
      status: 400,
      error:
        "TELEGRAM_BOT_TOKEN não está definido nas variáveis de ambiente do servidor (.env).",
    };
  }

  const chatId = chatIdInput.trim();
  if (!chatId) {
    return {
      ok: false,
      status: 400,
      error: "Define primeiro o Telegram Chat ID nas configurações de alertas.",
    };
  }

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text,
        }),
      }
    );

    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as {
        description?: string;
      };
      return {
        ok: false,
        status: 502,
        error:
          errData.description ??
          `Telegram API devolveu erro HTTP ${res.status}.`,
      };
    }

    return { ok: true };
  } catch (error) {
    console.error("Telegram send error:", error);
    return {
      ok: false,
      status: 502,
      error: "Erro de rede ao contactar a API do Telegram.",
    };
  }
}

export async function sendTrainingTelegramAlert(
  input: TelegramTrainingAlertInput
): Promise<TelegramSendResult> {
  const text = [
    `⚡ OSM Tactical Hub — Alerta de Treino`,
    `🏟️ Clube: ${input.clubName}`,
    `🎯 Setor: ${input.sector}`,
    `👤 Jogador: ${input.playerName}`,
    `⏱️ Estado: ${input.stateLabel}`,
  ].join("\n");

  return sendTelegramTextMessage(input.chatId, text);
}

export async function sendPreMatchTelegramAlert(
  input: TelegramPreMatchAlertInput
): Promise<TelegramSendResult> {
  const missingList =
    input.missingItems.length > 0
      ? input.missingItems.map((item) => `• ${item}`).join("\n")
      : "• Verificar preparação";

  const text = [
    `🚨 OSM Tactical Hub — Alerta Pré-Jogo (T-${input.minutesUntilKickoff}m)`,
    `🏟️ Clube: ${input.clubName}`,
    `⚔️ Jogo: vs ${input.opponentName} (${input.simulationTime})`,
    `⚠️ Itens em falta na Checklist:`,
    missingList,
  ].join("\n");

  return sendTelegramTextMessage(input.chatId, text);
}
