"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import type { SlotDTO } from "@/lib/slot-validation";
import {
  evaluateSimulationWindow,
  getProgressionEfficiency,
  recommendRotationBySector,
  TRAINING_SECTORS,
  type ProgressionTier,
  type TrainingSector,
} from "@/lib/training-engine";
import type { TrainingQueuePlayerDTO } from "@/lib/training-validation";

interface RotationQueueViewProps {
  slots: SlotDTO[];
  activeSlot: SlotDTO | null;
  queue: TrainingQueuePlayerDTO[];
  durationMinutes: number;
  onRefresh: () => Promise<void>;
}

function getTierBadgeClass(tier: ProgressionTier): string {
  switch (tier) {
    case "Máxima":
      return "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
    case "Alta":
      return "border-sky-500/40 bg-sky-500/15 text-sky-300";
    case "Moderada":
      return "border-amber-500/40 bg-amber-500/15 text-amber-300";
    case "Baixa":
      return "border-slate-700 bg-slate-800 text-slate-400";
  }
}

export function RotationQueueView({
  slots,
  activeSlot,
  queue,
  durationMinutes,
  onRefresh,
}: RotationQueueViewProps) {
  const [selectedSlotId, setSelectedSlotId] = useState(
    activeSlot?.id ?? slots[0]?.id ?? ""
  );
  const [sector, setSector] = useState<TrainingSector>("ATA");
  const [playerName, setPlayerName] = useState("");
  const [playerAge, setPlayerAge] = useState("19");
  const [overall, setOverall] = useState("80");
  const [priority, setPriority] = useState("1");
  const [isStarter, setIsStarter] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedSlotId && (activeSlot?.id || slots[0]?.id)) {
      setSelectedSlotId(activeSlot?.id ?? slots[0]?.id ?? "");
    }
  }, [activeSlot, slots, selectedSlotId]);

  const currentSlot = useMemo(
    () => slots.find((s) => s.id === selectedSlotId) ?? slots[0] ?? null,
    [slots, selectedSlotId]
  );

  const slotQueue = useMemo(
    () => queue.filter((p) => p.slotId === currentSlot?.id),
    [queue, currentSlot]
  );

  const simWindow = useMemo(
    () =>
      currentSlot
        ? evaluateSimulationWindow(
            currentSlot.simulationTime,
            durationMinutes,
            new Date()
          )
        : null,
    [currentSlot, durationMinutes]
  );

  const recommendations = useMemo(
    () =>
      recommendRotationBySector(
        slotQueue,
        simWindow ? simWindow.safeForStarters : true
      ),
    [slotQueue, simWindow]
  );

  async function handleAdd(event: FormEvent) {
    event.preventDefault();
    if (!currentSlot) return;
    setError(null);

    try {
      setSubmitting(true);
      const res = await fetch("/api/trainings/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slotId: currentSlot.id,
          sector,
          playerName: playerName.trim(),
          playerAge: Number(playerAge),
          overall: Number(overall),
          priority: Number(priority),
          isStarter,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(body.error ?? "Erro ao adicionar jogador.");
      }

      setPlayerName("");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao adicionar jogador.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleStarter(player: TrainingQueuePlayerDTO) {
    await fetch(`/api/trainings/queue/${player.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isStarter: !player.isStarter }),
    });
    await onRefresh();
  }

  async function handleDelete(id: string) {
    await fetch(`/api/trainings/queue/${id}`, { method: "DELETE" });
    await onRefresh();
  }

  if (!currentSlot) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-800 bg-[#0B111A] p-8 text-center text-xs text-slate-400">
        Cria primeiro um slot para gerir a fila de rotação.
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid="rotation-queue-view">
      {/* Slot Selector + Next Cycle Recommendation */}
      <section className="rounded-2xl border border-emerald-500/35 bg-[#0E1722] p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-800/80 pb-3.5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-400" />
            <div>
              <h3 className="text-sm font-bold text-slate-100">
                Próximo Ciclo Recomendado
              </h3>
              <p className="text-[11px] text-slate-400">
                {simWindow?.safeForStarters ? (
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <ShieldCheck className="h-3 w-3" />
                    Janela Segura — titulares e jovens elegíveis
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-300">
                    <ShieldAlert className="h-3 w-3" />
                    Janela Insegura — titulares filtrados automaticamente
                  </span>
                )}
              </p>
            </div>
          </div>

          <select
            aria-label="Slot da fila de rotação"
            value={currentSlot.id}
            onChange={(e) => setSelectedSlotId(e.target.value)}
            className="rounded-xl border border-slate-700 bg-[#090F17] px-3 py-2 text-xs font-semibold text-slate-100 focus:border-emerald-500 focus:outline-none"
          >
            {slots.map((s) => (
              <option key={s.id} value={s.id} className="bg-[#0D141F]">
                S{s.slotNumber} — {s.clubName}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {TRAINING_SECTORS.map((sec) => {
            const rec = recommendations[sec];
            return (
              <div
                key={sec}
                data-testid={`recommended-sector-${sec}`}
                className="rounded-xl border border-slate-800 bg-[#090F17] p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-emerald-300">
                    {sec}
                  </span>
                  {rec?.efficiency && (
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${getTierBadgeClass(
                        rec.efficiency.tier
                      )}`}
                    >
                      {rec.efficiency.tier}
                    </span>
                  )}
                </div>

                {rec?.candidate ? (
                  <div className="mt-2">
                    <p className="truncate text-sm font-bold text-slate-100">
                      {rec.candidate.playerName}
                    </p>
                    <p className="font-mono-tabular text-[11px] text-slate-400">
                      {rec.candidate.playerAge}a · {rec.candidate.overall} OVR ·{" "}
                      {rec.candidate.isStarter ? "Titular" : "Suplente"}
                    </p>
                  </div>
                ) : (
                  <p className="mt-2 text-[11px] text-slate-500">
                    {rec?.reason}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Add Player Form + Queue List */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[360px_1fr]">
        <form
          onSubmit={handleAdd}
          className="h-fit space-y-4 rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4 sm:p-5"
        >
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-slate-100">
              Adicionar à Fila de Rotação
            </h3>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="queue-playerName"
              className="block text-xs font-medium text-slate-300"
            >
              Nome do Jogador
            </label>
            <input
              id="queue-playerName"
              name="playerName"
              type="text"
              required
              placeholder="ex: Ethan Nwaneri"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090F17] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="queue-sector"
                className="block text-xs font-medium text-slate-300"
              >
                Setor
              </label>
              <select
                id="queue-sector"
                value={sector}
                onChange={(e) => setSector(e.target.value as TrainingSector)}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090F17] px-3 py-2 font-mono-tabular text-xs font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
              >
                {TRAINING_SECTORS.map((s) => (
                  <option key={s} value={s} className="bg-[#0D141F]">
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="queue-priority"
                className="block text-xs font-medium text-slate-300"
              >
                Prioridade
              </label>
              <select
                id="queue-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090F17] px-3 py-2 font-mono-tabular text-xs font-semibold text-slate-100 focus:border-emerald-500 focus:outline-none"
              >
                <option value="1" className="bg-[#0D141F]">
                  1 — Máxima
                </option>
                <option value="2" className="bg-[#0D141F]">
                  2 — Alta
                </option>
                <option value="3" className="bg-[#0D141F]">
                  3 — Normal
                </option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="queue-age"
                className="block text-xs font-medium text-slate-300"
              >
                Idade
              </label>
              <input
                id="queue-age"
                name="playerAge"
                type="number"
                min="15"
                max="45"
                required
                value={playerAge}
                onChange={(e) => setPlayerAge(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090F17] px-3 py-2 font-mono-tabular text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="queue-ovr"
                className="block text-xs font-medium text-slate-300"
              >
                Overall
              </label>
              <input
                id="queue-ovr"
                name="overall"
                type="number"
                min="40"
                max="140"
                required
                value={overall}
                onChange={(e) => setOverall(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090F17] px-3 py-2 font-mono-tabular text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#090F17] px-3.5 py-2.5 text-xs">
            <span className="text-slate-300">Titular no Onze Base</span>
            <button
              type="button"
              role="switch"
              aria-checked={isStarter}
              data-testid="queue-starter-toggle"
              onClick={() => setIsStarter((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition ${
                isStarter
                  ? "border-amber-400 bg-amber-500"
                  : "border-slate-700 bg-slate-800"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-slate-950 transition-transform ${
                  isStarter ? "translate-x-5" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          <button
            type="submit"
            disabled={submitting}
            data-testid="submit-queue-player"
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>{submitting ? "A adicionar..." : "Adicionar à Fila"}</span>
          </button>
        </form>

        {/* Queue List by Sector */}
        <section className="rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-sky-400" />
              <h3 className="text-sm font-bold text-slate-100">
                Jogadores em Rotação ({slotQueue.length})
              </h3>
            </div>
          </div>

          {slotQueue.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-800 bg-[#090F17] px-4 py-10 text-center text-xs text-slate-500">
              Adiciona os teus jovens e suplentes prioritários por setor para o
              motor sugerir automaticamente cada ciclo.
            </div>
          ) : (
            <div className="mt-4 space-y-2.5">
              {slotQueue.map((player) => {
                const eff = getProgressionEfficiency(player.playerAge);
                return (
                  <article
                    key={player.id}
                    data-testid="queue-player-card"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#090F17] px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-emerald-300">
                          {player.sector}
                        </span>
                        <span className="truncate text-sm font-bold text-slate-100">
                          {player.playerName}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${getTierBadgeClass(
                            eff.tier
                          )}`}
                        >
                          Progressão {eff.tier}
                        </span>
                      </div>
                      <p className="mt-1 font-mono-tabular text-[11px] text-slate-400">
                        {player.playerAge} anos · {player.overall} OVR ·
                        Prioridade {player.priority}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleToggleStarter(player)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                          player.isStarter
                            ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                            : "border-sky-500/35 bg-sky-500/12 text-sky-300"
                        }`}
                      >
                        {player.isStarter ? "Titular" : "Suplente"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(player.id)}
                        aria-label={`Remover ${player.playerName}`}
                        className="rounded-lg border border-slate-800 bg-[#0D141F] p-1.5 text-slate-400 hover:border-rose-500/50 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
