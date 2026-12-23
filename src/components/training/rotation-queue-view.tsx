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
      return "border-[#4CC827]/55 bg-[#4CC827]/15 text-[#9CF881]";
    case "Alta":
      return "border-[#20B0FA]/55 bg-[#20B0FA]/15 text-[#7AD8FF]";
    case "Moderada":
      return "border-[#FFB020]/55 bg-[#FFB020]/15 text-amber-200";
    case "Baixa":
      return "border-[#3589B8]/40 bg-[#051B2D]/85 text-sky-200/75";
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
      setError(
        err instanceof Error ? err.message : "Erro ao adicionar jogador."
      );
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
      <div className="osm-card p-8 text-center text-xs text-sky-200/75">
        Cria primeiro um slot para gerir a fila de rotação.
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid="rotation-queue-view">
      {/* Slot Selector + Next Cycle Recommendation */}
      <section className="osm-card p-4 ring-1 ring-[#F5B82E]/50 sm:p-5">
        <div className="flex flex-col justify-between gap-3 border-b border-[#3589B8]/35 pb-3.5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#F5B82E]" />
            <div>
              <h3 className="osm-card-gold-title text-base">
                Próximo Ciclo Recomendado
              </h3>
              <p className="text-[11px] text-sky-200/80">
                {simWindow?.safeForStarters ? (
                  <span className="inline-flex items-center gap-1 text-[#9CF881]">
                    <ShieldCheck className="h-3 w-3" />
                    Janela Segura — titulares e jovens elegíveis
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-200">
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
            className="osm-input rounded-xl px-3 py-2 font-display text-xs font-bold uppercase"
          >
            {slots.map((s) => (
              <option key={s.id} value={s.id} className="bg-[#062338]">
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
                className="osm-card-inset rounded-xl p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="osm-pill-cyan rounded px-2 py-0.5 font-display text-[11px] font-extrabold uppercase">
                    {sec}
                  </span>
                  {rec?.efficiency && (
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${getTierBadgeClass(
                        rec.efficiency.tier
                      )}`}
                    >
                      {rec.efficiency.tier}
                    </span>
                  )}
                </div>

                {rec?.candidate ? (
                  <div className="mt-2">
                    <p className="truncate font-display text-lg font-extrabold text-white uppercase">
                      {rec.candidate.playerName}
                    </p>
                    <p className="font-mono-tabular text-[11px] text-sky-200/80">
                      {rec.candidate.playerAge}a · {rec.candidate.overall} OVR ·{" "}
                      {rec.candidate.isStarter ? "Titular" : "Suplente"}
                    </p>
                  </div>
                ) : (
                  <p className="mt-2 text-[11px] text-sky-200/65">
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
          className="osm-card h-fit space-y-4 p-4 sm:p-5"
        >
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-[#F5B82E]" />
            <h3 className="osm-card-gold-title text-base">
              Adicionar à Fila de Rotação
            </h3>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-400/50 bg-rose-950/60 px-3 py-2 text-xs text-rose-100">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="queue-playerName"
              className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase"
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
              className="osm-input mt-1.5 w-full rounded-xl px-3 py-2 text-sm placeholder:text-slate-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="queue-sector"
                className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase"
              >
                Setor
              </label>
              <select
                id="queue-sector"
                value={sector}
                onChange={(e) => setSector(e.target.value as TrainingSector)}
                className="osm-input mt-1.5 w-full rounded-xl px-3 py-2 font-display text-sm font-bold uppercase"
              >
                {TRAINING_SECTORS.map((s) => (
                  <option key={s} value={s} className="bg-[#062338]">
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="queue-priority"
                className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase"
              >
                Prioridade
              </label>
              <select
                id="queue-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="osm-input mt-1.5 w-full rounded-xl px-3 py-2 text-xs font-bold"
              >
                <option value="1" className="bg-[#062338]">
                  1 — Máxima
                </option>
                <option value="2" className="bg-[#062338]">
                  2 — Alta
                </option>
                <option value="3" className="bg-[#062338]">
                  3 — Normal
                </option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="queue-age"
                className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase"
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
                className="osm-input mt-1.5 w-full rounded-xl px-3 py-2 font-mono-tabular text-xs font-bold"
              />
            </div>

            <div>
              <label
                htmlFor="queue-ovr"
                className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase"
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
                className="osm-input mt-1.5 w-full rounded-xl px-3 py-2 font-mono-tabular text-xs font-bold"
              />
            </div>
          </div>

          <div className="osm-card-inset flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs">
            <span className="font-semibold text-white">
              Titular no Onze Base
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={isStarter}
              data-testid="queue-starter-toggle"
              onClick={() => setIsStarter((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition ${
                isStarter
                  ? "border-amber-300 bg-[#FFB020]"
                  : "border-[#3589B8]/50 bg-[#051828]"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                  isStarter ? "translate-x-5" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          <button
            type="submit"
            disabled={submitting}
            data-testid="submit-queue-player"
            className="osm-pill-amber flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 font-display text-sm font-extrabold tracking-wider uppercase transition disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>{submitting ? "A adicionar..." : "Adicionar à Fila"}</span>
          </button>
        </form>

        {/* Queue List */}
        <section className="osm-card p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#38C4FF]" />
            <h3 className="osm-card-gold-title text-base">
              Jogadores em Rotação ({slotQueue.length})
            </h3>
          </div>

          {slotQueue.length === 0 ? (
            <div className="osm-card-inset mt-4 rounded-xl px-4 py-10 text-center text-xs text-sky-200/70">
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
                    className="osm-card-inset flex flex-wrap items-center justify-between gap-3 rounded-xl px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="osm-pill-cyan rounded px-1.5 py-0.5 font-display text-[11px] font-extrabold uppercase">
                          {player.sector}
                        </span>
                        <span className="truncate font-display text-lg font-extrabold text-white uppercase">
                          {player.playerName}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${getTierBadgeClass(
                            eff.tier
                          )}`}
                        >
                          Progressão {eff.tier}
                        </span>
                      </div>
                      <p className="mt-0.5 font-mono-tabular text-[11px] text-sky-200/80">
                        {player.playerAge} anos · {player.overall} OVR ·
                        Prioridade {player.priority}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleToggleStarter(player)}
                        className={`rounded-lg px-2.5 py-1 font-display text-xs font-extrabold tracking-wider uppercase transition ${
                          player.isStarter ? "osm-pill-amber" : "osm-pill-cyan"
                        }`}
                      >
                        {player.isStarter ? "Titular" : "Suplente"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(player.id)}
                        aria-label={`Remover ${player.playerName}`}
                        className="rounded-lg border border-[#3589B8]/40 bg-[#062338] p-1.5 text-sky-200 hover:border-rose-400/70 hover:text-rose-200"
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
