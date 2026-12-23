"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, Clock, Plus, Shield } from "lucide-react";
import { useSlots } from "@/context/slot-context";

export function TopSlotSelector() {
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

  if (loading) {
    return (
      <div className="h-9 w-44 animate-pulse rounded-lg border border-slate-800 bg-[#111926]" />
    );
  }

  if (!activeSlot) {
    return (
      <Link
        href="/slots"
        className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20"
      >
        <Plus className="h-3.5 w-3.5" />
        <span>Criar 1º Slot</span>
      </Link>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Selecionar slot ativo"
        data-testid="top-slot-selector"
        className="flex max-w-[230px] items-center gap-2 rounded-lg border border-slate-700/80 bg-[#121A26] px-2.5 py-1.5 text-left transition hover:border-emerald-500/50 hover:bg-[#162030] sm:max-w-[340px] sm:px-3"
      >
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-emerald-500/15 font-mono-tabular text-[11px] font-bold text-emerald-400">
          S{activeSlot.slotNumber}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-xs font-semibold text-slate-100 sm:text-sm">
              {activeSlot.clubName}
            </span>
          </div>
          <div className="hidden items-center gap-2 text-[11px] text-slate-400 sm:flex">
            <span className="truncate">{activeSlot.league}</span>
            <span className="text-slate-600">•</span>
            <span className="font-mono-tabular text-emerald-400">
              {activeSlot.squadValue.toFixed(1)}M€
            </span>
            <span className="text-slate-600">•</span>
            <span className="inline-flex items-center gap-0.5 font-mono-tabular">
              <Clock className="h-3 w-3" />
              {activeSlot.simulationTime}
            </span>
          </div>
        </div>

        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
            open ? "rotate-180 text-emerald-400" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-72 overflow-hidden rounded-xl border border-slate-700/90 bg-[#0F1622] shadow-2xl shadow-black/60"
        >
          <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2">
            <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              Slots Ativos ({slots.length}/4)
            </span>
            <Link
              href="/slots"
              onClick={() => setOpen(false)}
              className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300"
            >
              Gerir slots
            </Link>
          </div>

          <div className="divide-y divide-slate-800/70 p-1">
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
                      ? "bg-emerald-500/12 text-slate-100"
                      : "text-slate-300 hover:bg-slate-800/70"
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md font-mono-tabular text-xs font-bold ${
                      isSelected
                        ? "bg-emerald-500 text-slate-950"
                        : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    S{slot.slotNumber}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold">
                        {slot.clubName}
                      </span>
                      <span className="shrink-0 font-mono-tabular text-[11px] text-emerald-400">
                        {slot.squadValue.toFixed(1)}M€
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400">
                      <span className="truncate">{slot.league}</span>
                      <span className="text-slate-600">•</span>
                      <span>Obj. {slot.objective}</span>
                      <span className="text-slate-600">•</span>
                      <span className="font-mono-tabular">{slot.simulationTime}</span>
                    </div>
                  </div>
                  {isSelected ? (
                    <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <Shield className="h-3.5 w-3.5 shrink-0 text-slate-600" />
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
