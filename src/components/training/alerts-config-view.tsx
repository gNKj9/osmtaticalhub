"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Send,
  ShieldCheck,
} from "lucide-react";
import type { TrainingConfigDTO } from "@/lib/training-validation";

interface AlertsConfigViewProps {
  config: TrainingConfigDTO;
  telegramTokenConfigured: boolean;
  onUpdateConfig: (patch: Partial<TrainingConfigDTO>) => Promise<void>;
}

const LEAD_OPTIONS = [5, 10, 15, 30] as const;

export function AlertsConfigView({
  config,
  telegramTokenConfigured,
  onUpdateConfig,
}: AlertsConfigViewProps) {
  const [chatId, setChatId] = useState(config.telegramChatId ?? "");
  const [browserPermission, setBrowserPermission] = useState<string>("default");
  const [saving, setSaving] = useState(false);
  const [testingTelegram, setTestingTelegram] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    setChatId(config.telegramChatId ?? "");
  }, [config.telegramChatId]);

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setBrowserPermission(Notification.permission);
    } else {
      setBrowserPermission("unsupported");
    }
  }, []);

  async function handleTestBrowserNotification() {
    setFeedback(null);
    if (typeof window === "undefined" || !("Notification" in window)) {
      setFeedback({
        type: "error",
        text: "Este browser não suporta a Web Notification API.",
      });
      return;
    }

    let perm = Notification.permission;
    if (perm === "default") {
      perm = await Notification.requestPermission();
      setBrowserPermission(perm);
    }

    if (perm !== "granted") {
      setFeedback({
        type: "error",
        text: "Permissão de notificações negada no browser. Autoriza nas definições do site.",
      });
      return;
    }

    new Notification("OSM Tactical Hub — Teste de Treino", {
      body: "Notificações Web ativas! Vais receber aviso antes dos teus treinos terminarem.",
    });
    setFeedback({
      type: "ok",
      text: "Notificação de teste disparada no browser.",
    });
  }

  async function handleSaveTelegram(event: FormEvent) {
    event.preventDefault();
    setFeedback(null);
    try {
      setSaving(true);
      await onUpdateConfig({ telegramChatId: chatId.trim() || null });
      setFeedback({
        type: "ok",
        text: "Telegram Chat ID guardado com sucesso.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Erro ao guardar Chat ID.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleTestTelegram() {
    setFeedback(null);
    try {
      setTestingTelegram(true);
      const res = await fetch("/api/trainings/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chatId: chatId.trim() || undefined,
          clubName: "OSM Tactical Hub",
          sector: "ATA",
          playerName: "Teste de Ligação",
          stateLabel: "Alerta de teste enviado com sucesso",
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: body.error ?? "Falha ao enviar alerta Telegram.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: body.message ?? "Alerta enviado para o Telegram!",
      });
    } finally {
      setTestingTelegram(false);
    }
  }

  return (
    <div className="space-y-5" data-testid="alerts-config-view">
      {feedback && (
        <div
          data-testid="alerts-feedback"
          className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-xs ${
            feedback.type === "ok"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/40 bg-rose-500/10 text-rose-200"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Lead Time Config */}
      <section className="rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4 sm:p-5">
        <h3 className="text-sm font-bold text-slate-100">
          Antecedência do Alerta (A Terminar Brevemente)
        </h3>
        <p className="mt-1 text-xs text-slate-400">
          Define quantos minutos antes do fim de cada sessão o setor muda para
          estado âmbar e dispara notificação.
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          {LEAD_OPTIONS.map((mins) => {
            const selected = config.alertLeadMinutes === mins;
            return (
              <button
                key={mins}
                type="button"
                onClick={() => void onUpdateConfig({ alertLeadMinutes: mins })}
                className={`rounded-xl border px-4 py-2 font-mono-tabular text-xs font-bold transition ${
                  selected
                    ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
                    : "border-slate-800 bg-[#090F17] text-slate-400 hover:border-slate-700"
                }`}
              >
                {mins} min antes
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Browser Web Notifications */}
        <section className="space-y-4 rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-500/35 bg-emerald-500/10 text-emerald-400">
                <Bell className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-100">
                  Notificações Web (Browser)
                </h3>
                <p className="text-xs text-slate-400">
                  Estado:{" "}
                  <span className="font-mono-tabular font-semibold text-slate-200">
                    {browserPermission === "granted"
                      ? "Autorizado"
                      : browserPermission === "denied"
                        ? "Bloqueado"
                        : browserPermission === "unsupported"
                          ? "Não suportado"
                          : "Por autorizar"}
                  </span>
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={config.browserAlertsEnabled}
              aria-label="Ativar notificações web"
              onClick={() =>
                void onUpdateConfig({
                  browserAlertsEnabled: !config.browserAlertsEnabled,
                })
              }
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition ${
                config.browserAlertsEnabled
                  ? "border-emerald-400 bg-emerald-500"
                  : "border-slate-700 bg-slate-800"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-slate-950 transition-transform ${
                  config.browserAlertsEnabled
                    ? "translate-x-5"
                    : "translate-x-1"
                }`}
              />
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleTestBrowserNotification()}
            data-testid="test-web-notification"
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/12 px-4 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/20"
          >
            <Bell className="h-3.5 w-3.5" />
            <span>Testar Notificação Web</span>
          </button>
        </section>

        {/* Telegram Alerts */}
        <section className="space-y-4 rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-500/35 bg-sky-500/10 text-sky-400">
                <Send className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-100">
                  Alertas Telegram (Opcional)
                </h3>
                <p className="mt-0.5 flex items-center gap-1 text-xs">
                  {telegramTokenConfigured ? (
                    <span className="inline-flex items-center gap-1 text-emerald-400">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      TELEGRAM_BOT_TOKEN detetado no servidor
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-300">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      TELEGRAM_BOT_TOKEN não definido no .env
                    </span>
                  )}
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={config.telegramAlertsEnabled}
              aria-label="Ativar alertas Telegram"
              onClick={() =>
                void onUpdateConfig({
                  telegramAlertsEnabled: !config.telegramAlertsEnabled,
                })
              }
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition ${
                config.telegramAlertsEnabled
                  ? "border-sky-400 bg-sky-500"
                  : "border-slate-700 bg-slate-800"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-slate-950 transition-transform ${
                  config.telegramAlertsEnabled
                    ? "translate-x-5"
                    : "translate-x-1"
                }`}
              />
            </button>
          </div>

          <form onSubmit={handleSaveTelegram} className="space-y-3">
            <div>
              <label
                htmlFor="telegram-chat-id"
                className="block text-xs font-medium text-slate-300"
              >
                Telegram Chat ID
              </label>
              <input
                id="telegram-chat-id"
                type="text"
                placeholder="ex: 123456789"
                value={chatId}
                onChange={(e) => setChatId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090F17] px-3.5 py-2 font-mono-tabular text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                O token do bot nunca é guardado na base de dados — define{" "}
                <code className="font-mono-tabular text-slate-400">
                  TELEGRAM_BOT_TOKEN
                </code>{" "}
                no ficheiro <code className="font-mono-tabular">.env</code>.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                {saving ? "A guardar..." : "Guardar Chat ID"}
              </button>
              <button
                type="button"
                disabled={testingTelegram}
                onClick={() => void handleTestTelegram()}
                data-testid="test-telegram-alert"
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/12 px-3.5 py-2 text-xs font-bold text-sky-300 transition hover:bg-sky-500/20 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                <span>
                  {testingTelegram ? "A enviar..." : "Testar Alerta Telegram"}
                </span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
