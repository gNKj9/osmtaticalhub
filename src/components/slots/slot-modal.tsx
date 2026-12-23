"use client";

import { useEffect, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type { SlotDTO, SlotPayload } from "@/lib/slot-validation";

const OBJECTIVE_PRESETS = ["1º", "4º", "7º", "10º", "13º", "16º"];

interface SlotModalProps {
  open: boolean;
  editingSlot: SlotDTO | null;
  defaultSlotNumber?: number;
  onClose: () => void;
  onSubmit: (payload: SlotPayload, editingId?: string) => Promise<void>;
}

export function SlotModal({
  open,
  editingSlot,
  defaultSlotNumber,
  onClose,
  onSubmit,
}: SlotModalProps) {
  const [clubName, setClubName] = useState("");
  const [league, setLeague] = useState("");
  const [objective, setObjective] = useState("1º");
  const [squadValue, setSquadValue] = useState("");
  const [simulationTime, setSimulationTime] = useState("20:00");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    if (editingSlot) {
      setClubName(editingSlot.clubName);
      setLeague(editingSlot.league);
      setObjective(editingSlot.objective);
      setSquadValue(String(editingSlot.squadValue));
      setSimulationTime(editingSlot.simulationTime);
    } else {
      setClubName("");
      setLeague("");
      setObjective("1º");
      setSquadValue("");
      setSimulationTime("20:00");
    }
  }, [open, editingSlot]);

  if (!open) return null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);

    const numericValue = Number(squadValue.replace(",", "."));
    if (!Number.isFinite(numericValue) || numericValue < 0) {
      setFormError("Indica um valor de plantel válido em M€ (ex: 385.5).");
      return;
    }

    try {
      setSubmitting(true);
      await onSubmit(
        {
          ...(defaultSlotNumber !== undefined && !editingSlot
            ? { slotNumber: defaultSlotNumber }
            : {}),
          clubName: clubName.trim(),
          league: league.trim(),
          objective: objective.trim(),
          squadValue: numericValue,
          simulationTime: simulationTime.trim(),
        },
        editingSlot?.id
      );
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Erro ao guardar slot.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="slot-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="osm-card w-full max-w-md rounded-b-none p-5 sm:rounded-xl sm:p-6">
        <div className="flex items-center justify-between border-b border-[#3589B8]/35 pb-3.5">
          <div>
            <h2
              id="slot-modal-title"
              className="osm-card-gold-title text-xl"
            >
              {editingSlot
                ? `Editar Slot ${editingSlot.slotNumber}`
                : `Novo Clube — Slot ${defaultSlotNumber ?? ""}`}
            </h2>
            <p className="mt-0.5 text-xs text-sky-200/75">
              Configura os dados base do clube no OSM.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="rounded-lg p-1.5 text-sky-200 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-400/50 bg-rose-950/60 px-3 py-2 text-xs text-rose-100">
              {formError}
            </div>
          )}

          <div>
            <label
              htmlFor="clubName"
              className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase"
            >
              Nome do Clube
            </label>
            <input
              id="clubName"
              name="clubName"
              type="text"
              required
              placeholder="ex: SL Benfica, Arsenal FC, Cagliari"
              value={clubName}
              onChange={(e) => setClubName(e.target.value)}
              className="osm-input mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-sm placeholder:text-slate-500"
            />
          </div>

          <div>
            <label
              htmlFor="league"
              className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase"
            >
              Liga
            </label>
            <input
              id="league"
              name="league"
              type="text"
              required
              placeholder="ex: Liga Portugal, Serie A, Premier League"
              value={league}
              onChange={(e) => setLeague(e.target.value)}
              className="osm-input mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-sm placeholder:text-slate-500"
            />
          </div>

          <div>
            <label
              htmlFor="objective"
              className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase"
            >
              Objetivo da Direção
            </label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {OBJECTIVE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setObjective(preset)}
                  className={`rounded-lg px-2.5 py-1 font-display text-xs font-bold tracking-wider transition ${
                    objective === preset
                      ? "osm-pill-amber"
                      : "border border-[#3589B8]/40 bg-[#051B2D]/85 text-sky-200 hover:border-[#20B0FA]"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <input
              id="objective"
              name="objective"
              type="text"
              required
              placeholder="ex: 1º, 4º, Top 6"
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              className="osm-input mt-2 w-full rounded-xl px-3.5 py-2 text-sm placeholder:text-slate-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="squadValue"
                className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase"
              >
                Valor Plantel (M€)
              </label>
              <input
                id="squadValue"
                name="squadValue"
                type="number"
                step="0.1"
                min="0"
                required
                placeholder="420.5"
                value={squadValue}
                onChange={(e) => setSquadValue(e.target.value)}
                className="osm-input mt-1.5 w-full rounded-xl px-3.5 py-2.5 font-mono-tabular text-sm placeholder:text-slate-500"
              />
            </div>

            <div>
              <label
                htmlFor="simulationTime"
                className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase"
              >
                Hora Simulação
              </label>
              <input
                id="simulationTime"
                name="simulationTime"
                type="time"
                required
                value={simulationTime}
                onChange={(e) => setSimulationTime(e.target.value)}
                className="osm-input mt-1.5 w-full rounded-xl px-3.5 py-2.5 font-mono-tabular text-sm"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#3589B8]/45 bg-[#051B2D]/80 px-4 py-2 font-display text-xs font-bold tracking-wider text-sky-200 uppercase hover:bg-white/10"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="osm-pill-amber rounded-xl px-5 py-2 font-display text-sm font-extrabold tracking-wider uppercase transition disabled:opacity-50"
            >
              {submitting
                ? "A guardar..."
                : editingSlot
                  ? "Guardar Alterações"
                  : "Criar Slot"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
