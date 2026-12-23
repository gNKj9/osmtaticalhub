"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Coins,
  Flame,
  Gauge,
  Tag,
  TrendingUp,
  Zap,
} from "lucide-react";
import {
  calculateFlipSweetSpot,
  DEFAULT_MARKET_RULES,
  type LiquiditySpeed,
} from "@/lib/market-engine";
import type { TransferDraft } from "@/components/market/list-transfer-modal";

interface FlipCalculatorViewProps {
  onListPlayer: (draft: TransferDraft) => void;
}

function getLiquidityBadge(speed: LiquiditySpeed): string {
  switch (speed) {
    case "Rápida":
      return "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
    case "Moderada":
      return "border-amber-500/40 bg-amber-500/15 text-amber-300";
    case "Lenta":
      return "border-rose-500/40 bg-rose-500/15 text-rose-300";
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
      <section className="h-fit space-y-5 rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4 sm:p-5">
        <div>
          <span className="font-mono-tabular text-[11px] font-semibold tracking-wider text-emerald-400 uppercase">
            Parâmetros da Operação
          </span>
          <h3 className="mt-0.5 text-base font-bold text-slate-100">
            Sweet Spot de Revenda
          </h3>
        </div>

        <div className="space-y-4">
          <div>
            <label
              htmlFor="calc-baseValue"
              className="block text-xs font-semibold tracking-wide text-slate-300 uppercase"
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
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090F17] px-3.5 py-2.5 font-mono-tabular text-base font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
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
                  className="rounded-lg border border-slate-800 bg-[#090F17] px-2.5 py-1 font-mono-tabular text-[11px] text-slate-400 hover:border-emerald-500/40 hover:text-emerald-300"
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
                className="block text-xs font-semibold tracking-wide text-slate-300 uppercase"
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
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090F17] px-3.5 py-2.5 font-mono-tabular text-base font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="calc-age"
                className="block text-xs font-semibold tracking-wide text-slate-300 uppercase"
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
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090F17] px-3.5 py-2.5 font-mono-tabular text-base font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Transfer Madness Event Toggle */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#090F17] px-3.5 py-3">
            <div className="flex items-center gap-2.5">
              <Flame
                className={`h-4 w-4 ${
                  isTransferMadness ? "text-amber-400" : "text-slate-500"
                }`}
              />
              <div>
                <p className="text-xs font-semibold text-slate-200">
                  Evento Transfer Madness
                </p>
                <p className="text-[11px] text-slate-500">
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
                  ? "border-amber-400 bg-amber-500"
                  : "border-slate-700 bg-slate-800"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-slate-950 transition-transform ${
                  isTransferMadness ? "translate-x-5" : "translate-x-1"
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      {/* Output Result Card */}
      <div className="space-y-4">
        <section
          data-testid="flip-result-card"
          className="rounded-2xl border border-emerald-500/40 bg-[#0E1722] p-4 shadow-[0_0_28px_rgba(16,185,129,0.08)] sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-4">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-2.5 py-0.5 text-[11px] font-bold text-slate-950">
                <Zap className="h-3 w-3" />
                Sweet Spot Calculado
              </span>
              <span className="rounded-md border border-slate-700 bg-slate-900/90 px-2 py-0.5 font-mono-tabular text-[11px] text-slate-400">
                Faixa {result.tierLabel}
              </span>
            </div>

            <span
              data-testid="liquidity-badge"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold ${getLiquidityBadge(
                result.liquidity
              )}`}
            >
              <Gauge className="h-3.5 w-3.5" />
              Liquidez: {result.liquidity}
            </span>
          </div>

          {/* Primary Metrics Grid */}
          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-emerald-500/35 bg-[#090F17] p-3.5">
              <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Preço Ótimo
              </span>
              <p
                data-testid="optimal-price-value"
                className="mt-1 font-mono-tabular text-2xl font-extrabold text-emerald-400"
              >
                {result.optimalPrice.toFixed(2)}M€
              </p>
              <span className="font-mono-tabular text-[11px] text-slate-500">
                {result.effectiveMultiplier.toFixed(2)}× valor base
              </span>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#090F17] p-3.5">
              <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Teto OSM (2.5×)
              </span>
              <p
                data-testid="max-price-value"
                className="mt-1 font-mono-tabular text-2xl font-extrabold text-slate-100"
              >
                {result.maxPrice.toFixed(2)}M€
              </p>
              <span className="font-mono-tabular text-[11px] text-slate-500">
                Lucro máx. {result.maxProfit >= 0 ? "+" : ""}
                {result.maxProfit.toFixed(1)}M€
              </span>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#090F17] p-3.5">
              <span className="flex items-center gap-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                <Coins className="h-3 w-3 text-emerald-400" />
                Lucro Estimado
              </span>
              <p
                data-testid="estimated-profit-value"
                className={`mt-1 font-mono-tabular text-2xl font-extrabold ${
                  result.estimatedProfit >= 0
                    ? "text-emerald-300"
                    : "text-rose-400"
                }`}
              >
                {result.estimatedProfit >= 0 ? "+" : ""}
                {result.estimatedProfit.toFixed(2)}M€
              </p>
              <span className="font-mono-tabular text-[11px] text-slate-500">
                Compra {result.buyToBaseRatio.toFixed(2)}× base
              </span>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#090F17] p-3.5">
              <span className="flex items-center gap-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                <TrendingUp className="h-3 w-3 text-sky-400" />
                ROI Estimado
              </span>
              <p
                data-testid="estimated-roi-value"
                className={`mt-1 font-mono-tabular text-2xl font-extrabold ${
                  result.estimatedRoi >= 0 ? "text-sky-300" : "text-rose-400"
                }`}
              >
                {result.estimatedRoi.toFixed(1)}%
              </p>
              <span className="font-mono-tabular text-[11px] text-slate-500">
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
                      ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
                      : "border-amber-500/35 bg-amber-500/10 text-amber-200"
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
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/15 transition hover:bg-emerald-400"
            >
              <Tag className="h-4 w-4" />
              <span>
                Listar nos 4 Slots ({result.optimalPrice.toFixed(2)}M€)
              </span>
            </button>
          </div>
        </section>

        {/* Liquidity Tiers Quick Reference */}
        <section className="rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold tracking-wider text-slate-300 uppercase">
              Tabela de Liquidez Calibrável
            </h4>
            <code className="rounded border border-slate-800 bg-[#090F17] px-2 py-0.5 font-mono-tabular text-[10px] text-slate-400">
              src/data/market-rules.json
            </code>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {DEFAULT_MARKET_RULES.tiers.map((tier) => (
              <div
                key={tier.id}
                className={`rounded-xl border p-2.5 text-xs ${
                  result.tierLabel === tier.label
                    ? "border-emerald-500/45 bg-emerald-500/10"
                    : "border-slate-800 bg-[#090F17]"
                }`}
              >
                <span className="font-mono-tabular text-[11px] font-bold text-slate-200">
                  {tier.label}
                </span>
                <p className="mt-1 font-mono-tabular text-xs text-emerald-400">
                  Normal: {tier.normalMultiplier.toFixed(2)}×
                </p>
                <p className="font-mono-tabular text-[11px] text-amber-300">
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
