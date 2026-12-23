"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, Dumbbell, Timer, Users } from "lucide-react";
import { useSlots } from "@/context/slot-context";
import {
  evaluateSessionState,
  EVENT_MODE_LABELS,
  getDurationMinutesForMode,
  TRAINING_EVENT_MODES,
  type TrainingEventMode,
} from "@/lib/training-engine";
import type {
  TrainingConfigDTO,
  TrainingQueuePlayerDTO,
  TrainingSessionDTO,
} from "@/lib/training-validation";
import { ZeroDowntimeView } from "@/components/training/zero-downtime-view";
import { RotationQueueView } from "@/components/training/rotation-queue-view";
import { AlertsConfigView } from "@/components/training/alerts-config-view";

type TrainingSubView = "zero-downtime" | "rotation" | "alerts";

const DEFAULT_CONFIG: TrainingConfigDTO = {
  id: 1,
  eventMode: "NORMAL_8H",
  alertLeadMinutes: 5,
  browserAlertsEnabled: true,
  telegramAlertsEnabled: false,
  telegramChatId: null,
  updatedAt: "",
};

export default function TreinosPage() {
  const { slots, activeSlot } = useSlots();

  const [subView, setSubView] = useState<TrainingSubView>("zero-downtime");
  const [showAllSlots, setShowAllSlots] = useState(true);
  const [sessions, setSessions] = useState<TrainingSessionDTO[]>([]);
  const [queue, setQueue] = useState<TrainingQueuePlayerDTO[]>([]);
  const [config, setConfig] = useState<TrainingConfigDTO>(DEFAULT_CONFIG);
  const [telegramTokenConfigured, setTelegramTokenConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [updatingMode, setUpdatingMode] = useState(false);

  const refreshAll = useCallback(async () => {
    try {
      const [sessRes, queueRes, cfgRes] = await Promise.all([
        fetch("/api/trainings?status=ACTIVE", { cache: "no-store" }),
        fetch("/api/trainings/queue", { cache: "no-store" }),
        fetch("/api/trainings/config", { cache: "no-store" }),
      ]);

      if (sessRes.ok) {
        const d = (await sessRes.json()) as { sessions: TrainingSessionDTO[] };
        setSessions(d.sessions);
      }
      if (queueRes.ok) {
        const d = (await queueRes.json()) as {
          players: TrainingQueuePlayerDTO[];
        };
        setQueue(d.players);
      }
      if (cfgRes.ok) {
        const d = (await cfgRes.json()) as {
          config: TrainingConfigDTO;
          telegramTokenConfigured: boolean;
        };
        setConfig(d.config);
        setTelegramTokenConfigured(d.telegramTokenConfigured);
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("osm:trainings-changed"));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  // Automatic Web Notification & Telegram dispatch for ENDING_SOON / IDLE_EXPIRED
  useEffect(() => {
    if (sessions.length === 0) return;

    const checkInterval = setInterval(() => {
      const now = new Date();
      for (const session of sessions) {
        if (session.status !== "ACTIVE") continue;
        const evalState = evaluateSessionState(
          session,
          now,
          config.alertLeadMinutes
        );
        const clubName = session.slot?.clubName ?? "OSM";

        if (
          evalState.runtimeState === "ENDING_SOON" &&
          !session.notifiedLead
        ) {
          session.notifiedLead = true;
          if (
            config.browserAlertsEnabled &&
            typeof window !== "undefined" &&
            "Notification" in window &&
            Notification.permission === "granted"
          ) {
            new Notification(`${clubName} — Treino a Terminar`, {
              body: `${session.sector}: ${session.playerName} termina em ${evalState.remainingFormatted}.`,
            });
          }
          if (
            config.telegramAlertsEnabled &&
            telegramTokenConfigured &&
            config.telegramChatId
          ) {
            void fetch("/api/trainings/notify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                clubName,
                sector: session.sector,
                playerName: session.playerName,
                stateLabel: `A terminar em ${evalState.remainingFormatted}`,
              }),
            });
          }
          void fetch(`/api/trainings/${session.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ notifiedLead: true }),
          });
        } else if (
          evalState.runtimeState === "IDLE_EXPIRED" &&
          !session.notifiedDone
        ) {
          session.notifiedDone = true;
          if (
            config.browserAlertsEnabled &&
            typeof window !== "undefined" &&
            "Notification" in window &&
            Notification.permission === "granted"
          ) {
            new Notification(`${clubName} — Setor ${session.sector} Parado!`, {
              body: `${session.playerName} concluiu o treino. Renova já para Zero Downtime.`,
            });
          }
          if (
            config.telegramAlertsEnabled &&
            telegramTokenConfigured &&
            config.telegramChatId
          ) {
            void fetch("/api/trainings/notify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                clubName,
                sector: session.sector,
                playerName: session.playerName,
                stateLabel: "Concluído — Setor Parado! Renova agora.",
              }),
            });
          }
          void fetch(`/api/trainings/${session.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ notifiedDone: true }),
          });
        }
      }
    }, 5000);

    return () => clearInterval(checkInterval);
  }, [sessions, config, telegramTokenConfigured]);

  async function handleUpdateConfig(patch: Partial<TrainingConfigDTO>) {
    const res = await fetch("/api/trainings/config", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const body = (await res.json().catch(() => ({}))) as {
      config?: TrainingConfigDTO;
      telegramTokenConfigured?: boolean;
      error?: string;
    };
    if (!res.ok || !body.config) {
      throw new Error(body.error ?? "Erro ao atualizar configuração.");
    }
    setConfig(body.config);
    if (typeof body.telegramTokenConfigured === "boolean") {
      setTelegramTokenConfigured(body.telegramTokenConfigured);
    }
  }

  async function handleSwitchEventMode(mode: TrainingEventMode) {
    if (config.eventMode === mode) return;
    try {
      setUpdatingMode(true);
      await handleUpdateConfig({ eventMode: mode });
    } finally {
      setUpdatingMode(false);
    }
  }

  const durationMinutes = getDurationMinutesForMode(config.eventMode);

  return (
    <div className="space-y-5">
      {/* Top Control Bar: Event Mode + Scope + 3 Sub-Tabs */}
      <section className="space-y-4 rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Dumbbell className="h-4 w-4 text-emerald-400" />
              <span className="font-mono-tabular text-xs font-semibold tracking-wider text-emerald-400 uppercase">
                Gestor de Treinos Zero Downtime
              </span>
            </div>
            <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-100 sm:text-xl">
              Ciclos, Janela Segura & Rotação
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Event Mode Selector */}
            <div
              role="group"
              aria-label="Modo de Evento"
              className="inline-flex rounded-xl border border-slate-800 bg-[#090F17] p-1"
            >
              {TRAINING_EVENT_MODES.map((mode) => {
                const active = config.eventMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    disabled={updatingMode}
                    data-testid={`event-mode-${mode}`}
                    onClick={() => void handleSwitchEventMode(mode)}
                    className={`rounded-lg px-2.5 py-1.5 font-mono-tabular text-[11px] font-bold transition ${
                      active
                        ? "bg-emerald-500 text-slate-950"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {EVENT_MODE_LABELS[mode]}
                  </button>
                );
              })}
            </div>

            {/* Scope Toggle */}
            <button
              type="button"
              onClick={() => setShowAllSlots((v) => !v)}
              data-testid="training-toggle-all-slots"
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                showAllSlots
                  ? "border-sky-500/50 bg-sky-500/15 text-sky-200"
                  : "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  showAllSlots ? "bg-sky-400" : "bg-emerald-400"
                }`}
              />
              <span>
                {showAllSlots || !activeSlot
                  ? "Todos os Slots"
                  : `Slot: ${activeSlot.clubName}`}
              </span>
            </button>
          </div>
        </div>

        {/* 3-Tab Sub-Navigation */}
        <div
          role="tablist"
          aria-label="Vistas de Treinos"
          className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-800 bg-[#090F17] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subView === "zero-downtime"}
            data-testid="training-subtab-zero"
            onClick={() => setSubView("zero-downtime")}
            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-[11px] font-semibold transition sm:flex-row sm:gap-1.5 sm:px-2 sm:text-xs ${
              subView === "zero-downtime"
                ? "bg-emerald-500 text-slate-950 shadow"
                : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
            }`}
          >
            <Timer className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate sm:hidden">Ciclos</span>
            <span className="hidden truncate sm:inline">Zero Downtime</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subView === "rotation"}
            data-testid="training-subtab-rotation"
            onClick={() => setSubView("rotation")}
            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-[11px] font-semibold transition sm:flex-row sm:gap-1.5 sm:px-2 sm:text-xs ${
              subView === "rotation"
                ? "bg-emerald-500 text-slate-950 shadow"
                : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
            }`}
          >
            <Users className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate sm:hidden">Rotação</span>
            <span className="hidden truncate sm:inline">Rotação & Fila</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subView === "alerts"}
            data-testid="training-subtab-alerts"
            onClick={() => setSubView("alerts")}
            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-[11px] font-semibold transition sm:flex-row sm:gap-1.5 sm:px-2 sm:text-xs ${
              subView === "alerts"
                ? "bg-emerald-500 text-slate-950 shadow"
                : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
            }`}
          >
            <Bell className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Alertas</span>
          </button>
        </div>
      </section>

      {subView === "zero-downtime" && (
        <ZeroDowntimeView
          slots={slots}
          activeSlot={activeSlot}
          showAllSlots={showAllSlots}
          sessions={sessions}
          queue={queue}
          durationMinutes={durationMinutes}
          alertLeadMinutes={config.alertLeadMinutes}
          loading={loading}
          onRefresh={refreshAll}
        />
      )}

      {subView === "rotation" && (
        <RotationQueueView
          slots={slots}
          activeSlot={activeSlot}
          queue={queue}
          durationMinutes={durationMinutes}
          onRefresh={refreshAll}
        />
      )}

      {subView === "alerts" && (
        <AlertsConfigView
          config={config}
          telegramTokenConfigured={telegramTokenConfigured}
          onUpdateConfig={handleUpdateConfig}
        />
      )}
    </div>
  );
}
