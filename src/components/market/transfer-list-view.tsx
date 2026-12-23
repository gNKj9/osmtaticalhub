"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Coins,
  Plus,
  SlidersHorizontal,
  Tag,
  Trash2,
  TrendingUp,
} from "lucide-react";
import type { SlotDTO } from "@/lib/slot-validation";
import type { TransferTradeDTO } from "@/lib/transfer-validation";
import {
  computeFlippingAnalytics,
  DEFAULT_MARKET_RULES,
  getHoursSinceListed,
  getTradeProfitAndRoi,
} from "@/lib/market-engine";
import {
  SellTransferModal,
  type TradeActionMode,
} from "@/components/market/sell-transfer-modal";

interface TransferListViewProps {
  trades: TransferTradeDTO[];
  loading: boolean;
  activeSlot: SlotDTO | null;
  onRefresh: () => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onOpenNewListing: () => void;
}

function formatElapsed(hours: number): string {
  if (hours < 1) {
    const mins = Math.max(1, Math.round(hours * 60));
    return `${mins}m`;
  }
  if (hours < 24) {
    return `${hours.toFixed(1)}h`;
  }
  const days = Math.floor(hours / 24);
  const remH = Math.round(hours % 24);
  return `${days}d ${remH}h`;
}

function formatDateShort(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit" });
}

