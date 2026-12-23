"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Calculator,
  CheckCircle2,
  Compass,
  Tag,
  TrendingUp,
} from "lucide-react";
import { useSlots } from "@/context/slot-context";
import type { TransferTradeDTO } from "@/lib/transfer-validation";
import { FlipCalculatorView } from "@/components/market/flip-calculator-view";
import { TransferListView } from "@/components/market/transfer-list-view";
import { ScoutBuilderView } from "@/components/market/scout-builder-view";
import {
  ListTransferModal,
  type TransferDraft,
} from "@/components/market/list-transfer-modal";

type MarketSubView = "calculator" | "list" | "scout";

export default function MercadoPage() {
  const { slots, activeSlot } = useSlots();

  const [subView, setSubView] = useState<MarketSubView>("calculator");
  const [trades, setTrades] = useState<TransferTradeDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState<TransferDraft | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refreshTrades = useCallback(async () => {
    try {
      const res = await fetch("/api/transfers", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { trades: TransferTradeDTO[] };
      setTrades(data.trades);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshTrades();
  }, [refreshTrades]);

  const listedCountBySlot = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const t of trades) {
      if (t.status === "LISTED") {
        counts[t.slotId] = (counts[t.slotId] ?? 0) + 1;
      }
    }
    return counts;
  }, [trades]);

  const activeSlotListedCount = activeSlot
    ? (listedCountBySlot[activeSlot.id] ?? 0)
    : trades.filter((t) => t.status === "LISTED").length;

  function handleOpenModal(nextDraft: TransferDraft | null) {
    setDraft(nextDraft);
    setModalOpen(true);
  }

  function handleSaved(trade: TransferTradeDTO, limitWarning: string | null) {
    setTrades((prev) => [trade, ...prev]);
    setNotice(
      limitWarning ??
        `${trade.playerName} listado a ${trade.listPrice.toFixed(1)}M€ nos slots de venda.`
    );
    void refreshTrades();
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/transfers/${id}`, { method: "DELETE" });
    if (res.ok) {
      setTrades((prev) => prev.filter((t) => t.id !== id));
    }
  }

  return (
    <div className="space-y-5">
      {/* Header + Sub-Navigation */}
      <section className="space-y-4 rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-400" />
              <span className="font-mono-tabular text-xs font-semibold tracking-wider text-emerald-400 uppercase">
                Assistente de Mercado OSM
              </span>
            </div>
            <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-100 sm:text-xl">
              Flipping & Olheiro
              {activeSlot ? (
                <span className="ml-2 text-sm font-medium text-slate-400">
                  — {activeSlot.clubName} ({activeSlotListedCount}/4 em venda)
                </span>
              ) : null}
            </h2>
          </div>
        </div>

        {/* 3-Tab Sub-Navigation (mobile-safe without truncation) */}
        <div
          role="tablist"
          aria-label="Vistas do Mercado"
          className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-800 bg-[#090F17] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subView === "calculator"}
            data-testid="market-subtab-calculator"
            onClick={() => setSubView("calculator")}
            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-[11px] font-semibold transition sm:flex-row sm:gap-1.5 sm:px-2 sm:text-xs ${
              subView === "calculator"
                ? "bg-emerald-500 text-slate-950 shadow"
                : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
            }`}
          >
            <Calculator className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Calculadora</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subView === "list"}
            data-testid="market-subtab-list"
            onClick={() => setSubView("list")}
            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-[11px] font-semibold transition sm:flex-row sm:gap-1.5 sm:px-2 sm:text-xs ${
              subView === "list"
                ? "bg-emerald-500 text-slate-950 shadow"
                : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
            }`}
          >
            <span className="flex items-center gap-1">
              <Tag className="h-3.5 w-3.5 shrink-0" />
              <span
                className={`shrink-0 rounded-full px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold sm:hidden ${
                  subView === "list"
                    ? "bg-slate-950/20 text-slate-950"
                    : "bg-emerald-500/20 text-emerald-300"
                }`}
              >
                {activeSlotListedCount}/4
              </span>
            </span>
            <span className="truncate sm:hidden">Lista</span>
            <span className="hidden truncate sm:inline">Lista & Lucros</span>
            <span
              className={`hidden shrink-0 rounded-full px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold sm:inline-block ${
                subView === "list"
                  ? "bg-slate-950/20 text-slate-950"
                  : "bg-emerald-500/20 text-emerald-300"
              }`}
            >
              {activeSlotListedCount}/4
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subView === "scout"}
            data-testid="market-subtab-scout"
            onClick={() => setSubView("scout")}
            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-[11px] font-semibold transition sm:flex-row sm:gap-1.5 sm:px-2 sm:text-xs ${
              subView === "scout"
                ? "bg-emerald-500 text-slate-950 shadow"
                : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
            }`}
          >
            <Compass className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Olheiro</span>
          </button>
        </div>
      </section>

      {/* Saved Feedback Banner */}
      {notice && (
        <div
          data-testid="transfer-saved-notice"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{notice}</span>
          </span>
          <div className="flex items-center gap-2">
            {subView !== "list" && (
              <button
                type="button"
                onClick={() => {
                  setNotice(null);
                  setSubView("list");
                }}
                className="rounded-lg bg-emerald-500 px-3 py-1 font-bold text-slate-950 hover:bg-emerald-400"
              >
                Ver Lista & Lucros
              </button>
            )}
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-slate-400 hover:text-slate-200"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {subView === "calculator" && (
        <FlipCalculatorView onListPlayer={(d) => handleOpenModal(d)} />
      )}

      {subView === "list" && (
        <TransferListView
          trades={trades}
          loading={loading}
          activeSlot={activeSlot}
          onRefresh={refreshTrades}
          onDelete={handleDelete}
          onOpenNewListing={() => handleOpenModal(null)}
        />
      )}

      {subView === "scout" && <ScoutBuilderView />}

      <ListTransferModal
        open={modalOpen}
        draft={draft}
        slots={slots}
        activeSlot={activeSlot}
        listedCountBySlot={listedCountBySlot}
        onClose={() => setModalOpen(false)}
        onSaved={handleSaved}
      />
    </div>
  );
}
