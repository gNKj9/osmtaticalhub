"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Coins,
  Flame,
  Gauge,
  Tag,
  TrendingUp,
} from "lucide-react";
import {
  calculateFlipSweetSpot,
  DEFAULT_MARKET_RULES,
  type LiquiditySpeed,
} from "@/lib/market-engine";
import type { TransferDraft } from "@/components/market/list-transfer-modal";
import { TransferArrowBadge } from "@/components/ui/osm-icons";

interface FlipCalculatorViewProps {
  onListPlayer: (draft: TransferDraft) => void;
}

function getLiquidityBadge(speed: LiquiditySpeed): string {
  switch (speed) {
    case "Rápida":
      return "osm-pill-green";
    case "Moderada":
      return "osm-pill-amber";
    case "Lenta":
      return "border border-rose-400/60 bg-rose-600/80 text-white";
  }
}

export function FlipCalculatorView({ onListPlayer }: FlipCalculatorViewProps) {
  const [baseValueStr, setBaseValueStr] = useState("8.0");
  const [buyPriceStr, setBuyPriceStr] = useState("8.8");
  const [ageStr, setAgeStr] = useState("22");
  const [isTransferMadness, setIsTransferMadness] = useState(false);

  const parsedBase = Math.max(
    0.1,
    Number(baseValueStr.replace(",", ".")) || 0.1
  );
  const parsedBuy = Math.max(0.1, Number(buyPriceStr.replace(",", ".")) || 0.1);
  const parsedAge = Math.max(15, Math.min(45, Number(ageStr) || 24));

  const result = useMemo(
    () =>
      calculateFlipSweetSpot({
        baseValue: parsedBase,
        buyPrice: parsedBuy,
        age: parsedAge,
        isTransferMadness,
      }),
    [parsedBase, parsedBuy, parsedAge, isTransferMadness]
  );

  return (
    <div
      className="grid grid-cols-1 gap-6 xl:grid-cols-[400px_1fr]"
      data-testid="market-calculator-view"
    >
      {/* Input Form */}
      <section className="osm-card h-fit space-y-5 p-4 sm:p-5">
        <div className="flex items-center gap-2.5 border-b border-[#3589B8]/30 pb-3">
          <TransferArrowBadge className="h-7 w-7" />
          <div>
            <span className="osm-card-gold-title block text-xs">
              Parâmetros da Operação
            </span>
            <h3 className="font-display text-lg font-extrabold tracking-wide text-white uppercase">
              Sweet Spot de Revenda
            </h3>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label
              htmlFor="calc-baseValue"
              className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase"
            >
              Valor Base do Jogador (M€)
            </label>
            <input
              id="calc-baseValue"
              name="baseValue"
              type="number"
              step="0.1"
              min="0.1"
              value={baseValueStr}
              onChange={(e) => setBaseValueStr(e.target.value)}
              className="osm-input mt-1.5 w-full rounded-xl px-3.5 py-2.5 font-display text-xl font-extrabold font-mono-tabular"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[4.5, 8.0, 14.0, 24.0].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => {
                    setBaseValueStr(String(v));
                    setBuyPriceStr(String(Math.round(v * 1.1 * 10) / 10));
                  }}
                  className="osm-card-inset rounded-lg px-2.5 py-1 font-mono-tabular text-xs font-bold text-sky-200 hover:border-[#20B0FA] hover:text-white"
                >
                  {v.toFixed(1)}M€
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="calc-buyPrice"
                className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase"
              >
                Preço de Compra (M€)
              </label>
              <input
                id="calc-buyPrice"
                name="buyPrice"
                type="number"
                step="0.1"
                min="0.1"
                value={buyPriceStr}
                onChange={(e) => setBuyPriceStr(e.target.value)}
                className="osm-input mt-1.5 w-full rounded-xl px-3.5 py-2.5 font-display text-xl font-extrabold font-mono-tabular"
              />
            </div>

            <div>
              <label
                htmlFor="calc-age"
                className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase"
              >
                Idade
              </label>
              <input
                id="calc-age"
                name="age"
                type="number"
                min="15"
                max="45"
                value={ageStr}
                onChange={(e) => setAgeStr(e.target.value)}
                className="osm-input mt-1.5 w-full rounded-xl px-3.5 py-2.5 font-display text-xl font-extrabold font-mono-tabular"
              />
            </div>
          </div>

          {/* Transfer Madness Event Toggle */}
          <div className="osm-card-inset flex items-center justify-between gap-3 rounded-xl px-3.5 py-3">
            <div className="flex items-center gap-2.5">
              <Flame
                className={`h-4 w-4 ${
                  isTransferMadness ? "text-[#FFB020]" : "text-sky-300/60"
                }`}
              />
              <div>
                <p className="text-xs font-bold text-white">
                  Evento Transfer Madness
                </p>
                <p className="text-[11px] text-sky-200/70">
                  Sobe multiplicadores mantendo teto 2.5×
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isTransferMadness}
              aria-label="Evento Transfer Madness"
              data-testid="transfer-madness-toggle"
              onClick={() => setIsTransferMadness((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition ${
                isTransferMadness
                  ? "border-amber-300 bg-[#FFB020]"
                  : "border-[#3589B8]/50 bg-[#051828]"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                  isTransferMadness ? "translate-x-5" : "translate-x-1"
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      {/* Output Result Card with Golden Rim */}
      <div className="space-y-4">
        <section
          data-testid="flip-result-card"
          className="osm-card p-4 ring-2 ring-[#F5B82E]/70 shadow-[0_0_28px_rgba(245,184,46,0.18)] sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#3589B8]/35 pb-4">
            <div className="flex items-center gap-2.5">
              <TransferArrowBadge className="h-8 w-8" />
              <div>
                <h3 className="osm-card-gold-title text-lg">
                  Sweet Spot Calculado
                </h3>
                <span className="font-mono-tabular text-[11px] text-sky-200/80">
                  Faixa de liquidez {result.tierLabel}
                </span>
              </div>
            </div>

            <span
              data-testid="liquidity-badge"
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-display text-xs font-extrabold tracking-wider uppercase ${getLiquidityBadge(
                result.liquidity
              )}`}
            >
              <Gauge className="h-3.5 w-3.5" />
              Liquidez: {result.liquidity}
            </span>
          </div>

          {/* Primary Metrics Grid */}
          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="osm-card-inset rounded-xl border-[#F5B82E]/50 p-3.5">
              <span className="font-display text-[11px] font-bold tracking-wider text-[#F5B82E] uppercase">
                Preço Ótimo
              </span>
              <p
                data-testid="optimal-price-value"
                className="mt-1 font-display text-3xl font-extrabold text-[#F5B82E] font-mono-tabular"
              >
                {result.optimalPrice.toFixed(2)}M€
              </p>
              <span className="font-mono-tabular text-[11px] text-sky-200/75">
                {result.effectiveMultiplier.toFixed(2)}× valor base
              </span>
            </div>

            <div className="osm-card-inset rounded-xl p-3.5">
              <span className="font-display text-[11px] font-bold tracking-wider text-sky-200/80 uppercase">
                Teto OSM (2.5×)
              </span>
              <p
                data-testid="max-price-value"
                className="mt-1 font-display text-3xl font-extrabold text-white font-mono-tabular"
              >
                {result.maxPrice.toFixed(2)}M€
              </p>
              <span className="font-mono-tabular text-[11px] text-sky-200/75">
                Lucro máx. {result.maxProfit >= 0 ? "+" : ""}
                {result.maxProfit.toFixed(1)}M€
              </span>
            </div>

            <div className="osm-card-inset rounded-xl p-3.5">
              <span className="flex items-center gap-1 font-display text-[11px] font-bold tracking-wider text-sky-200/80 uppercase">
                <Coins className="h-3 w-3 text-[#4CC827]" />
                Lucro Estimado
              </span>
              <p
                data-testid="estimated-profit-value"
                className={`mt-1 font-display text-3xl font-extrabold font-mono-tabular ${
                  result.estimatedProfit >= 0
                    ? "text-[#4CC827]"
                    : "text-rose-400"
                }`}
              >
                {result.estimatedProfit >= 0 ? "+" : ""}
                {result.estimatedProfit.toFixed(2)}M€
              </p>
              <span className="font-mono-tabular text-[11px] text-sky-200/75">
                Compra {result.buyToBaseRatio.toFixed(2)}× base
              </span>
            </div>

            <div className="osm-card-inset rounded-xl p-3.5">
              <span className="flex items-center gap-1 font-display text-[11px] font-bold tracking-wider text-sky-200/80 uppercase">
                <TrendingUp className="h-3 w-3 text-[#38C4FF]" />
                ROI Estimado
              </span>
              <p
                data-testid="estimated-roi-value"
                className={`mt-1 font-display text-3xl font-extrabold font-mono-tabular ${
                  result.estimatedRoi >= 0 ? "text-[#38C4FF]" : "text-rose-400"
                }`}
              >
                {result.estimatedRoi.toFixed(1)}%
              </p>
              <span className="font-mono-tabular text-[11px] text-sky-200/75">
                Retorno s/ capital
              </span>
            </div>
          </div>

          {/* Alerts */}
          {result.alerts.length > 0 && (
            <div className="mt-4 space-y-2">
              {result.alerts.map((alert) => (
                <div
                  key={alert}
                  className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${
                    result.isExpensiveBuy && alert.includes("Compra")
                      ? "border-rose-400/50 bg-rose-950/55 text-rose-100"
                      : "border-[#FFB020]/50 bg-[#FFB020]/15 text-amber-100"
                  }`}
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{alert}</span>
                </div>
              ))}
            </div>
          )}

          {/* 1-Click Action */}
          <div className="mt-5">
            <button
              type="button"
              data-testid="list-in-slots-button"
              onClick={() =>
                onListPlayer({
                  baseValue: parsedBase,
                  buyPrice: parsedBuy,
                  age: parsedAge,
                  listPrice: result.optimalPrice,
                })
              }
              className="osm-pill-amber flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 font-display text-base font-extrabold tracking-wider uppercase transition"
            >
              <Tag className="h-4 w-4" />
              <span>
                Listar nos 4 Slots ({result.optimalPrice.toFixed(2)}M€)
              </span>
            </button>
          </div>
        </section>

        {/* Liquidity Tiers Reference */}
        <section className="osm-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="osm-card-gold-title text-sm">
              Tabela de Liquidez Calibrável
            </h4>
            <code className="osm-card-inset rounded px-2 py-0.5 font-mono-tabular text-[10px] text-sky-200">
              src/data/market-rules.json
            </code>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {DEFAULT_MARKET_RULES.tiers.map((tier) => (
              <div
                key={tier.id}
                className={`rounded-xl border p-2.5 text-xs ${
                  result.tierLabel === tier.label
                    ? "border-[#F5B82E] bg-[#F5B82E]/15"
                    : "osm-card-inset"
                }`}
              >
                <span className="font-display text-sm font-extrabold text-white font-mono-tabular">
                  {tier.label}
                </span>
                <p className="mt-1 font-mono-tabular text-xs font-bold text-[#38C4FF]">
                  Normal: {tier.normalMultiplier.toFixed(2)}×
                </p>
                <p className="font-mono-tabular text-[11px] font-bold text-[#FFB020]">
                  Madness: {tier.madnessMultiplier.toFixed(2)}×
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
