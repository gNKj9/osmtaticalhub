"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertTriangle, Tag, X } from "lucide-react";
import type { SlotDTO } from "@/lib/slot-validation";
import {
  PLAYER_POSITIONS,
  type PlayerPosition,
  type TransferTradeDTO,
} from "@/lib/transfer-validation";
import {
  DEFAULT_MARKET_RULES,
  getMaxAllowedListPrice,
} from "@/lib/market-engine";

export interface TransferDraft {
  baseValue: number;
  buyPrice: number;
  age: number;
  listPrice: number;
}

interface ListTransferModalProps {
  open: boolean;
  draft: TransferDraft | null;
  slots: SlotDTO[];
  activeSlot: SlotDTO | null;
  listedCountBySlot: Record<string, number>;
  onClose: () => void;
  onSaved: (trade: TransferTradeDTO, limitWarning: string | null) => void;
}

export function ListTransferModal({
  open,
  draft,
  slots,
  activeSlot,
  listedCountBySlot,
  onClose,
  onSaved,
}: ListTransferModalProps) {
  const [slotId, setSlotId] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [position, setPosition] = useState<PlayerPosition>("ATA");
  const [age, setAge] = useState("22");
  const [overall, setOverall] = useState("81");
  const [baseValue, setBaseValue] = useState("8.0");
  const [buyPrice, setBuyPrice] = useState("8.8");
  const [listPrice, setListPrice] = useState("18.0");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSlotId(activeSlot?.id ?? slots[0]?.id ?? "");
    setPlayerName("");
    setPosition("ATA");
    setOverall("81");
    setNotes("");
    if (draft) {
      setAge(String(draft.age));
      setBaseValue(String(draft.baseValue));
      setBuyPrice(String(draft.buyPrice));
      setListPrice(String(draft.listPrice));
    } else {
      setAge("22");
      setBaseValue("8.0");
      setBuyPrice("8.8");
      setListPrice("18.0");
    }
  }, [open, draft, activeSlot, slots]);

  if (!open) return null;

  const currentSlotListed = listedCountBySlot[slotId] ?? 0;
  const atOrOverLimit =
    currentSlotListed >= DEFAULT_MARKET_RULES.maxTransferSlots;
  const parsedBaseNum = Number(baseValue.replace(",", "."));
  const maxAllowedListPrice =
    Number.isFinite(parsedBaseNum) && parsedBaseNum >= 0.1
      ? getMaxAllowedListPrice(parsedBaseNum)
      : null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!slotId) {
      setError("Cria primeiro um slot em /slots antes de listar jogadores.");
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch("/api/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slotId,
          playerName: playerName.trim(),
          position,
          age: Number(age),
          overall: Number(overall),
          baseValue: Number(baseValue.replace(",", ".")),
          buyPrice: Number(buyPrice.replace(",", ".")),
          listPrice: Number(listPrice.replace(",", ".")),
          status: "LISTED",
          notes: notes.trim() || null,
        }),
      });

      const body = (await res.json().catch(() => ({}))) as {
        trade?: TransferTradeDTO;
        limitWarning?: string | null;
        error?: string;
      };

      if (!res.ok || !body.trade) {
        throw new Error(body.error ?? "Erro ao listar o jogador.");
      }

      onSaved(body.trade, body.limitWarning ?? null);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao listar o jogador."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="list-transfer-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="osm-card max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-b-none p-5 sm:rounded-xl sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/12 text-emerald-400">
              <Tag className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="list-transfer-modal-title"
                className="text-base font-bold text-slate-100"
              >
                Listar nos 4 Slots de Venda
              </h2>
              <p className="text-xs text-slate-400">
                Regista o jogador em lista para acompanhar tempo e lucro real.
              </p>
            </div>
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

        {slots.length === 0 ? (
          <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
            Precisas de criar pelo menos 1 clube em{" "}
            <Link
              href="/slots"
              onClick={onClose}
              className="font-semibold text-emerald-300 underline"
            >
              Slots
            </Link>{" "}
            para listar jogadores.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {error && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {error}
              </div>
            )}

            {atOrOverLimit && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>
                  Este slot já tem {currentSlotListed}/4 jogadores em venda.
                  Podes continuar (override) se ainda fores limpar um vendido.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="transfer-slotId"
                  className="block text-xs font-medium text-slate-300"
                >
                  Clube (Slot)
                </label>
                <select
                  id="transfer-slotId"
                  value={slotId}
                  onChange={(e) => setSlotId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3 py-2.5 text-xs font-semibold text-slate-100 focus:border-emerald-500 focus:outline-none"
                >
                  {slots.map((s) => (
                    <option key={s.id} value={s.id} className="bg-[#0D141F]">
                      S{s.slotNumber} — {s.clubName} (
                      {listedCountBySlot[s.id] ?? 0}/4)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="transfer-playerName"
                  className="block text-xs font-medium text-slate-300"
                >
                  Nome do Jogador
                </label>
                <input
                  id="transfer-playerName"
                  name="playerName"
                  type="text"
                  required
                  placeholder="ex: Savinho, Nico Williams"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label
                  htmlFor="transfer-position"
                  className="block text-xs font-medium text-slate-300"
                >
                  Posição
                </label>
                <select
                  id="transfer-position"
                  value={position}
                  onChange={(e) =>
                    setPosition(e.target.value as PlayerPosition)
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D14] px-2.5 py-2 font-mono-tabular text-xs font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                >
                  {PLAYER_POSITIONS.map((p) => (
                    <option key={p} value={p} className="bg-[#0D141F]">
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="transfer-age"
                  className="block text-xs font-medium text-slate-300"
                >
                  Idade
                </label>
                <input
                  id="transfer-age"
                  type="number"
                  min="15"
                  max="45"
                  required
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3 py-2 font-mono-tabular text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="transfer-overall"
                  className="block text-xs font-medium text-slate-300"
                >
                  Overall
                </label>
                <input
                  id="transfer-overall"
                  type="number"
                  min="40"
                  max="140"
                  required
                  value={overall}
                  onChange={(e) => setOverall(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3 py-2 font-mono-tabular text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label
                  htmlFor="transfer-baseValue"
                  className="block text-[11px] font-medium text-slate-400"
                >
                  Valor Base (M€)
                </label>
                <input
                  id="transfer-baseValue"
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  value={baseValue}
                  onChange={(e) => setBaseValue(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#090D14] px-2.5 py-2 font-mono-tabular text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="transfer-buyPrice"
                  className="block text-[11px] font-medium text-slate-400"
                >
                  Compra (M€)
                </label>
                <input
                  id="transfer-buyPrice"
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  value={buyPrice}
                  onChange={(e) => setBuyPrice(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-[#090D14] px-2.5 py-2 font-mono-tabular text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="transfer-listPrice"
                  className="block text-[11px] font-medium text-emerald-400"
                >
                  Listar a (M€)
                </label>
                <input
                  id="transfer-listPrice"
                  type="number"
                  step="0.05"
                  min="0.1"
                  max={maxAllowedListPrice ?? undefined}
                  required
                  value={listPrice}
                  onChange={(e) => setListPrice(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-emerald-500/50 bg-[#090D14] px-2.5 py-2 font-mono-tabular text-xs font-bold text-emerald-300 focus:border-emerald-400 focus:outline-none"
                />
              </div>
            </div>

            {maxAllowedListPrice !== null && (
              <p className="-mt-2 font-mono-tabular text-[10px] text-slate-400">
                Teto OSM (2.5×):{" "}
                <span className="text-slate-200">
                  {(parsedBaseNum * 2.5).toFixed(2)}M€
                </span>{" "}
                · aceita até{" "}
                <span className="text-emerald-300">
                  {maxAllowedListPrice.toFixed(2)}M€
                </span>{" "}
                c/ margem de arredondamento
              </p>
            )}

            <div>
              <label
                htmlFor="transfer-notes"
                className="block text-xs font-medium text-slate-300"
              >
                Notas (opcional)
              </label>
              <input
                id="transfer-notes"
                type="text"
                placeholder="ex: Comprado no Olheiro, testar 2.2x nas primeiras 24h"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                data-testid="submit-list-transfer"
                className="osm-pill-amber rounded-xl px-4 py-2 font-display text-sm font-extrabold tracking-wider uppercase transition disabled:opacity-50"
              >
                {submitting
                  ? "A guardar..."
                  : atOrOverLimit
                    ? "Listar Mesmo Assim"
                    : "Adicionar à Lista"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
