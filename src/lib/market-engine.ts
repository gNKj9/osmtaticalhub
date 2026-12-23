import defaultMarketRulesJson from "@/data/market-rules.json";

export type LiquiditySpeed = "Rápida" | "Moderada" | "Lenta";

export interface MarketTierRule {
  id: string;
  label: string;
  maxBaseValue: number | null;
  normalMultiplier: number;
  madnessMultiplier: number;
  normalLiquidity: LiquiditySpeed;
  madnessLiquidity: LiquiditySpeed;
}

export interface MarketRulesConfig {
  metaVersion: string;
  description: string;
  maxMultiplier: number;
  maxTransferSlots: number;
  stuckHoursThreshold: number;
  expensiveBuyThresholdRatio: number;
  ageAdjustments: {
    youngMaxAge: number;
    youngMultiplierDelta: number;
    veteranMinAge: number;
    veteranMultiplierDelta: number;
  };
  tiers: MarketTierRule[];
}

export const DEFAULT_MARKET_RULES =
  defaultMarketRulesJson as unknown as MarketRulesConfig;

export interface FlipCalculatorInput {
  baseValue: number;
  buyPrice: number;
  age: number;
  isTransferMadness: boolean;
}

export interface FlipSweetSpotResult {
  tierLabel: string;
  maxPrice: number;
  optimalPrice: number;
  effectiveMultiplier: number;
  estimatedProfit: number;
  maxProfit: number;
  estimatedRoi: number;
  liquidity: LiquiditySpeed;
  buyToBaseRatio: number;
  isExpensiveBuy: boolean;
  alerts: string[];
}

export interface TradeAnalyticsRecord {
  id: string;
  slotId: string;
  status: string;
  baseValue: number;
  buyPrice: number;
  listPrice: number;
  soldPrice: number | null;
  listedAt: string | Date;
  soldAt: string | Date | null;
}

