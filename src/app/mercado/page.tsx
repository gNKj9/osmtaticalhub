"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Calculator, CheckCircle2, Compass, Tag } from "lucide-react";
import { useSlots } from "@/context/slot-context";
import { computeReinvestmentPlan } from "@/lib/market-engine";
import type { TransferTradeDTO } from "@/lib/transfer-validation";
import type { ScoutCriteria } from "@/lib/scout-helper";
import { FlipCalculatorView } from "@/components/market/flip-calculator-view";
import { TargetComparator } from "@/components/market/target-comparator";
import { TransferListView } from "@/components/market/transfer-list-view";
import { ScoutBuilderView } from "@/components/market/scout-builder-view";
import {
  ListTransferModal,
  type TransferDraft,
} from "@/components/market/list-transfer-modal";
import { TransferArrowBadge } from "@/components/ui/osm-icons";

type MarketSubView = "calculator" | "list" | "scout";

export default function MercadoPage() {
  const { slots, activeSlot } = useSlots();

  const [subView, setSubView] = useState<MarketSubView>("calculator");
  const [trades, setTrades] = useState<TransferTradeDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState<TransferDraft | null>(null);
  const [scoutDraft, setScoutDraft] = useState<{
    criteria: ScoutCriteria;
    tip: string;
  } | null>(null);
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

  const activeSlotListedTrades = useMemo(
    () =>
      trades.filter(
        (t) =>
          t.status === "LISTED" &&
          (!activeSlot || t.slotId === activeSlot.id)
      ),
    [trades, activeSlot]
  );

  const reinvestmentPlan = useMemo(
    () => computeReinvestmentPlan(activeSlot, activeSlotListedTrades),
    [activeSlot, activeSlotListedTrades]
  );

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
      {/* Broadcast Header + Pills + 3 Sub-Tabs */}
      <section className="osm-card space-y-4 p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <TransferArrowBadge className="h-10 w-10" />
            <div>
              <span className="osm-card-gold-title text-xs">
                Assistente de Mercado OSM
              </span>
              <h2 className="font-display text-2xl leading-tight font-extrabold tracking-wide text-white uppercase">
                Flipping & Olheiro
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="osm-pill-amber rounded-full px-3 py-1 font-display text-xs font-extrabold tracking-wider font-mono-tabular uppercase">
              Lista: {activeSlotListedCount}/4
            </span>
            {activeSlot && (
              <span className="osm-pill-cyan rounded-full px-3 py-1 font-display text-xs font-extrabold tracking-wider font-mono-tabular uppercase">
                {activeSlot.clubName} · {activeSlot.squadValue.toFixed(1)}M€
              </span>
            )}
          </div>
        </div>

        {/* 3-Tab Glossy Sub-Navigation */}
        <div
          role="tablist"
          aria-label="Vistas do Mercado"
          className="osm-card-inset grid grid-cols-3 gap-1.5 rounded-xl p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subView === "calculator"}
            data-testid="market-subtab-calculator"
            onClick={() => setSubView("calculator")}
            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 font-display text-xs font-extrabold tracking-wider uppercase transition sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm ${
              subView === "calculator"
                ? "osm-pill-amber"
                : "text-sky-100/75 hover:bg-white/5 hover:text-white"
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
            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 font-display text-xs font-extrabold tracking-wider uppercase transition sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm ${
              subView === "list"
                ? "osm-pill-amber"
                : "text-sky-100/75 hover:bg-white/5 hover:text-white"
            }`}
          >
            <span className="flex items-center gap-1">
              <Tag className="h-3.5 w-3.5 shrink-0" />
              <span className="rounded-full bg-[#051828]/80 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-[#F5B82E] sm:hidden">
                {activeSlotListedCount}/4
              </span>
            </span>
            <span className="truncate sm:hidden">Lista</span>
            <span className="hidden truncate sm:inline">Lista & Lucros</span>
            <span className="hidden rounded-full bg-[#051828]/80 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-[#F5B82E] sm:inline-block">
              {activeSlotListedCount}/4
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subView === "scout"}
            data-testid="market-subtab-scout"
            onClick={() => setSubView("scout")}
            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 font-display text-xs font-extrabold tracking-wider uppercase transition sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm ${
              subView === "scout"
                ? "osm-pill-amber"
                : "text-sky-100/75 hover:bg-white/5 hover:text-white"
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
          className="osm-card flex flex-wrap items-center justify-between gap-2 border-[#4CC827]/60 px-4 py-3 text-xs text-white"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4CC827]" />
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
                className="osm-pill-green rounded-lg px-3 py-1 font-display text-xs font-extrabold tracking-wider uppercase"
              >
                Ver Lista & Lucros
              </button>
            )}
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-sky-200/80 hover:text-white"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {subView === "calculator" && (
        <div className="space-y-6">
          <FlipCalculatorView onListPlayer={(d) => handleOpenModal(d)} />
          <TargetComparator
            activeSlot={activeSlot}
            reinvestmentPlan={reinvestmentPlan}
          />
        </div>
      )}

      {subView === "list" && (
        <TransferListView
          trades={trades}
          loading={loading}
          activeSlot={activeSlot}
          onRefresh={refreshTrades}
          onDelete={handleDelete}
          onOpenNewListing={() => handleOpenModal(null)}
          onOpenScoutWithCriteria={(criteria, tip) => {
            setScoutDraft({ criteria, tip });
            setSubView("scout");
          }}
        />
      )}

      {subView === "scout" && (
        <ScoutBuilderView
          initialCriteria={scoutDraft?.criteria ?? null}
          initialTip={scoutDraft?.tip ?? null}
        />
      )}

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
