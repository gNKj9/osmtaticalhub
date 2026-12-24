"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Coins,
  Compass,
  Flame,
  Plus,
  SlidersHorizontal,
  Tag,
  Trash2,
  TrendingUp,
} from "lucide-react";
import type { SlotDTO } from "@/lib/slot-validation";
import type { TransferTradeDTO } from "@/lib/transfer-validation";
import type { ScoutCriteria } from "@/lib/scout-helper";
import {
  computeFlippingAnalytics,
  computeReinvestmentPlan,
  DEFAULT_MARKET_RULES,
  evaluateListingPricing,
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
  onOpenScoutWithCriteria?: (criteria: ScoutCriteria, tip: string) => void;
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
  onOpenScoutWithCriteria,
}: TransferListViewProps) {
  const [showAllSlots, setShowAllSlots] = useState(false);
  const [isTransferMadness, setIsTransferMadness] = useState(false);
  const [selectedTrade, setSelectedTrade] = useState<TransferTradeDTO | null>(
    null
  );
  const [suggestedReprice, setSuggestedReprice] = useState<number | null>(null);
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

  const reinvestmentPlan = useMemo(
    () =>
      computeReinvestmentPlan(
        showAllSlots ? null : activeSlot,
        listedTrades,
        { isTransferMadness }
      ),
    [showAllSlots, activeSlot, listedTrades, isTransferMadness]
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
      {/* Scope, Transfer Madness Toggle & Quick Add Bar */}
      <section className="osm-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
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
            role="switch"
            aria-checked={isTransferMadness}
            data-testid="market-list-madness-toggle"
            onClick={() => setIsTransferMadness((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase transition ${
              isTransferMadness
                ? "osm-pill-amber"
                : "osm-card-inset text-sky-200/80 hover:border-[#FFB020]/60"
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            <span>Transfer Madness</span>
          </button>
        </div>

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

      {/* Reinvestment & Sector Deficit Planner */}
      {!showAllSlots && activeSlot && (
        <section
          data-testid="reinvestment-planner-card"
          className="osm-card space-y-3.5 p-4 sm:p-5"
        >
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <span className="osm-card-gold-title flex items-center gap-1.5 text-sm">
                <Compass className="h-4 w-4 text-[#F5B82E]" />
                Planeador de Reinvestimento & Déficit de Setor
              </span>
              <p className="mt-1 text-xs text-sky-100/80">
                {reinvestmentPlan.summaryText}
              </p>
            </div>

            {reinvestmentPlan.recommendedScoutCriteria &&
              onOpenScoutWithCriteria && (
                <button
                  type="button"
                  data-testid="open-reinvestment-scout-button"
                  onClick={() =>
                    onOpenScoutWithCriteria(
                      reinvestmentPlan.recommendedScoutCriteria!,
                      reinvestmentPlan.summaryText
                    )
                  }
                  className="osm-pill-cyan inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2 font-display text-xs font-extrabold tracking-wider uppercase"
                >
                  <Compass className="h-3.5 w-3.5" />
                  <span>
                    Olheiro ({reinvestmentPlan.recommendedScoutCriteria.position}{" "}
                    · {reinvestmentPlan.recommendedScoutCriteria.quality})
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_1.1fr]">
            {/* Budget Projection */}
            <div className="grid grid-cols-3 gap-2">
              <div className="osm-card-inset rounded-xl p-2.5">
                <span className="block text-[10px] font-bold tracking-wider text-sky-200/75 uppercase">
                  Fundos Atuais
                </span>
                <p className="mt-0.5 font-display text-xl font-extrabold text-[#4CC827] font-mono-tabular">
                  {reinvestmentPlan.currentFunds.toFixed(1)}M€
                </p>
              </div>
              <div className="osm-card-inset rounded-xl p-2.5">
                <span className="block text-[10px] font-bold tracking-wider text-sky-200/75 uppercase">
                  Vendas Ativas
                </span>
                <p className="mt-0.5 font-display text-xl font-extrabold text-[#F5B82E] font-mono-tabular">
                  +{reinvestmentPlan.listedGrossProceeds.toFixed(1)}M€
                </p>
              </div>
              <div className="osm-card-inset rounded-xl border-[#38C4FF]/45 p-2.5">
                <span className="block text-[10px] font-bold tracking-wider text-[#38C4FF] uppercase">
                  Orçamento Proj.
                </span>
                <p
                  data-testid="projected-budget-value"
                  className="mt-0.5 font-display text-xl font-extrabold text-white font-mono-tabular"
                >
                  {reinvestmentPlan.projectedBudget.toFixed(1)}M€
                </p>
                {reinvestmentPlan.fastProjectedBudget <
                  reinvestmentPlan.projectedBudget && (
                  <span className="block font-mono-tabular text-[10px] text-sky-200/70">
                    Rápido: {reinvestmentPlan.fastProjectedBudget.toFixed(1)}M€
                  </span>
                )}
              </div>
            </div>

            {/* Sector Ratings Deficit Bars */}
            {reinvestmentPlan.sectorRatings.length > 0 ? (
              <div className="grid grid-cols-4 gap-2">
                {reinvestmentPlan.sectorRatings.map((sec) => {
                  const isWeakest =
                    reinvestmentPlan.weakestSector?.sector === sec.sector &&
                    sec.deficitVsBest < 0;
                  return (
                    <div
                      key={sec.sector}
                      data-testid={`reinvest-sector-${sec.sector}`}
                      className={`rounded-xl border p-2.5 ${
                        isWeakest
                          ? "border-[#FFB020]/70 bg-[#FFB020]/15"
                          : "osm-card-inset"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display text-xs font-extrabold tracking-wider text-white uppercase">
                          {sec.label}
                        </span>
                        {isWeakest && (
                          <span className="rounded bg-[#FFB020] px-1 py-0.5 font-display text-[9px] font-extrabold text-[#051828] uppercase">
                            Foco
                          </span>
                        )}
                      </div>
                      <p
                        className={`mt-0.5 font-display text-xl font-extrabold font-mono-tabular ${
                          isWeakest ? "text-[#F5B82E]" : "text-white"
                        }`}
                      >
                        {sec.rating}
                      </p>
                      <span className="font-mono-tabular text-[10px] text-sky-200/75">
                        {sec.deficitVsBest < 0
                          ? `${sec.deficitVsBest} vs topo`
                          : "Topo"}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="osm-card-inset flex items-center justify-center rounded-xl p-3 text-center text-xs text-sky-200/75">
                Preenche as notas GR / DEF / MÉD / ATA do clube em /slots para
                destacar o setor prioritário a reforçar.
              </div>
            )}
          </div>
        </section>
      )}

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
              const pricing = evaluateListingPricing(trade, {
                isTransferMadness,
              });

              return (
                <article
                  key={trade.id}
                  data-testid="listed-trade-card"
                  className={`osm-card relative flex flex-col justify-between p-4 transition ${
                    isStuck || pricing.isSlowPrice
                      ? "ring-1 ring-[#FFB020]/70"
                      : ""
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

                    {pricing.isSlowPrice && (
                      <div
                        data-testid="slow-price-alert"
                        className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FFB020]/55 bg-[#FFB020]/12 px-3 py-2 text-[11px] text-amber-100"
                      >
                        <span className="flex items-center gap-1.5 font-semibold">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#FFB020]" />
                          <span>
                            Preço Lento ({pricing.currentMultiplier.toFixed(2)}×)
                            · Sweet Spot:{" "}
                            <strong className="font-mono-tabular text-[#F5B82E]">
                              {pricing.suggestedPrice.toFixed(1)}M€
                            </strong>
                          </span>
                        </span>
                        <button
                          type="button"
                          data-testid="quick-sweetspot-reprice"
                          onClick={() => {
                            setActionMode("reprice");
                            setSuggestedReprice(pricing.suggestedPrice);
                            setSelectedTrade(trade);
                          }}
                          className="rounded-lg border border-[#FFB020]/70 bg-[#FFB020]/25 px-2 py-0.5 font-display text-[10px] font-extrabold tracking-wider text-[#FFE17D] uppercase hover:bg-[#FFB020]/40"
                        >
                          Ajustar p/ {pricing.suggestedPrice.toFixed(1)}M€
                        </button>
                      </div>
                    )}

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
                        setSuggestedReprice(null);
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
                        setSuggestedReprice(
                          pricing.isSlowPrice ? pricing.suggestedPrice : null
                        );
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
        suggestedPrice={suggestedReprice}
        onClose={() => {
          setSelectedTrade(null);
          setSuggestedReprice(null);
        }}
        onSaved={() => {
          void onRefresh();
        }}
      />
    </div>
  );
}
