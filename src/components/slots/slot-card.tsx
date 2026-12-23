"use client";

import { CheckCircle2, Clock, Coins, Pencil, Target, Trash2, Trophy } from "lucide-react";
import type { SlotDTO } from "@/lib/slot-validation";

interface SlotCardProps {
  slot: SlotDTO;
  onActivate: (id: string) => void;
  onEdit: (slot: SlotDTO) => void;
  onDelete: (slot: SlotDTO) => void;
  busy?: boolean;
}

function getTimeUntilSimulation(timeStr: string): string {
  const [hoursStr, minutesStr] = timeStr.split(":");
  const hours = Number(hoursStr);
  const minutes = Number(minutesStr);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return "";

  const now = new Date();
  const next = new Date();
  next.setHours(hours, minutes, 0, 0);
  if (next.getTime() <= now.getTime()) {
    next.setDate(next.getDate() + 1);
  }

  const diffMin = Math.round((next.getTime() - now.getTime()) / 60000);
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  return `em ${h}h ${String(m).padStart(2, "0")}m`;
}

export function SlotCard({
  slot,
  onActivate,
  onEdit,
  onDelete,
  busy = false,
}: SlotCardProps) {
  const countdown = getTimeUntilSimulation(slot.simulationTime);

  return (
    <article
      data-testid={`slot-card-${slot.slotNumber}`}
      className={`group relative flex flex-col justify-between rounded-2xl border p-4 transition sm:p-5 ${
        slot.isActive
          ? "border-emerald-500/50 bg-[#0F1824] shadow-[0_0_24px_rgba(16,185,129,0.08)]"
          : "border-slate-800/90 bg-[#0D141F] hover:border-slate-700"
      }`}
    >
      <div>
        {/* Top Row: Slot badge + Active status + actions */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex h-7 shrink-0 items-center whitespace-nowrap rounded-md px-2 font-mono-tabular text-xs font-bold ${
                slot.isActive
                  ? "bg-emerald-500 text-slate-950"
                  : "bg-slate-800 text-slate-300"
              }`}
            >
              SLOT {slot.slotNumber}
            </span>
            {slot.isActive && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                <CheckCircle2 className="h-3 w-3" />
                Ativo
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={busy}
              onClick={() => onEdit(slot)}
              aria-label={`Editar ${slot.clubName}`}
              className="rounded-lg border border-slate-800 bg-slate-900/70 p-2 text-slate-400 transition hover:border-slate-600 hover:text-slate-100"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onDelete(slot)}
              aria-label={`Remover ${slot.clubName}`}
              className="rounded-lg border border-slate-800 bg-slate-900/70 p-2 text-slate-400 transition hover:border-rose-500/50 hover:bg-rose-500/10 hover:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Club Title & League */}
        <div className="mt-4">
          <h3 className="truncate text-lg font-bold tracking-tight text-slate-100">
            {slot.clubName}
          </h3>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-slate-400">
            <Trophy className="h-3.5 w-3.5 shrink-0 text-slate-500" />
            <span className="truncate">{slot.league}</span>
          </p>
        </div>

        {/* Key Metrics */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="min-w-0 rounded-xl border border-slate-800/80 bg-[#090F17] px-2.5 py-2">
            <span className="flex items-center gap-1 truncate text-[10px] font-medium tracking-wide text-slate-500 uppercase">
              <Target className="h-3 w-3 shrink-0" />
              <span className="truncate">Objetivo</span>
            </span>
            <p className="mt-1 truncate font-mono-tabular text-sm font-bold text-slate-100">
              {slot.objective}
            </p>
          </div>

          <div className="min-w-0 rounded-xl border border-slate-800/80 bg-[#090F17] px-2.5 py-2">
            <span className="flex items-center gap-1 truncate text-[10px] font-medium tracking-wide text-slate-500 uppercase">
              <Coins className="h-3 w-3 shrink-0 text-emerald-400/80" />
              <span className="truncate">Plantel</span>
            </span>
            <p className="mt-1 truncate font-mono-tabular text-sm font-bold text-emerald-400">
              {slot.squadValue.toFixed(1)}M€
            </p>
          </div>

          <div className="min-w-0 rounded-xl border border-slate-800/80 bg-[#090F17] px-2.5 py-2">
            <span className="flex items-center gap-1 truncate text-[10px] font-medium tracking-wide text-slate-500 uppercase">
              <Clock className="h-3 w-3 shrink-0 text-sky-400/80" />
              <span className="truncate">Simulação</span>
            </span>
            <p className="mt-1 truncate font-mono-tabular text-sm font-bold text-slate-100">
              {slot.simulationTime}
            </p>
          </div>
        </div>
      </div>

      {/* Footer Row */}
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-800/70 pt-3">
        <span className="font-mono-tabular text-[11px] text-slate-500">
          Próx. jogo {countdown}
        </span>

        {!slot.isActive ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onActivate(slot.id)}
            className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-50"
          >
            Definir como Ativo
          </button>
        ) : (
          <span className="text-[11px] font-medium text-emerald-400/90">
            Slot em foco no topo
          </span>
        )}
      </div>
    </article>
  );
}