export interface FlippingAnalytics {
  listedCount: number;
  maxSlots: number;
  availableSlots: number;
  isOverLimit: boolean;
  stuckCount: number;
  totalInvestedInListed: number;
  expectedListedProfit: number;
  soldCount: number;
  totalProfit: number;
  avgProfitPerSale: number;
  avgRoi: number;
  totalInvestedSold: number;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function degradeLiquidity(speed: LiquiditySpeed): LiquiditySpeed {
  if (speed === "Rápida") return "Moderada";
  return "Lenta";
}

function findTier(
  baseValue: number,
  tiers: readonly MarketTierRule[]
): MarketTierRule {
  for (const tier of tiers) {
    if (tier.maxBaseValue === null || baseValue < tier.maxBaseValue) {
      return tier;
    }
  }
  const fallback = tiers[tiers.length - 1];
  if (!fallback) {
    throw new Error("Configuração de mercado sem faixas de liquidez.");
  }
  return fallback;
}

export function calculateFlipSweetSpot(
  input: FlipCalculatorInput,
  rules: MarketRulesConfig = DEFAULT_MARKET_RULES
): FlipSweetSpotResult {
  const safeBase = Math.max(0.1, input.baseValue);
  const safeBuy = Math.max(0, input.buyPrice);
  const tier = findTier(safeBase, rules.tiers);

  const baseMultiplier = input.isTransferMadness
    ? tier.madnessMultiplier
    : tier.normalMultiplier;

  let ageDelta = 0;
  let liquidity: LiquiditySpeed = input.isTransferMadness
    ? tier.madnessLiquidity
    : tier.normalLiquidity;

  if (input.age <= rules.ageAdjustments.youngMaxAge) {
    ageDelta = rules.ageAdjustments.youngMultiplierDelta;
  } else if (input.age >= rules.ageAdjustments.veteranMinAge) {
    ageDelta = rules.ageAdjustments.veteranMultiplierDelta;
    if (!input.isTransferMadness && safeBase >= 12) {
      liquidity = degradeLiquidity(liquidity);
    }
  }

  const rawMultiplier = Math.max(
    1.1,
    Math.min(rules.maxMultiplier, baseMultiplier + ageDelta)
  );

  const maxPrice = round2(safeBase * rules.maxMultiplier);
  const optimalPrice = Math.min(maxPrice, round2(safeBase * rawMultiplier));
  const effectiveMultiplier = round2(optimalPrice / safeBase);

  const estimatedProfit = round2(optimalPrice - safeBuy);
  const maxProfit = round2(maxPrice - safeBuy);
  const estimatedRoi =
    safeBuy > 0 ? round1((estimatedProfit / safeBuy) * 100) : 0;
  const buyToBaseRatio = round2(safeBuy / safeBase);

  const alerts: string[] = [];
  let isExpensiveBuy = false;

  if (safeBuy >= optimalPrice) {
    isExpensiveBuy = true;
    alerts.push(
      `Compra desaconselhada para flipping: pagaste ${safeBuy.toFixed(1)}M€ quando o preço ótimo de saída é ${optimalPrice.toFixed(1)}M€.`
    );
  } else if (buyToBaseRatio > rules.expensiveBuyThresholdRatio) {
    isExpensiveBuy = true;
    alerts.push(
      `Preço de compra elevado (${buyToBaseRatio.toFixed(2)}× o valor base): margem comprimida e maior risco caso precises de baixar o preço na lista.`
    );
  }

  if (safeBase >= 20 && !input.isTransferMadness) {
    alerts.push(
      "Ativo acima de 20M€: fora de Transfer Madness a liquidez é mais lenta — evita listar perto do teto 2.5× para não bloquear um slot de venda."
    );
  }

  if (input.isTransferMadness) {
    alerts.push(
      "Modo Transfer Madness ativo: multiplicadores elevados para aproveitar a procura acelerada do evento (respeitando sempre o teto 2.5×)."
    );
  }

  return {
    tierLabel: tier.label,
    maxPrice,
    optimalPrice,
    effectiveMultiplier,
    estimatedProfit,
    maxProfit,
    estimatedRoi,
    liquidity,
    buyToBaseRatio,
    isExpensiveBuy,
    alerts,
  };
}

export function getHoursSinceListed(
  listedAt: string | Date,
  now: Date = new Date()
): number {
  const start = listedAt instanceof Date ? listedAt : new Date(listedAt);
  if (Number.isNaN(start.getTime())) return 0;
  const diffMs = Math.max(0, now.getTime() - start.getTime());
  return round1(diffMs / 3600000);
}

export function getTradeProfitAndRoi(trade: {
  buyPrice: number;
  listPrice: number;
  soldPrice: number | null;
  status: string;
}): { profit: number; roi: number; effectiveExitPrice: number } {
  const exitPrice =
    trade.status === "SOLD" && typeof trade.soldPrice === "number"
      ? trade.soldPrice
      : trade.listPrice;
  const profit = round2(exitPrice - trade.buyPrice);
  const roi =
    trade.buyPrice > 0 ? round1((profit / trade.buyPrice) * 100) : 0;
  return { profit, roi, effectiveExitPrice: exitPrice };
}

export function computeFlippingAnalytics(
  trades: readonly TradeAnalyticsRecord[],
  options: {
    slotId?: string | null;
    now?: Date;
    rules?: MarketRulesConfig;
  } = {}
): FlippingAnalytics {
  const rules = options.rules ?? DEFAULT_MARKET_RULES;
  const now = options.now ?? new Date();
  const scoped = options.slotId
    ? trades.filter((t) => t.slotId === options.slotId)
    : trades;

  const listed = scoped.filter((t) => t.status === "LISTED");
  const sold = scoped.filter((t) => t.status === "SOLD");

  let totalInvestedInListed = 0;
  let expectedListedProfit = 0;
  let stuckCount = 0;

  for (const t of listed) {
    totalInvestedInListed += t.buyPrice;
    expectedListedProfit += t.listPrice - t.buyPrice;
    if (getHoursSinceListed(t.listedAt, now) >= rules.stuckHoursThreshold) {
      stuckCount += 1;
    }
  }

  let totalProfit = 0;
  let totalInvestedSold = 0;
  let roiSum = 0;
  let roiCount = 0;

  for (const t of sold) {
    const exitPrice =
      typeof t.soldPrice === "number" ? t.soldPrice : t.listPrice;
    const profit = exitPrice - t.buyPrice;
    totalProfit += profit;
    totalInvestedSold += t.buyPrice;
    if (t.buyPrice > 0) {
      roiSum += (profit / t.buyPrice) * 100;
      roiCount += 1;
    }
  }

  const listedCount = listed.length;
  const soldCount = sold.length;

  return {
    listedCount,
    maxSlots: rules.maxTransferSlots,
    availableSlots: Math.max(0, rules.maxTransferSlots - listedCount),
    isOverLimit: listedCount > rules.maxTransferSlots,
    stuckCount,
    totalInvestedInListed: round2(totalInvestedInListed),
    expectedListedProfit: round2(expectedListedProfit),
    soldCount,
    totalProfit: round2(totalProfit),
    avgProfitPerSale: soldCount > 0 ? round2(totalProfit / soldCount) : 0,
    avgRoi: roiCount > 0 ? round1(roiSum / roiCount) : 0,
    totalInvestedSold: round2(totalInvestedSold),
  };
}
