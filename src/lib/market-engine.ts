import defaultMarketRulesJson from "@/data/market-rules.json";
import type { ScoutCriteria, ScoutPositionCode } from "@/lib/scout-helper";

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

export const OSM_BASE_VALUE_ROUNDING_MARGIN = 0.09;
export const OSM_MAX_PRICE_MIN_TOLERANCE = 0.25;

export function getMaxAllowedListPrice(
  baseValue: number,
  maxMultiplier = DEFAULT_MARKET_RULES.maxMultiplier
): number {
  const safeBase = Math.max(0.1, baseValue);
  const exactCap = safeBase * maxMultiplier;
  const fromRounding = (safeBase + OSM_BASE_VALUE_ROUNDING_MARGIN) * maxMultiplier;
  const fromMinTolerance = exactCap + OSM_MAX_PRICE_MIN_TOLERANCE;
  return round2(Math.max(fromRounding, fromMinTolerance));
}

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

export interface ListingPricingEvaluation {
  isSlowPrice: boolean;
  currentMultiplier: number;
  suggestedPrice: number;
  suggestedMultiplier: number;
  liquidity: LiquiditySpeed;
  savingsNote: string | null;
}

export function evaluateListingPricing(
  trade: {
    baseValue: number;
    buyPrice: number;
    listPrice: number;
    age: number;
  },
  options: {
    isTransferMadness?: boolean;
    rules?: MarketRulesConfig;
  } = {}
): ListingPricingEvaluation {
  const rules = options.rules ?? DEFAULT_MARKET_RULES;
  const isTransferMadness = Boolean(options.isTransferMadness);
  const safeBase = Math.max(0.1, trade.baseValue);

  const sweetSpot = calculateFlipSweetSpot(
    {
      baseValue: safeBase,
      buyPrice: trade.buyPrice,
      age: trade.age,
      isTransferMadness,
    },
    rules
  );

  const currentMultiplier = round2(trade.listPrice / safeBase);
  const suggestedPrice = round1(sweetSpot.optimalPrice);
  const suggestedMultiplier = round2(suggestedPrice / safeBase);

  // Flag overpriced slow listings on > 12M€ assets outside Transfer Madness
  const isSlowPrice =
    !isTransferMadness &&
    safeBase >= 12 &&
    trade.listPrice > sweetSpot.optimalPrice * 1.1;

  const savingsNote = isSlowPrice
    ? `Listado a ${currentMultiplier.toFixed(2)}× (acima de 12M€ fora de Transfer Madness). Baixar para ${suggestedPrice.toFixed(1)}M€ (${suggestedMultiplier.toFixed(2)}×) acelera a rotação do slot.`
    : null;

  return {
    isSlowPrice,
    currentMultiplier,
    suggestedPrice,
    suggestedMultiplier,
    liquidity: sweetSpot.liquidity,
    savingsNote,
  };
}

export interface SectorDeficitEntry {
  sector: ScoutPositionCode;
  label: string;
  rating: number;
  deficitVsBest: number;
}

export interface ReinvestmentPlan {
  currentFunds: number;
  listedGrossProceeds: number;
  fastSaleProceeds: number;
  projectedBudget: number;
  fastProjectedBudget: number;
  sectorRatings: SectorDeficitEntry[];
  weakestSector: SectorDeficitEntry | null;
  recommendedScoutCriteria: ScoutCriteria | null;
  summaryText: string;
}

function selectScoutQualityForBudget(budgetM: number): string {
  if (budgetM >= 22) return "85+";
  if (budgetM >= 12) return "80–84";
  if (budgetM >= 6) return "75–79";
  return "< 75";
}

function defaultScoutStyleForSector(sector: ScoutPositionCode): string {
  switch (sector) {
    case "MED":
      return "Médio Centro";
    case "DEF":
      return "Defesa Central";
    case "ATA":
      return "Ponta de Lança";
    case "GR":
      return "Guarda-Redes";
  }
}

