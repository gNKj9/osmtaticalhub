"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Plus, Shield, Swords } from "lucide-react";
import { useSlots } from "@/context/slot-context";
import { MAX_SLOTS, type SlotDTO, type SlotPayload } from "@/lib/slot-validation";
import { SlotCard } from "@/components/slots/slot-card";
import { SlotModal } from "@/components/slots/slot-modal";

const SLOT_POSITIONS = [1, 2, 3, 4] as const;

export default function SlotsPage() {
  const {
    slots,
    activeSlot,
    loading,
    error,
    createSlot,
    updateSlot,
    deleteSlot,
    selectActiveSlot,
  } = useSlots();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState<SlotDTO | null>(null);
  const [targetSlotNumber, setTargetSlotNumber] = useState<number | undefined>(
    undefined
  );
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const slotMap = new Map(slots.map((s) => [s.slotNumber, s]));
  const totalSquadValue = slots.reduce((sum, s) => sum + s.squadValue, 0);

  function openCreateModal(slotNum?: number) {
    setEditingSlot(null);
    setTargetSlotNumber(slotNum);
    setModalOpen(true);
  }

  function openEditModal(slot: SlotDTO) {
    setEditingSlot(slot);
    setTargetSlotNumber(slot.slotNumber);
    setModalOpen(true);
  }

  async function handleSave(payload: SlotPayload, editingId?: string) {
    setActionError(null);
    if (editingId) {
      await updateSlot(editingId, payload);
    } else {
      await createSlot(payload);
    }
  }

  async function handleActivate(id: string) {
    try {
      setActionBusy(true);
      setActionError(null);
      await selectActiveSlot(id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Erro ao ativar slot.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleDelete(slot: SlotDTO) {
    try {
      setActionBusy(true);
      setActionError(null);
      await deleteSlot(slot.id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Erro ao remover slot.");
    } finally {
      setActionBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Summary Strip */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4 sm:flex-row sm:items-center sm:p-5">
        <div>
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-emerald-400" />
            <span className="font-mono-tabular text-xs font-semibold tracking-wider text-emerald-400 uppercase">
              Gestão de Carreira OSM
            </span>
          </div>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-100">
            Clubes Ativos ({slots.length}/{MAX_SLOTS})
          </h2>
          <p className="mt-0.5 text-xs text-slate-400 sm:text-sm">
            Gere até 4 slots em simultâneo e alterna rapidamente o clube ativo no topo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {activeSlot && (
            <Link
              href="/contra-taticas"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#131C2B] px-3.5 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/40 hover:text-emerald-300"
            >
              <Swords className="h-4 w-4 text-emerald-400" />
              <span>Contra-Tática</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
          <button
            type="button"
            disabled={slots.length >= MAX_SLOTS}
            onClick={() => openCreateModal()}
            data-testid="add-slot-button"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
            <span>Adicionar Clube</span>
          </button>
        </div>
      </section>

      {/* Compact Stats Row */}
      <section className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-800/80 bg-[#0D141F] p-3.5">
          <span className="text-[11px] font-medium text-slate-400">
            Slots Ocupados
          </span>
          <p className="mt-1 font-mono-tabular text-lg font-bold text-slate-100 sm:text-xl">
            {slots.length}
            <span className="text-sm font-normal text-slate-500">/4</span>
          </p>
        </div>
        <div className="rounded-xl border border-slate-800/80 bg-[#0D141F] p-3.5">
          <span className="text-[11px] font-medium text-slate-400">
            Valor Global
          </span>
          <p className="mt-1 font-mono-tabular text-lg font-bold text-emerald-400 sm:text-xl">
            {totalSquadValue.toFixed(1)}
            <span className="ml-0.5 text-xs font-medium text-emerald-500/80">
              M€
            </span>
          </p>
        </div>
        <div className="rounded-xl border border-slate-800/80 bg-[#0D141F] p-3.5">
          <span className="text-[11px] font-medium text-slate-400">
            Slot Ativo
          </span>
          <p className="mt-1 truncate text-sm font-bold text-slate-100 sm:text-base">
            {activeSlot ? activeSlot.clubName : "Nenhum"}
          </p>
        </div>
      </section>

      {(error || actionError) && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {error ?? actionError}
        </div>
      )}

      {/* 4-Slot Tactical Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {SLOT_POSITIONS.map((n) => (
            <div
              key={n}
              className="h-56 animate-pulse rounded-2xl border border-slate-800/80 bg-[#0D141F]"
            />
          ))}
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {SLOT_POSITIONS.map((slotNum) => {
            const slot = slotMap.get(slotNum);
            if (slot) {
              return (
                <SlotCard
                  key={slot.id}
                  slot={slot}
                  busy={actionBusy}
                  onActivate={handleActivate}
                  onEdit={openEditModal}
                  onDelete={handleDelete}
                />
              );
            }

            return (
              <button
                key={slotNum}
                type="button"
                onClick={() => openCreateModal(slotNum)}
                data-testid={`empty-slot-${slotNum}`}
                className="group flex min-h-[212px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-[#0B111A]/70 p-6 text-center transition hover:border-emerald-500/50 hover:bg-[#0F1824]"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-400 transition group-hover:border-emerald-500/50 group-hover:bg-emerald-500/15 group-hover:text-emerald-400">
                  <Plus className="h-5 w-5" />
                </span>
                <span className="mt-3 font-mono-tabular text-xs font-bold tracking-wider text-slate-400 uppercase group-hover:text-emerald-300">
                  Slot {slotNum} Disponível
                </span>
                <span className="mt-1 text-xs text-slate-500">
                  Adicionar clube, liga, objetivo e hora de simulação
                </span>
              </button>
            );
          })}
        </section>
      )}

      <SlotModal
        open={modalOpen}
        editingSlot={editingSlot}
        defaultSlotNumber={targetSlotNumber}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSave}
      />
    </div>
  );
}
