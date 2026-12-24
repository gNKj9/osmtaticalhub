"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, SlidersHorizontal, X } from "lucide-react";
import type { TransferTradeDTO } from "@/lib/transfer-validation";
import { getMaxAllowedListPrice } from "@/lib/market-engine";

export type TradeActionMode = "sell" | "reprice";

interface SellTransferModalProps {
  trade: TransferTradeDTO | null;
  mode: TradeActionMode;
  suggestedPrice?: number | null;
  onClose: () => void;
  onSaved: (trade: TransferTradeDTO) => void;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function SellTransferModal({
  trade,
  mode,
  suggestedPrice = null,
  onClose,
  onSaved,
}: SellTransferModalProps) {
  const [price, setPrice] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!trade) return;
    setError(null);
    if (mode === "reprice" && typeof suggestedPrice === "number") {
      setPrice(suggestedPrice.toFixed(1));
    } else {
      setPrice(String(trade.listPrice));
    }
    setNotes(trade.notes ?? "");
  }, [trade, mode, suggestedPrice]);

  if (!trade) return null;

  const isSell = mode === "sell";
  const maxAllowedPrice = getMaxAllowedListPrice(trade.baseValue);
  const numericPrice = Number(price.replace(",", "."));
  const previewProfit = Number.isFinite(numericPrice)
    ? round2(numericPrice - trade.buyPrice)
    : 0;
  const previewRoi =
    Number.isFinite(numericPrice) && trade.buyPrice > 0
      ? Math.round(((numericPrice - trade.buyPrice) / trade.buyPrice) * 1000) /
        10
      : 0;

  function applyDiscount(percent: number) {
    if (!trade) return;
    const discounted = Math.max(
      round2(trade.baseValue * 1.05),
      round2(trade.listPrice * (1 - percent / 100))
    );
    setPrice(String(discounted));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!trade) return;
    setError(null);

    try {
      setSubmitting(true);
      const payload = isSell
        ? {
            status: "SOLD",
            soldPrice: Number(price.replace(",", ".")),
            soldAt: new Date().toISOString(),
            notes: notes.trim() || null,
          }
        : {
            listPrice: Number(price.replace(",", ".")),
            notes: notes.trim() || null,
          };

      const res = await fetch(`/api/transfers/${trade.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = (await res.json().catch(() => ({}))) as {
        trade?: TransferTradeDTO;
        error?: string;
      };

      if (!res.ok || !body.trade) {
        throw new Error(body.error ?? "Erro ao atualizar operação.");
      }

      onSaved(body.trade);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao atualizar operação."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sell-transfer-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="osm-card w-full max-w-md rounded-b-none p-5 sm:rounded-xl sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
          <div className="flex items-center gap-2.5">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                isSell
                  ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-400"
                  : "border-amber-500/40 bg-amber-500/12 text-amber-400"
              }`}
            >
              {isSell ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <SlidersHorizontal className="h-4 w-4" />
              )}
            </span>
            <div>
              <h2
                id="sell-transfer-modal-title"
                className="text-base font-bold text-slate-100"
              >
                {isSell ? "Marcar como Vendido" : "Ajustar Preço de Lista"}
              </h2>
              <p className="text-xs text-slate-400">
                {trade.playerName} ({trade.position} · {trade.overall} OVR)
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

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="action-price"
                className="block text-xs font-medium text-slate-300"
              >
                {isSell ? "Valor de Venda Final (M€)" : "Novo Preço de Lista (M€)"}
              </label>
              <span className="font-mono-tabular text-[11px] text-slate-500">
                Compra: {trade.buyPrice.toFixed(1)}M€ · Teto:{" "}
                {(trade.baseValue * 2.5).toFixed(1)}M€ (máx.{" "}
                {maxAllowedPrice.toFixed(2)}M€)
              </span>
            </div>

            <input
              id="action-price"
              name="price"
              type="number"
              step="0.05"
              min="0.1"
              max={!isSell ? maxAllowedPrice : undefined}
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3.5 py-2.5 font-mono-tabular text-lg font-bold text-emerald-400 focus:border-emerald-500 focus:outline-none"
            />

            {!isSell && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {typeof suggestedPrice === "number" && (
                  <button
                    type="button"
                    onClick={() => setPrice(suggestedPrice.toFixed(1))}
                    className="rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-1 font-mono-tabular text-[11px] font-bold text-emerald-300 hover:border-emerald-400"
                  >
                    Sweet Spot ({suggestedPrice.toFixed(1)}M€)
                  </button>
                )}
                {[5, 10, 15].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => applyDiscount(pct)}
                    className="rounded-lg border border-slate-700 bg-[#090F17] px-2.5 py-1 font-mono-tabular text-[11px] font-semibold text-amber-300 hover:border-amber-500/50"
                  >
                    -{pct}% rápido
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#090F17] px-3.5 py-2.5 text-xs">
            <span className="text-slate-400">
              {isSell ? "Lucro Líquido Real" : "Lucro Previsto Ajustado"}
            </span>
            <span
              className={`font-mono-tabular font-bold ${
                previewProfit >= 0 ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {previewProfit >= 0 ? "+" : ""}
              {previewProfit.toFixed(2)}M€ ({previewRoi.toFixed(1)}% ROI)
            </span>
          </div>

          <div>
            <label
              htmlFor="action-notes"
              className="block text-xs font-medium text-slate-300"
            >
              Notas (opcional)
            </label>
            <input
              id="action-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="ex: Saiu no 1º ciclo após baixar 5%"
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
              data-testid={
                isSell ? "confirm-mark-sold" : "confirm-reprice-transfer"
              }
              className={`rounded-xl px-4 py-2 font-display text-sm font-extrabold tracking-wider uppercase transition disabled:opacity-50 ${
                isSell ? "osm-pill-green" : "osm-pill-amber"
              }`}
            >
              {submitting
                ? "A guardar..."
                : isSell
                  ? "Confirmar Venda"
                  : "Atualizar Preço"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
