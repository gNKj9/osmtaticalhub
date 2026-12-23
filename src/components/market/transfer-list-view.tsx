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
      <section className="osm-card flex flex-wrap items-center justify-between gap-3 p-4">
        <button
          type="button"
          onClick={() => setShowAllSlots((v) => !v)}
          data-testid="market-toggle-all-slots"
          className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase transition ${
            showAllSlots ? "osm-pill-cyan" : "osm-card-inset text-sky-100"
          }`}
        >
          <span>
            {showAllSlots || !activeSlot
              ? "Todos os Slots"
              : `Slot Ativo: ${activeSlot.clubName}`}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenNewListing}
          className="osm-pill-amber inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-display text-xs font-extrabold tracking-wider uppercase transition"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Listar Jogador</span>
        </button>
      </section>

      {/* 4 KPI Cards */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div data-testid="kpi-transfer-slots" className="osm-card p-4">
          <span className="flex items-center gap-1.5 font-display text-xs font-bold tracking-wider text-[#F5B82E] uppercase">
            <Tag className="h-3.5 w-3.5" />
            Slots de Venda
          </span>
          <p className="mt-1 font-display text-3xl font-extrabold text-white font-mono-tabular">
            <span
              className={
                analytics.isOverLimit ? "text-[#FFB020]" : "text-[#4CC827]"
              }
            >
              {analytics.listedCount}
            </span>
            <span className="text-lg font-bold text-sky-200/60">
              /{analytics.maxSlots}
            </span>
          </p>
          {/* Visual 4-slot occupancy bars */}
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {[1, 2, 3, 4].map((idx) => (
              <div key={idx} className="osm-progress-track h-2">
                {idx <= analytics.listedCount && (
                  <div
                    className={`h-full w-full ${
                      analytics.isOverLimit
                        ? "osm-progress-bar-amber"
                        : "osm-progress-bar-green"
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] text-sky-200/75">
            {analytics.availableSlots > 0
              ? `${analytics.availableSlots} ${analytics.availableSlots === 1 ? "vaga livre" : "vagas livres"}`
              : analytics.isOverLimit
                ? "Acima de 4 (override)"
                : "Lista cheia"}
          </p>
        </div>

        <div data-testid="kpi-total-profit" className="osm-card p-4">
          <span className="flex items-center gap-1.5 font-display text-xs font-bold tracking-wider text-[#F5B82E] uppercase">
            <Coins className="h-3.5 w-3.5 text-[#4CC827]" />
            Lucro Acumulado
          </span>
          <p
            className={`mt-1 font-display text-3xl font-extrabold font-mono-tabular ${
              analytics.totalProfit >= 0 ? "text-[#4CC827]" : "text-rose-400"
            }`}
          >
            {analytics.totalProfit >= 0 ? "+" : ""}
            {analytics.totalProfit.toFixed(1)}M€
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-sky-200/75">
            Média {analytics.avgProfitPerSale >= 0 ? "+" : ""}
            {analytics.avgProfitPerSale.toFixed(1)}M€ /venda
          </p>
        </div>

        <div data-testid="kpi-avg-roi" className="osm-card p-4">
          <span className="flex items-center gap-1.5 font-display text-xs font-bold tracking-wider text-[#F5B82E] uppercase">
            <TrendingUp className="h-3.5 w-3.5 text-[#38C4FF]" />
            ROI Médio
          </span>
          <p className="mt-1 font-display text-3xl font-extrabold text-[#38C4FF] font-mono-tabular">
            {analytics.avgRoi.toFixed(1)}%
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-sky-200/75">
            Em lista: {analytics.totalInvestedInListed.toFixed(1)}M€
          </p>
        </div>

        <div data-testid="kpi-sold-count" className="osm-card p-4">
          <span className="flex items-center gap-1.5 font-display text-xs font-bold tracking-wider text-[#F5B82E] uppercase">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#4CC827]" />
            Vendas Concluídas
          </span>
          <p className="mt-1 font-display text-3xl font-extrabold text-white font-mono-tabular">
            {analytics.soldCount}
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-sky-200/75">
            {analytics.stuckCount > 0
              ? `${analytics.stuckCount} há +24h na lista`
              : "Sem jogadores empancados"}
          </p>
        </div>
      </section>

      {/* Active Listings Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="osm-card-gold-title text-lg">
            Em Venda Agora ({listedTrades.length})
          </h3>
          {analytics.expectedListedProfit > 0 && (
            <span className="font-mono-tabular text-xs font-bold text-[#4CC827]">
              Lucro potencial: +{analytics.expectedListedProfit.toFixed(1)}M€
            </span>
          )}
        </div>

        {loading ? (
          <div className="osm-card h-32 animate-pulse" />
        ) : listedTrades.length === 0 ? (
          <div className="osm-card px-6 py-10 text-center">
            <p className="font-display text-base font-bold text-white uppercase">
              Nenhum jogador em lista neste momento
            </p>
            <p className="mt-1 text-xs text-sky-200/75">
              Usa a Calculadora para encontrar o Sweet Spot e clicar em{" "}
              <strong className="text-[#F5B82E]">Listar nos 4 Slots</strong>.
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
                  className={`osm-card relative flex flex-col justify-between p-4 transition ${
                    isStuck ? "ring-1 ring-[#FFB020]/70" : ""
                  }`}
                >
                  {isStuck && (
                    <span
                      className="osm-badge-alert-danger animate-pulse"
                      title="Mais de 24h na lista"
                    />
                  )}

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="osm-pill-cyan rounded px-2 py-0.5 font-display text-xs font-extrabold uppercase">
                          {trade.position}
                        </span>
                        <span className="font-display text-sm font-extrabold text-white font-mono-tabular">
                          {trade.overall} OVR
                        </span>
                        <span className="font-mono-tabular text-[11px] text-sky-200/75">
                          {trade.age} anos
                        </span>
                        {trade.slot && showAllSlots && (
                          <span className="osm-card-inset rounded px-1.5 py-0.5 font-mono-tabular text-[10px] text-sky-200">
                            S{trade.slot.slotNumber}
                          </span>
                        )}
                      </div>

                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono-tabular text-[11px] font-bold ${
                          isStuck
                            ? "osm-pill-amber"
                            : "osm-card-inset text-sky-200"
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

                    <h4 className="mt-2.5 truncate font-display text-xl font-extrabold tracking-wide text-white uppercase">
                      {trade.playerName}
                    </h4>

                    <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                      <div className="osm-card-inset rounded-xl p-2">
                        <span className="block text-[10px] text-sky-200/70">
                          Compra
                        </span>
                        <span className="font-display text-base font-extrabold text-white font-mono-tabular">
                          {trade.buyPrice.toFixed(1)}M€
                        </span>
                      </div>
                      <div className="osm-card-inset rounded-xl p-2">
                        <span className="block text-[10px] text-sky-200/70">
                          Listado
                        </span>
                        <span className="font-display text-base font-extrabold text-[#F5B82E] font-mono-tabular">
                          {trade.listPrice.toFixed(1)}M€
                        </span>
                      </div>
                      <div className="osm-card-inset rounded-xl p-2">
                        <span className="block text-[10px] text-sky-200/70">
                          Lucro Prev.
                        </span>
                        <span className="font-display text-base font-extrabold text-[#4CC827] font-mono-tabular">
                          +{profit.toFixed(1)}M€ ({roi.toFixed(0)}%)
                        </span>
                      </div>
                    </div>

                    {trade.notes && (
                      <p className="mt-2 text-[11px] text-sky-100/80">
                        {trade.notes}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#3589B8]/30 pt-3">
                    <button
                      type="button"
                      data-testid="mark-sold-button"
                      onClick={() => {
                        setActionMode("sell");
                        setSelectedTrade(trade);
                      }}
                      className="osm-pill-green inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 font-display text-xs font-extrabold tracking-wider uppercase"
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
                      className="osm-pill-amber inline-flex items-center gap-1 rounded-lg px-2.5 py-2 font-display text-xs font-extrabold tracking-wider uppercase"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      <span>Baixar Preço</span>
                    </button>

                    <button
                      type="button"
                      disabled={deletingId === trade.id}
                      onClick={() => void handleDelete(trade.id)}
                      aria-label={`Remover ${trade.playerName}`}
                      className="rounded-lg border border-[#3589B8]/40 bg-[#051B2D]/85 p-2 text-sky-200 transition hover:border-rose-400/70 hover:text-rose-200 disabled:opacity-40"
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
        <h3 className="osm-card-gold-title text-lg">
          Histórico de Vendas ({soldTrades.length})
        </h3>

        {soldTrades.length === 0 ? (
          <div className="osm-card px-5 py-6 text-center text-xs text-sky-200/75">
            Ainda sem vendas concluídas neste filtro.
          </div>
        ) : (
          <div className="space-y-2">
            {soldTrades.map((trade, idx) => {
              const { profit, roi, effectiveExitPrice } =
                getTradeProfitAndRoi(trade);
              return (
                <article
                  key={trade.id}
                  data-testid="sold-trade-card"
                  className={`osm-card flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${
                    idx % 2 === 0 ? "bg-[#0B3552]/80" : "bg-[#062236]/85"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="osm-pill-cyan rounded px-1.5 py-0.5 font-display text-[11px] font-extrabold uppercase">
                        {trade.position}
                      </span>
                      <span className="truncate font-display text-lg font-extrabold text-white uppercase">
                        {trade.playerName}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-sky-200/75">
                        {trade.overall} OVR · {trade.age}a
                      </span>
                      <span className="font-mono-tabular text-[11px] text-sky-200/65">
                        {formatDateShort(trade.soldAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono-tabular text-xs text-sky-200/80">
                      Compra {trade.buyPrice.toFixed(1)}M€ → Vendido{" "}
                      <strong className="text-white">
                        {effectiveExitPrice.toFixed(1)}M€
                      </strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p
                        className={`font-display text-lg font-extrabold font-mono-tabular ${
                          profit >= 0 ? "text-[#4CC827]" : "text-rose-400"
                        }`}
                      >
                        {profit >= 0 ? "+" : ""}
                        {profit.toFixed(2)}M€
                      </p>
                      <p className="font-mono-tabular text-[11px] font-bold text-[#38C4FF]">
                        {roi.toFixed(1)}% ROI
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={deletingId === trade.id}
                      onClick={() => void handleDelete(trade.id)}
                      aria-label={`Remover venda de ${trade.playerName}`}
                      className="rounded-lg border border-[#3589B8]/40 bg-[#051B2D]/85 p-2 text-sky-200 hover:border-rose-400/70 hover:text-rose-200"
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