export function computeReinvestmentPlan(
  slot: {
    clubFunds?: number | null;
    gkRating?: number | null;
    defRating?: number | null;
    midRating?: number | null;
    attRating?: number | null;
  } | null,
  listedTrades: readonly {
    baseValue: number;
    buyPrice: number;
    listPrice: number;
    age: number;
    status: string;
  }[],
  options: {
    isTransferMadness?: boolean;
    rules?: MarketRulesConfig;
  } = {}
): ReinvestmentPlan {
  const currentFunds =
    slot && typeof slot.clubFunds === "number" && Number.isFinite(slot.clubFunds)
      ? round1(Math.max(0, slot.clubFunds))
      : 0;

  const activeListed = listedTrades.filter((t) => t.status === "LISTED");

  let listedGrossProceeds = 0;
  let fastSaleProceeds = 0;

  for (const t of activeListed) {
    listedGrossProceeds += t.listPrice;
    const pricing = evaluateListingPricing(t, options);
    fastSaleProceeds += pricing.isSlowPrice
      ? pricing.suggestedPrice
      : t.listPrice;
  }

  listedGrossProceeds = round1(listedGrossProceeds);
  fastSaleProceeds = round1(fastSaleProceeds);

  const projectedBudget = round1(currentFunds + listedGrossProceeds);
  const fastProjectedBudget = round1(currentFunds + fastSaleProceeds);

  const rawSectors: Array<{
    sector: ScoutPositionCode;
    label: string;
    rating: number | null | undefined;
  }> = [
    { sector: "GR", label: "GR", rating: slot?.gkRating },
    { sector: "DEF", label: "DEF", rating: slot?.defRating },
    { sector: "MED", label: "MÉD", rating: slot?.midRating },
    { sector: "ATA", label: "ATA", rating: slot?.attRating },
  ];

  const validSectors = rawSectors.filter(
    (s): s is { sector: ScoutPositionCode; label: string; rating: number } =>
      typeof s.rating === "number" && Number.isFinite(s.rating) && s.rating > 0
  );

  const bestRating =
    validSectors.length > 0
      ? Math.max(...validSectors.map((s) => s.rating))
      : 0;

  const sectorRatings: SectorDeficitEntry[] = validSectors.map((s) => ({
    sector: s.sector,
    label: s.label,
    rating: Math.round(s.rating),
    deficitVsBest: Math.round(s.rating - bestRating),
  }));

  const sortedByWeakest = [...sectorRatings].sort((a, b) => {
    if (a.rating !== b.rating) return a.rating - b.rating;
    // Prefer outfield reinforcements on exact tie (MED -> DEF -> ATA -> GR)
    const tieOrder: Record<ScoutPositionCode, number> = {
      MED: 0,
      DEF: 1,
      ATA: 2,
      GR: 3,
    };
    return tieOrder[a.sector] - tieOrder[b.sector];
  });

  const weakestSector = sortedByWeakest[0] ?? null;

  const budgetForTarget =
    fastProjectedBudget > 0 ? fastProjectedBudget : projectedBudget;
  const recommendedScoutCriteria: ScoutCriteria | null = weakestSector
    ? {
        position: weakestSector.sector,
        style: defaultScoutStyleForSector(weakestSector.sector),
        quality: selectScoutQualityForBudget(budgetForTarget),
        age: "< 25",
        league: "Qualquer",
        nationality: "Qualquer",
      }
    : null;

  const summaryText = weakestSector
    ? weakestSector.deficitVsBest < 0
      ? `Setor prioritário: ${weakestSector.label} (${weakestSector.rating}, déficit ${weakestSector.deficitVsBest} face ao topo ${bestRating}). Orçamento projetado até ${projectedBudget.toFixed(1)}M€.`
      : `Setores equilibrados (${weakestSector.rating}): sugerido reforçar ${weakestSector.label} com orçamento projetado de ${projectedBudget.toFixed(1)}M€.`
    : `Orçamento projetado de ${projectedBudget.toFixed(1)}M€. Preenche as notas por setor em /slots para detetar automaticamente o setor deficitário.`;

  return {
    currentFunds,
    listedGrossProceeds,
    fastSaleProceeds,
    projectedBudget,
    fastProjectedBudget,
    sectorRatings,
    weakestSector,
    recommendedScoutCriteria,
    summaryText,
  };
}

export type TargetValueGrade = "Pechincha" | "Justo" | "Caro";

export interface MarketTargetInput {
  id: string;
  name: string;
  sector: ScoutPositionCode;
  age: number;
  overall: number;
  baseValue: number;
  askPrice: number;
}

export interface TargetSlotContext {
  gkRating?: number | null;
  defRating?: number | null;
  midRating?: number | null;
  attRating?: number | null;
  prioritySector?: ScoutPositionCode | null;
  clubFunds?: number | null;
}

export interface MarketTargetEvaluation {
  id: string;
  name: string;
  sector: ScoutPositionCode;
  sectorLabel: string;
  age: number;
  overall: number;
  baseValue: number;
  askPrice: number;
  priceToBaseRatio: number;
  valueGrade: TargetValueGrade;
  sweetSpotPrice: number;
  maxCapPrice: number;
  sweetSpotProfit: number;
  maxCapProfit: number;
  sweetSpotRoi: number;
  liquidity: LiquiditySpeed;
  currentSectorRating: number | null;
  deltaVsSector: number | null;
  fillsPrioritySector: boolean;
  withinCurrentFunds: boolean | null;
  impactSummary: string;
  score: number;
}

export interface TargetComparisonSummary {
  evaluations: MarketTargetEvaluation[];
  bestTargetId: string | null;
}

const SECTOR_LABEL_MAP: Record<ScoutPositionCode, string> = {
  GR: "GR",
  DEF: "DEF",
  MED: "MÉD",
  ATA: "ATA",
};

