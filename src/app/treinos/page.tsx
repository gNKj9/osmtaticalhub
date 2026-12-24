"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, Timer, Users } from "lucide-react";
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
import { TrainingConeIcon } from "@/components/ui/osm-icons";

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
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatingMode, setUpdatingMode] = useState(false);

  const refreshAll = useCallback(async () => {
    setLoadError(null);
    try {
      const [sessResult, queueResult, cfgResult] = await Promise.allSettled([
        fetch("/api/trainings?status=ACTIVE", { cache: "no-store" }),
        fetch("/api/trainings/queue", { cache: "no-store" }),
        fetch("/api/trainings/config", { cache: "no-store" }),
      ]);

      const errors: string[] = [];

      if (sessResult.status === "fulfilled") {
        if (sessResult.value.ok) {
          const d = (await sessResult.value.json()) as {
            sessions: TrainingSessionDTO[];
          };
          setSessions(d.sessions);
        } else {
          const body = (await sessResult.value.json().catch(() => ({}))) as {
            error?: string;
          };
          errors.push(
            body.error ??
              `Sessões de treino indisponíveis (HTTP ${sessResult.value.status}).`
          );
        }
      } else {
        errors.push("Falha de rede ao carregar as sessões de treino.");
      }

      if (queueResult.status === "fulfilled") {
        if (queueResult.value.ok) {
          const d = (await queueResult.value.json()) as {
            players: TrainingQueuePlayerDTO[];
          };
          setQueue(d.players);
        } else if (errors.length === 0) {
          errors.push(
            `Fila de rotação indisponível (HTTP ${queueResult.value.status}).`
          );
        }
      } else if (errors.length === 0) {
        errors.push("Falha de rede ao carregar a fila de rotação.");
      }

      if (cfgResult.status === "fulfilled") {
        if (cfgResult.value.ok) {
          const d = (await cfgResult.value.json()) as {
            config: TrainingConfigDTO;
            telegramTokenConfigured: boolean;
          };
          setConfig(d.config);
          setTelegramTokenConfigured(d.telegramTokenConfigured);
        } else if (errors.length === 0) {
          errors.push(
            `Configuração de treinos indisponível (HTTP ${cfgResult.value.status}).`
          );
        }
      } else if (errors.length === 0) {
        errors.push("Falha de rede ao carregar a configuração de treinos.");
      }

      if (errors.length > 0) {
        setLoadError(errors[0] ?? "Erro ao carregar os dados de treinos.");
      }

      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("osm:trainings-changed"));
      }
    } catch {
      setLoadError("Erro inesperado ao carregar os treinos.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  // Automatic Web Notification & Telegram dispatch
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
      {/* Top Broadcast Control Bar */}
      <section className="osm-card space-y-4 p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div className="flex items-center gap-3">
            <TrainingConeIcon className="h-10 w-10" />
            <div>
              <span className="osm-card-gold-title text-xs">
                Gestor de Treinos Zero Downtime
              </span>
              <h2 className="font-display text-2xl leading-tight font-extrabold tracking-wide text-white uppercase">
                Ciclos, Janela Segura & Rotação
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Event Mode Contrasted Pills */}
            <div
              role="group"
              aria-label="Modo de Evento"
              className="osm-card-inset inline-flex rounded-xl p-1"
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
                    className={`rounded-lg px-3 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase transition ${
                      active
                        ? "osm-pill-amber"
                        : "text-sky-100/75 hover:text-white"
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
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 font-display text-xs font-extrabold tracking-wider uppercase transition ${
                showAllSlots ? "osm-pill-cyan" : "osm-card-inset text-sky-100"
              }`}
            >
              <span>
                {showAllSlots || !activeSlot
                  ? "Todos os Slots"
                  : `Slot: ${activeSlot.clubName}`}
              </span>
            </button>
          </div>
        </div>

        {/* 3-Tab Glossy Sub-Navigation */}
        <div
          role="tablist"
          aria-label="Vistas de Treinos"
          className="osm-card-inset grid grid-cols-3 gap-1.5 rounded-xl p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subView === "zero-downtime"}
            data-testid="training-subtab-zero"
            onClick={() => setSubView("zero-downtime")}
            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 font-display text-xs font-extrabold tracking-wider uppercase transition sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm ${
              subView === "zero-downtime"
                ? "osm-pill-amber"
                : "text-sky-100/75 hover:bg-white/5 hover:text-white"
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
            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 font-display text-xs font-extrabold tracking-wider uppercase transition sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm ${
              subView === "rotation"
                ? "osm-pill-amber"
                : "text-sky-100/75 hover:bg-white/5 hover:text-white"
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
            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 font-display text-xs font-extrabold tracking-wider uppercase transition sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm ${
              subView === "alerts"
                ? "osm-pill-amber"
                : "text-sky-100/75 hover:bg-white/5 hover:text-white"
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
          error={loadError}
          onRefresh={refreshAll}
          onGoToRotation={() => setSubView("rotation")}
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
