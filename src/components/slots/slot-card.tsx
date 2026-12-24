"use client";

import { CheckCircle2, Clock, Pencil, Target, Trash2, Trophy } from "lucide-react";
import type { SlotDTO } from "@/lib/slot-validation";
import { ClubShield } from "@/components/ui/osm-icons";

interface SlotCardProps {
  slot: SlotDTO;
  onActivate: (id: string) => void;
  onEdit: (slot: SlotDTO) => void;
  onDelete: (slot: SlotDTO) => void;
  busy?: boolean;
}

function formatObjective(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "—";
  if (/^\d+$/.test(trimmed)) return `${trimmed}º`;
  if (trimmed.endsWith("°")) return `${trimmed.slice(0, -1)}º`;
  return trimmed;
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
      className={`osm-card relative flex flex-col justify-between p-4 transition sm:p-5 ${
        slot.isActive
          ? "ring-2 ring-[#F5B82E]/85 shadow-[0_0_28px_rgba(245,184,46,0.22)]"
          : "hover:border-[#52B5EB]/80"
      }`}
    >
      {slot.isActive && <span className="osm-badge-alert" title="Slot ativo" />}

      <div>
        {/* Top Row */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex h-7 shrink-0 items-center whitespace-nowrap rounded-md px-2.5 font-display text-xs font-extrabold tracking-wider uppercase ${
                slot.isActive
                  ? "osm-pill-amber"
                  : "border border-[#3589B8]/45 bg-[#051B2D]/90 text-sky-200"
              }`}
            >
              SLOT {slot.slotNumber}
            </span>
            {slot.isActive && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#4CC827]/50 bg-[#4CC827]/15 px-2.5 py-0.5 font-display text-[11px] font-bold tracking-wider text-[#7EF55B] uppercase">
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
              className="rounded-lg border border-[#3589B8]/40 bg-[#051B2D]/80 p-2 text-sky-200 transition hover:border-[#20B0FA] hover:text-white"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onDelete(slot)}
              aria-label={`Remover ${slot.clubName}`}
              className="rounded-lg border border-[#3589B8]/40 bg-[#051B2D]/80 p-2 text-sky-200 transition hover:border-rose-400/70 hover:bg-rose-500/20 hover:text-rose-200"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Club Shield & Title */}
        <div className="mt-4 flex items-center gap-3.5">
          <ClubShield clubName={slot.clubName} size="lg" />
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-display text-2xl leading-tight font-extrabold tracking-wide text-white uppercase">
              {slot.clubName}
            </h3>
            <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs italic text-sky-200/80">
              <Trophy className="h-3.5 w-3.5 shrink-0 text-[#F5B82E]" />
              <span className="truncate">{slot.league}</span>
            </p>
          </div>
        </div>

        {/* Metrics */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="osm-card-inset min-w-0 rounded-xl px-2.5 py-2">
            <span className="flex items-center gap-1 truncate font-display text-[11px] font-bold tracking-wider text-sky-200/70 uppercase">
              <Target className="h-3 w-3 shrink-0 text-[#F5B82E]" />
              <span className="truncate">Objetivo</span>
            </span>
            <p className="mt-0.5 truncate font-display text-lg font-extrabold text-white font-mono-tabular">
              {formatObjective(slot.objective)}
            </p>
          </div>

          <div className="osm-card-inset min-w-0 rounded-xl px-2.5 py-2">
            <span className="block truncate font-display text-[11px] font-bold tracking-wider text-sky-200/70 uppercase">
              Plantel
            </span>
            <p className="mt-0.5 truncate font-display text-lg font-extrabold text-[#38C4FF] font-mono-tabular">
              {slot.squadValue.toFixed(1)}M€
            </p>
          </div>

          <div className="osm-card-inset min-w-0 rounded-xl px-2.5 py-2">
            <span className="flex items-center gap-1 truncate font-display text-[11px] font-bold tracking-wider text-sky-200/70 uppercase">
              <Clock className="h-3 w-3 shrink-0 text-[#FFB020]" />
              <span className="truncate">Simulação</span>
            </span>
            <p className="mt-0.5 truncate font-display text-lg font-extrabold text-white font-mono-tabular">
              {slot.simulationTime}
            </p>
          </div>
        </div>

        {/* Optional OSM Sector Ratings, Club Funds & Stadium Strip */}
        {(slot.clubFunds != null ||
          slot.overallRating != null ||
          slot.attRating != null ||
          slot.gkRating != null) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 font-mono-tabular text-[11px]">
            {slot.clubFunds != null && (
              <span className="rounded-md border border-[#4CC827]/45 bg-[#4CC827]/12 px-2 py-0.5 font-bold text-[#9CF881]">
                Fundos {slot.clubFunds.toFixed(1)}M€
              </span>
            )}
            {slot.overallRating != null && (
              <span className="rounded-md border border-[#F5B82E]/50 bg-[#F5B82E]/15 px-2 py-0.5 font-bold text-[#F5B82E]">
                OVR {slot.overallRating}
              </span>
            )}
            {slot.gkRating != null && (
              <span className="osm-card-inset rounded-md px-1.5 py-0.5 text-sky-200">
                GR {slot.gkRating}
              </span>
            )}
            {slot.defRating != null && (
              <span className="osm-card-inset rounded-md px-1.5 py-0.5 text-sky-200">
                DEF {slot.defRating}
              </span>
            )}
            {slot.midRating != null && (
              <span className="osm-card-inset rounded-md px-1.5 py-0.5 text-sky-200">
                MÉD {slot.midRating}
              </span>
            )}
            {slot.attRating != null && (
              <span className="osm-card-inset rounded-md px-1.5 py-0.5 text-sky-200">
                ATA {slot.attRating}
              </span>
            )}
            <span className="osm-card-inset rounded-md px-1.5 py-0.5 text-sky-300/80">
              Treinos Nv.{slot.trainingGroundLevel ?? 1}
            </span>
          </div>
        )}
      </div>

      {/* Footer Row */}
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#3589B8]/30 pt-3">
        <span className="font-mono-tabular text-xs font-medium text-sky-200/75">
          Próx. jogo <strong className="text-white">{countdown}</strong>
        </span>

        {!slot.isActive ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onActivate(slot.id)}
            className="osm-pill-cyan rounded-lg px-3.5 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase transition disabled:opacity-50"
          >
            Definir Ativo
          </button>
        ) : (
          <span className="font-display text-xs font-bold tracking-wider text-[#F5B82E] uppercase">
            Em Foco no Topo
          </span>
        )}
      </div>
    </article>
  );
}