function getSlotRatingForSector(
  slot: TargetSlotContext | null | undefined,
  sector: ScoutPositionCode
): number | null {
  if (!slot) return null;
  const raw =
    sector === "GR"
      ? slot.gkRating
      : sector === "DEF"
        ? slot.defRating
        : sector === "MED"
          ? slot.midRating
          : slot.attRating;
  return typeof raw === "number" && Number.isFinite(raw) && raw > 0
    ? Math.round(raw)
    : null;
}

export function classifyTargetValueRatio(ratio: number): TargetValueGrade {
  if (ratio <= 1.35) return "Pechincha";
  if (ratio <= 1.55) return "Justo";
  return "Caro";
}

export function evaluateMarketTarget(
  target: MarketTargetInput,
  slotContext?: TargetSlotContext | null,
  options: { isTransferMadness?: boolean; rules?: MarketRulesConfig } = {}
): MarketTargetEvaluation {
  const safeBase = Math.max(0.1, target.baseValue);
  const safeAsk = Math.max(0.1, target.askPrice);
  const safeAge = Math.max(15, Math.min(45, Math.round(target.age || 24)));
  const safeOvr = Math.max(1, Math.min(150, Math.round(target.overall || 75)));

  const priceToBaseRatio = round2(safeAsk / safeBase);
  const valueGrade = classifyTargetValueRatio(priceToBaseRatio);

  const flip = calculateFlipSweetSpot(
    {
      baseValue: safeBase,
      buyPrice: safeAsk,
      age: safeAge,
      isTransferMadness: Boolean(options.isTransferMadness),
    },
    options.rules ?? DEFAULT_MARKET_RULES
  );

  const currentSectorRating = getSlotRatingForSector(slotContext, target.sector);
  const deltaVsSector =
    currentSectorRating !== null ? safeOvr - currentSectorRating : null;
  const fillsPrioritySector =
    slotContext?.prioritySector != null &&
    slotContext.prioritySector === target.sector;

  const withinCurrentFunds =
    typeof slotContext?.clubFunds === "number" &&
    Number.isFinite(slotContext.clubFunds)
      ? safeAsk <= slotContext.clubFunds
      : null;

  const sectorLabel = SECTOR_LABEL_MAP[target.sector];
  let impactSummary = `Alvo ${sectorLabel} (${safeOvr} OVR)`;
  if (currentSectorRating !== null && deltaVsSector !== null) {
    const signed = deltaVsSector > 0 ? `+${deltaVsSector}` : String(deltaVsSector);
    impactSummary = `${signed} OVR face à média ${sectorLabel} ${currentSectorRating}`;
  }
  if (fillsPrioritySector) {
    impactSummary += " · Tapa setor prioritário";
  }

  // Composite heuristic score to highlight best candidate among compared targets
  const gradeScore =
    valueGrade === "Pechincha" ? 30 : valueGrade === "Justo" ? 18 : 4;
  const sectorScore =
    deltaVsSector !== null ? Math.max(-10, Math.min(35, deltaVsSector * 2.5)) : 0;
  const priorityScore = fillsPrioritySector ? 15 : 0;
  const roiScore = Math.max(-10, Math.min(25, flip.estimatedRoi * 0.25));
  const ageBonus = safeAge <= 25 ? 6 : safeAge <= 29 ? 2 : 0;
  const score = round1(
    gradeScore + sectorScore + priorityScore + roiScore + ageBonus
  );

  return {
    id: target.id,
    name: target.name.trim() || "Alvo sem nome",
    sector: target.sector,
    sectorLabel,
    age: safeAge,
    overall: safeOvr,
    baseValue: round2(safeBase),
    askPrice: round2(safeAsk),
    priceToBaseRatio,
    valueGrade,
    sweetSpotPrice: flip.optimalPrice,
    maxCapPrice: flip.maxPrice,
    sweetSpotProfit: flip.estimatedProfit,
    maxCapProfit: flip.maxProfit,
    sweetSpotRoi: flip.estimatedRoi,
    liquidity: flip.liquidity,
    currentSectorRating,
    deltaVsSector,
    fillsPrioritySector,
    withinCurrentFunds,
    impactSummary,
    score,
  };
}

export function compareMarketTargets(
  targets: readonly MarketTargetInput[],
  slotContext?: TargetSlotContext | null,
  options: { isTransferMadness?: boolean; rules?: MarketRulesConfig } = {}
): TargetComparisonSummary {
  const capped = targets.slice(0, 3);
  const evaluations = capped.map((t) =>
    evaluateMarketTarget(t, slotContext, options)
  );

  let bestTargetId: string | null = null;
  let bestScore = -Infinity;
  for (const ev of evaluations) {
    if (ev.score > bestScore) {
      bestScore = ev.score;
      bestTargetId = ev.id;
    }
  }

  return {
    evaluations,
    bestTargetId: evaluations.length > 1 ? bestTargetId : null,
  };
}