export function TransferListView({
  trades,
  loading,
  activeSlot,
  onRefresh,
  onDelete,
  onOpenNewListing,
}: TransferListViewProps) {
  const [showAllSlots, setShowAllSlots] = useState(false);
  const [selectedTrade, setSelectedTrade] = useState<TransferTradeDTO | null>(
    null
  );
  const [actionMode, setActionMode] = useState<TradeActionMode>("sell");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const scopedSlotId = showAllSlots ? null : activeSlot?.id ?? null;

  const analytics = useMemo(
    () => computeFlippingAnalytics(trades, { slotId: scopedSlotId }),
    [trades, scopedSlotId]
  );

  const scopedTrades = useMemo(
    () =>
      scopedSlotId ? trades.filter((t) => t.slotId === scopedSlotId) : trades,
    [trades, scopedSlotId]
  );

  const listedTrades = useMemo(
    () => scopedTrades.filter((t) => t.status === "LISTED"),
    [scopedTrades]
  );

  const soldTrades = useMemo(
    () =>
      scopedTrades
        .filter((t) => t.status === "SOLD")
        .sort(
          (a, b) =>
            new Date(b.soldAt ?? b.updatedAt).getTime() -
            new Date(a.soldAt ?? a.updatedAt).getTime()
        ),
    [scopedTrades]
  );

  async function handleDelete(id: string) {
    try {
      setDeletingId(id);
      await onDelete(id);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-5" data-testid="transfer-list-view">
      {/* Scope & Quick Add Bar */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4">
        <button
          type="button"
          onClick={() => setShowAllSlots((v) => !v)}
          data-testid="market-toggle-all-slots"
          className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
            showAllSlots
              ? "border-sky-500/50 bg-sky-500/15 text-sky-200"
              : "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              showAllSlots ? "bg-sky-400" : "bg-emerald-400"
            }`}
          />
          <span>
            {showAllSlots || !activeSlot
              ? "Todos os Slots"
              : `Slot Ativo: ${activeSlot.clubName}`}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenNewListing}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Listar Jogador</span>
        </button>
      </section>

      {/* 4 KPI Cards */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div
          data-testid="kpi-transfer-slots"
          className="rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4"
        >
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
            <Tag className="h-3.5 w-3.5 text-emerald-400" />
            Slots de Venda
          </span>
          <p className="mt-1.5 font-mono-tabular text-2xl font-extrabold text-slate-100">
            <span
              className={
                analytics.isOverLimit ? "text-amber-400" : "text-emerald-400"
              }
            >
              {analytics.listedCount}
            </span>
            <span className="text-base font-normal text-slate-500">
              /{analytics.maxSlots}
            </span>
          </p>
          {/* Visual 4-slot occupancy pips */}
          <div className="mt-2 grid grid-cols-4 gap-1">
            {[1, 2, 3, 4].map((idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full ${
                  idx <= analytics.listedCount
                    ? analytics.isOverLimit
                      ? "bg-amber-400"
                      : "bg-emerald-400"
                    : "bg-slate-800"
                }`}
              />
            ))}
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">
            {analytics.availableSlots > 0
              ? `${analytics.availableSlots} ${analytics.availableSlots === 1 ? "vaga livre" : "vagas livres"}`
              : analytics.isOverLimit
                ? "Acima de 4 (override)"
                : "Lista cheia"}
          </p>
        </div>

        <div
          data-testid="kpi-total-profit"
          className="rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4"
        >
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
            <Coins className="h-3.5 w-3.5 text-emerald-400" />
            Lucro Acumulado
          </span>
          <p
            className={`mt-1.5 font-mono-tabular text-2xl font-extrabold ${
              analytics.totalProfit >= 0 ? "text-emerald-400" : "text-rose-400"
            }`}
          >
            {analytics.totalProfit >= 0 ? "+" : ""}
            {analytics.totalProfit.toFixed(1)}M€
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-slate-500">
            Média {analytics.avgProfitPerSale >= 0 ? "+" : ""}
            {analytics.avgProfitPerSale.toFixed(1)}M€ /venda
          </p>
        </div>

        <div
          data-testid="kpi-avg-roi"
          className="rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4"
        >
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
            <TrendingUp className="h-3.5 w-3.5 text-sky-400" />
            ROI Médio
          </span>
          <p className="mt-1.5 font-mono-tabular text-2xl font-extrabold text-sky-300">
            {analytics.avgRoi.toFixed(1)}%
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-slate-500">
            Em lista: {analytics.totalInvestedInListed.toFixed(1)}M€
          </p>
        </div>

        <div
          data-testid="kpi-sold-count"
          className="rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4"
        >
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            Vendas Concluídas
          </span>
          <p className="mt-1.5 font-mono-tabular text-2xl font-extrabold text-slate-100">
            {analytics.soldCount}
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-slate-500">
            {analytics.stuckCount > 0
              ? `${analytics.stuckCount} há +24h na lista`
              : "Sem jogadores empancados"}
          </p>
        </div>
      </section>

      {/* Active Listings Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-100">
            Em Venda Agora ({listedTrades.length})
          </h3>
          {analytics.expectedListedProfit > 0 && (
            <span className="font-mono-tabular text-xs text-emerald-400">
              Lucro potencial: +{analytics.expectedListedProfit.toFixed(1)}M€
            </span>
          )}
        </div>

        {loading ? (
          <div className="h-32 animate-pulse rounded-2xl border border-slate-800 bg-[#0D141F]" />
        ) : listedTrades.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-[#0B111A] px-6 py-10 text-center">
            <p className="text-sm font-semibold text-slate-300">
              Nenhum jogador em lista neste momento
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Usa a Calculadora para encontrar o Sweet Spot e clicar em{" "}
              <strong className="text-slate-300">Listar nos 4 Slots</strong>.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {listedTrades.map((trade) => {
              const hours = getHoursSinceListed(trade.listedAt);
              const isStuck = hours >= DEFAULT_MARKET_RULES.stuckHoursThreshold;
              const { profit, roi } = getTradeProfitAndRoi(trade);

              return (
                <article
                  key={trade.id}
                  data-testid="listed-trade-card"
                  className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                    isStuck
                      ? "border-amber-500/45 bg-[#121622]"
                      : "border-slate-800/90 bg-[#0D141F]"
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-emerald-300">
                          {trade.position}
                        </span>
                        <span className="font-mono-tabular text-xs font-bold text-slate-200">
                          {trade.overall} OVR
                        </span>
                        <span className="font-mono-tabular text-[11px] text-slate-500">
                          {trade.age} anos
                        </span>
                        {trade.slot && showAllSlots && (
                          <span className="rounded border border-slate-800 bg-[#090F17] px-1.5 py-0.5 font-mono-tabular text-[10px] text-slate-400">
                            S{trade.slot.slotNumber}
                          </span>
                        )}
                      </div>

                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono-tabular text-[11px] font-semibold ${
                          isStuck
                            ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                            : "border-slate-800 bg-[#090F17] text-slate-400"
                        }`}
                      >
                        {isStuck ? (
                          <AlertTriangle className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        {formatElapsed(hours)}
                        {isStuck ? " · Empancado" : ""}
                      </span>
                    </div>

                    <h4 className="mt-2.5 truncate text-base font-bold text-slate-100">
                      {trade.playerName}
                    </h4>

                    <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded-xl border border-slate-800 bg-[#090F17] p-2">
                        <span className="block text-[10px] text-slate-500">
                          Compra
                        </span>
                        <span className="font-mono-tabular font-bold text-slate-200">
                          {trade.buyPrice.toFixed(1)}M€
                        </span>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-[#090F17] p-2">
                        <span className="block text-[10px] text-slate-500">
                          Listado
                        </span>
                        <span className="font-mono-tabular font-bold text-emerald-400">
                          {trade.listPrice.toFixed(1)}M€
                        </span>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-[#090F17] p-2">
                        <span className="block text-[10px] text-slate-500">
                          Lucro Prev.
                        </span>
                        <span className="font-mono-tabular font-bold text-sky-300">
                          +{profit.toFixed(1)}M€ ({roi.toFixed(0)}%)
                        </span>
                      </div>
                    </div>

                    {trade.notes && (
                      <p className="mt-2 text-[11px] text-slate-400">
                        {trade.notes}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-800/70 pt-3">
                    <button
                      type="button"
                      data-testid="mark-sold-button"
                      onClick={() => {
                        setActionMode("sell");
                        setSelectedTrade(trade);
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Marcar Vendido</span>
                    </button>

                    <button
                      type="button"
                      data-testid="adjust-price-button"
                      onClick={() => {
                        setActionMode("reprice");
                        setSelectedTrade(trade);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#090F17] px-2.5 py-2 text-xs font-semibold text-amber-300 transition hover:border-amber-500/50"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      <span>Baixar Preço</span>
                    </button>

                    <button
                      type="button"
                      disabled={deletingId === trade.id}
                      onClick={() => void handleDelete(trade.id)}
                      aria-label={`Remover ${trade.playerName}`}
                      className="rounded-lg border border-slate-800 bg-[#090F17] p-2 text-slate-400 transition hover:border-rose-500/50 hover:text-rose-300 disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Sold History Section */}
      <section className="space-y-3">
        <h3 className="text-sm font-bold text-slate-100">
          Histórico de Vendas ({soldTrades.length})
        </h3>

        {soldTrades.length === 0 ? (
          <div className="rounded-2xl border border-slate-800/80 bg-[#0D141F] px-5 py-6 text-center text-xs text-slate-500">
            Ainda sem vendas concluídas neste filtro.
          </div>
        ) : (
          <div className="space-y-2">
            {soldTrades.map((trade) => {
              const { profit, roi, effectiveExitPrice } =
                getTradeProfitAndRoi(trade);
              return (
                <article
                  key={trade.id}
                  data-testid="sold-trade-card"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/90 bg-[#0D141F] px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-slate-300">
                        {trade.position}
                      </span>
                      <span className="truncate text-sm font-bold text-slate-100">
                        {trade.playerName}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-slate-500">
                        {trade.overall} OVR · {trade.age}a
                      </span>
                      <span className="font-mono-tabular text-[11px] text-slate-500">
                        {formatDateShort(trade.soldAt)}
                      </span>
                    </div>
                    <p className="mt-1 font-mono-tabular text-xs text-slate-400">
                      Compra {trade.buyPrice.toFixed(1)}M€ → Vendido{" "}
                      <strong className="text-slate-200">
                        {effectiveExitPrice.toFixed(1)}M€
                      </strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p
                        className={`font-mono-tabular text-sm font-extrabold ${
                          profit >= 0 ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {profit >= 0 ? "+" : ""}
                        {profit.toFixed(2)}M€
                      </p>
                      <p className="font-mono-tabular text-[11px] text-sky-300">
                        {roi.toFixed(1)}% ROI
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={deletingId === trade.id}
                      onClick={() => void handleDelete(trade.id)}
                      aria-label={`Remover venda de ${trade.playerName}`}
                      className="rounded-lg border border-slate-800 bg-[#090F17] p-2 text-slate-500 hover:border-rose-500/50 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <SellTransferModal
        trade={selectedTrade}
        mode={actionMode}
        onClose={() => setSelectedTrade(null)}
        onSaved={() => {
          void onRefresh();
        }}
      />
    </div>
  );
}
