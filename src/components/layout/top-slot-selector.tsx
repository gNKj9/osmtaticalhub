"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, Clock, Plus } from "lucide-react";
import { useSlots } from "@/context/slot-context";
import { ClubShield } from "@/components/ui/osm-icons";

interface TopSlotSelectorProps {
  variant?: "wing" | "mobile";
}

export function TopSlotSelector({ variant = "wing" }: TopSlotSelectorProps) {
  const { slots, activeSlot, loading, selectActiveSlot } = useSlots();
  const [open, setOpen] = useState(false);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  async function handleSelect(id: string) {
    if (activeSlot?.id === id) {
      setOpen(false);
      return;
    }
    try {
      setSwitchingId(id);
      await selectActiveSlot(id);
      setOpen(false);
    } finally {
      setSwitchingId(null);
    }
  }

  const isWing = variant === "wing";

  if (loading) {
    return (
      <div
        className={`h-10 animate-pulse rounded-lg ${
          isWing ? "w-48 bg-slate-400/30" : "w-32 bg-sky-900/50"
        }`}
      />
    );
  }

  if (!activeSlot) {
    return (
      <Link
        href="/slots"
        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-display text-xs font-bold tracking-wider uppercase transition ${
          isWing
            ? "bg-[#083350] text-amber-300 shadow hover:bg-[#0D466B]"
            : "osm-pill-amber"
        }`}
      >
        <Plus className="h-3.5 w-3.5" />
        <span>Criar 1º Slot</span>
      </Link>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      {isWing ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="Selecionar slot ativo"
          data-testid="top-slot-selector"
          className="group flex max-w-[270px] items-center gap-2.5 rounded-lg py-1 pr-2 text-left transition hover:opacity-90"
        >
          <ClubShield clubName={activeSlot.clubName} size="md" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate font-display text-lg leading-tight font-extrabold tracking-wide text-[#07263D] uppercase">
                {activeSlot.clubName}
              </span>
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#4CC827] ring-2 ring-white"
                title="Slot ativo"
              />
            </div>
            <p className="truncate text-xs italic text-slate-600">
              {activeSlot.league} ·{" "}
              <span className="font-mono-tabular not-italic font-semibold text-[#0E5B8A]">
                S{activeSlot.slotNumber}
              </span>
            </p>
          </div>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[#083350] transition-transform ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="Selecionar slot ativo"
          data-testid="top-slot-selector-mobile"
          className="flex max-w-[168px] items-center gap-1.5 rounded-lg border border-[#3589B8]/50 bg-[#051C2E]/85 px-2 py-1 text-left transition hover:border-[#20B0FA]"
        >
          <ClubShield clubName={activeSlot.clubName} size="xs" />
          <div className="min-w-0 flex-1">
            <span className="block truncate font-display text-sm leading-tight font-bold tracking-wide text-white uppercase">
              {activeSlot.clubName}
            </span>
            <span className="block truncate font-mono-tabular text-[10px] text-sky-300/90">
              S{activeSlot.slotNumber} · {activeSlot.simulationTime}
            </span>
          </div>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-sky-300 transition-transform ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>
      )}

      {open && (
        <div
          role="menu"
          className="osm-card absolute left-0 z-50 mt-2 w-72 overflow-hidden p-1 shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-[#3589B8]/35 px-3 py-2">
            <span className="font-display text-xs font-bold tracking-wider text-[#F5B82E] uppercase">
              Slots Ativos ({slots.length}/4)
            </span>
            <Link
              href="/slots"
              onClick={() => setOpen(false)}
              className="font-display text-xs font-bold tracking-wide text-sky-300 uppercase hover:text-white"
            >
              Gerir
            </Link>
          </div>

          <div className="divide-y divide-[#3589B8]/20 py-1">
            {slots.map((slot) => {
              const isSelected = slot.id === activeSlot.id;
              return (
                <button
                  key={slot.id}
                  type="button"
                  role="menuitem"
                  disabled={switchingId === slot.id}
                  onClick={() => void handleSelect(slot.id)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition ${
                    isSelected
                      ? "bg-[#20B0FA]/20 text-white"
                      : "text-slate-200 hover:bg-white/5"
                  }`}
                >
                  <ClubShield clubName={slot.clubName} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-display text-sm font-bold tracking-wide uppercase">
                        {slot.clubName}
                      </span>
                      <span className="shrink-0 font-mono-tabular text-xs font-bold text-[#38C4FF]">
                        {slot.squadValue.toFixed(1)}M€
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-sky-200/75">
                      <span className="truncate italic">{slot.league}</span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-0.5 font-mono-tabular">
                        <Clock className="h-3 w-3" />
                        {slot.simulationTime}
                      </span>
                    </div>
                  </div>
                  {isSelected && (
                    <Check className="h-4 w-4 shrink-0 text-[#4CC827]" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
