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
      <div className="w-full max-w-md rounded-t-2xl border border-slate-700/90 bg-[#0E1520] p-5 shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3.5">
          <div>
            <h2
              id="slot-modal-title"
              className="text-base font-bold text-slate-100"
            >
              {editingSlot
                ? `Editar Slot ${editingSlot.slotNumber}`
                : `Novo Clube — Slot ${defaultSlotNumber ?? ""}`}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Configura os dados base do clube no OSM.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {formError}
            </div>
          )}

          <div>
            <label
              htmlFor="clubName"
              className="block text-xs font-medium text-slate-300"
            >
              Nome do Clube
            </label>
            <input
              id="clubName"
              name="clubName"
              type="text"
              required
              placeholder="ex: SL Benfica, Arsenal FC"
              value={clubName}
              onChange={(e) => setClubName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="league"
              className="block text-xs font-medium text-slate-300"
            >
              Liga
            </label>
            <input
              id="league"
              name="league"
              type="text"
              required
              placeholder="ex: Liga Portugal, Premier League"
              value={league}
              onChange={(e) => setLeague(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="objective"
              className="block text-xs font-medium text-slate-300"
            >
              Objetivo da Direção
            </label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {OBJECTIVE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setObjective(preset)}
                  className={`rounded-lg border px-2.5 py-1 font-mono-tabular text-xs font-semibold transition ${
                    objective === preset
                      ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
                      : "border-slate-700 bg-[#090D14] text-slate-400 hover:border-slate-600 hover:text-slate-200"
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
              className="mt-2 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="squadValue"
                className="block text-xs font-medium text-slate-300"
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
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3.5 py-2.5 font-mono-tabular text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="simulationTime"
                className="block text-xs font-medium text-slate-300"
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
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3.5 py-2.5 font-mono-tabular text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-transparent px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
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
