import { describe, expect, it } from "vitest";
import {
  calculateFlipSweetSpot,
  classifyTargetValueRatio,
  compareMarketTargets,
  computeFlippingAnalytics,
  computeReinvestmentPlan,
  DEFAULT_MARKET_RULES,
  evaluateListingPricing,
  evaluateMarketTarget,
  getHoursSinceListed,
  getMaxAllowedListPrice,
  type TradeAnalyticsRecord,
} from "@/lib/market-engine";
import {
  validateTransferCreate,
  validateTransferUpdate,
} from "@/lib/transfer-validation";
import { buildScoutFilterCard, SCOUT_CATALOG } from "@/lib/scout-helper";

describe("OSM Market Engine (Flipping Sweet Spot & Analytics)", () => {
  it("1. Covers all 4 liquidity tiers (<6M, 6-12M, 12-20M, >20M) with decreasing multipliers", () => {
    const micro = calculateFlipSweetSpot({
      baseValue: 4.0,
      buyPrice: 4.5,
      age: 26,
      isTransferMadness: false,
    });
    const mid = calculateFlipSweetSpot({
      baseValue: 8.0,
      buyPrice: 9.0,
      age: 26,
      isTransferMadness: false,
    });
    const upper = calculateFlipSweetSpot({
      baseValue: 15.0,
      buyPrice: 16.0,
      age: 26,
      isTransferMadness: false,
    });
    const premium = calculateFlipSweetSpot({
      baseValue: 26.0,
      buyPrice: 28.0,
      age: 26,
      isTransferMadness: false,
    });

    expect(micro.tierLabel).toBe("< 6M€");
    expect(micro.liquidity).toBe("Rápida");
    expect(micro.effectiveMultiplier).toBeGreaterThan(mid.effectiveMultiplier);

    expect(mid.tierLabel).toBe("6M€ – 12M€");
    expect(mid.liquidity).toBe("Rápida");
    expect(mid.effectiveMultiplier).toBeGreaterThan(upper.effectiveMultiplier);

    expect(upper.tierLabel).toBe("12M€ – 20M€");
    expect(upper.liquidity).toBe("Moderada");
    expect(upper.effectiveMultiplier).toBeGreaterThan(
      premium.effectiveMultiplier
    );

    expect(premium.tierLabel).toBe("> 20M€");
    expect(premium.liquidity).toBe("Lenta");
  });

  it("2. Strictly enforces the 2.5x OSM maximum cap even with young age bonus and Transfer Madness", () => {
    const result = calculateFlipSweetSpot({
      baseValue: 5.0,
      buyPrice: 5.5,
      age: 19,
      isTransferMadness: true,
    });

    expect(result.maxPrice).toBe(12.5);
    expect(result.optimalPrice).toBeLessThanOrEqual(result.maxPrice);
    expect(result.optimalPrice).toBe(12.5);
    expect(result.effectiveMultiplier).toBeLessThanOrEqual(2.5);
  });

  it("3. Transfer Madness boosts optimal price, profit, and liquidity vs normal market", () => {
    const normal = calculateFlipSweetSpot({
      baseValue: 16.0,
      buyPrice: 17.5,
      age: 25,
      isTransferMadness: false,
    });
    const madness = calculateFlipSweetSpot({
      baseValue: 16.0,
      buyPrice: 17.5,
      age: 25,
      isTransferMadness: true,
    });

    expect(madness.optimalPrice).toBeGreaterThan(normal.optimalPrice);
    expect(madness.estimatedProfit).toBeGreaterThan(normal.estimatedProfit);
    expect(madness.estimatedRoi).toBeGreaterThan(normal.estimatedRoi);
    expect(normal.liquidity).toBe("Moderada");
    expect(madness.liquidity).toBe("Rápida");
    expect(madness.alerts.some((a) => a.includes("Transfer Madness"))).toBe(
      true
    );
  });

  it("4. Emits alerts when buyPrice is too high relative to baseValue or exceeds optimalPrice", () => {
    const expensive = calculateFlipSweetSpot({
      baseValue: 10.0,
      buyPrice: 15.0, // 1.5x baseValue > 1.35 threshold
      age: 25,
      isTransferMadness: false,
    });
    const unprofitable = calculateFlipSweetSpot({
      baseValue: 25.0,
      buyPrice: 44.0, // > optimalPrice (~41.25)
      age: 26,
      isTransferMadness: false,
    });

    expect(expensive.isExpensiveBuy).toBe(true);
    expect(expensive.alerts.some((a) => a.includes("elevado"))).toBe(true);

    expect(unprofitable.isExpensiveBuy).toBe(true);
    expect(unprofitable.estimatedProfit).toBeLessThan(0);
    expect(unprofitable.alerts.some((a) => a.includes("desaconselhada"))).toBe(
      true
    );
  });

  it("5. Handles 0 trades cleanly in flipping analytics without NaN", () => {
    const analytics = computeFlippingAnalytics([]);

    expect(analytics).toEqual({
      listedCount: 0,
      maxSlots: DEFAULT_MARKET_RULES.maxTransferSlots,
      availableSlots: 4,
      isOverLimit: false,
      stuckCount: 0,
      totalInvestedInListed: 0,
      expectedListedProfit: 0,
      soldCount: 0,
      totalProfit: 0,
      avgProfitPerSale: 0,
      avgRoi: 0,
      totalInvestedSold: 0,
    });
  });

  it("6. Computes slot occupancy (X/4), stuck (>24h), accumulated profit, average profit, and average ROI", () => {
    const now = new Date("2026-12-23T12:00:00Z");
    const trades: TradeAnalyticsRecord[] = [
      // Listed 30h ago -> stuck
      {
        id: "t1",
        slotId: "s1",
        status: "LISTED",
        baseValue: 8,
        buyPrice: 9,
        listPrice: 17.6,
        soldPrice: null,
        listedAt: new Date("2026-12-22T06:00:00Z"),
        soldAt: null,
      },
      // Listed 4h ago -> fresh
      {
        id: "t2",
        slotId: "s1",
        status: "LISTED",
        baseValue: 5,
        buyPrice: 5.5,
        listPrice: 12.2,
        soldPrice: null,
        listedAt: new Date("2026-12-23T08:00:00Z"),
        soldAt: null,
      },
      // Sold #1: bought 10, sold 20 -> +10M, 100% ROI
      {
        id: "t3",
        slotId: "s1",
        status: "SOLD",
        baseValue: 9,
        buyPrice: 10,
        listPrice: 20,
        soldPrice: 20,
        listedAt: new Date("2026-12-20T10:00:00Z"),
        soldAt: new Date("2026-12-21T10:00:00Z"),
      },
      // Sold #2: bought 8, sold 12 -> +4M, 50% ROI
      {
        id: "t4",
        slotId: "s1",
        status: "SOLD",
        baseValue: 7,
        buyPrice: 8,
        listPrice: 14,
        soldPrice: 12,
        listedAt: new Date("2026-12-19T10:00:00Z"),
        soldAt: new Date("2026-12-20T10:00:00Z"),
      },
      // Different slot trade (should be excluded when scoped to s1)
      {
        id: "t5",
        slotId: "s2",
        status: "SOLD",
        baseValue: 10,
        buyPrice: 10,
        listPrice: 18,
        soldPrice: 18,
        listedAt: new Date("2026-12-19T10:00:00Z"),
        soldAt: new Date("2026-12-20T10:00:00Z"),
      },
    ];

    expect(getHoursSinceListed(trades[0]!.listedAt, now)).toBe(30);

    const s1 = computeFlippingAnalytics(trades, { slotId: "s1", now });
    expect(s1.listedCount).toBe(2);
    expect(s1.availableSlots).toBe(2);
    expect(s1.isOverLimit).toBe(false);
    expect(s1.stuckCount).toBe(1);
    expect(s1.totalInvestedInListed).toBe(14.5);
    expect(s1.soldCount).toBe(2);
    expect(s1.totalProfit).toBe(14);
    expect(s1.avgProfitPerSale).toBe(7);
    expect(s1.avgRoi).toBe(75);

    const global = computeFlippingAnalytics(trades, { now });
    expect(global.soldCount).toBe(3);
    expect(global.totalProfit).toBe(22);
  });

  it("7. Builds accurate OSM Scout filter cards and copyable text from presets", () => {
    const preset = SCOUT_CATALOG.presets[0]!;
    const card = buildScoutFilterCard(preset.criteria, preset.tip);

    expect(card.positionLabel).toBe("Avançado");
    expect(card.estimatedMinM).toBeGreaterThan(0);
    expect(card.estimatedMaxM).toBeGreaterThan(card.estimatedMinM);
    expect(card.copyText).toContain("OSM Olheiro");
    expect(card.copyText).toContain(preset.criteria.style);
  });

  it("8. Flags slow-selling overpriced >12M€ listings outside Transfer Madness (e.g. Torres 13.4M -> 33.5M)", () => {
    const torresNormal = evaluateListingPricing(
      { baseValue: 13.4, buyPrice: 13.4, listPrice: 33.5, age: 26 },
      { isTransferMadness: false }
    );
    expect(torresNormal.isSlowPrice).toBe(true);
    expect(torresNormal.currentMultiplier).toBe(2.5);
    expect(torresNormal.suggestedPrice).toBeCloseTo(25.5, 1);

    // Silenced during Transfer Madness
    const torresMadness = evaluateListingPricing(
      { baseValue: 13.4, buyPrice: 13.4, listPrice: 33.5, age: 26 },
      { isTransferMadness: true }
    );
    expect(torresMadness.isSlowPrice).toBe(false);

    // Never flags < 12M€ fast-selling tier (e.g. Nzola 5.3M -> 13.3M)
    const nzola = evaluateListingPricing(
      { baseValue: 5.3, buyPrice: 5.3, listPrice: 13.3, age: 30 },
      { isTransferMadness: false }
    );
    expect(nzola.isSlowPrice).toBe(false);
  });

  it("9. Computes Reinvestment Plan & Sector Deficit (Cagliari 3.4M funds + 4 listings, MÉD 76 weakest)", () => {
    const plan = computeReinvestmentPlan(
      {
        clubFunds: 3.4,
        gkRating: 80,
        defRating: 80,
        midRating: 76,
        attRating: 80,
      },
      [
        { baseValue: 13.4, buyPrice: 13.4, listPrice: 33.5, age: 26, status: "LISTED" },
        { baseValue: 5.3, buyPrice: 5.3, listPrice: 13.3, age: 30, status: "LISTED" },
        { baseValue: 4.9, buyPrice: 4.9, listPrice: 12.3, age: 30, status: "LISTED" },
        { baseValue: 4.6, buyPrice: 4.6, listPrice: 10.8, age: 24, status: "LISTED" },
      ]
    );

    expect(plan.currentFunds).toBe(3.4);
    expect(plan.listedGrossProceeds).toBe(69.9);
    expect(plan.projectedBudget).toBe(73.3);
    expect(plan.fastProjectedBudget).toBeLessThan(plan.projectedBudget);
    expect(plan.weakestSector?.sector).toBe("MED");
    expect(plan.weakestSector?.deficitVsBest).toBe(-4);
    expect(plan.recommendedScoutCriteria).toEqual({
      position: "MED",
      style: "Médio Centro",
      quality: "85+",
      age: "< 25",
      league: "Qualquer",
      nationality: "Qualquer",
    });
  });

  it("10. Allows OSM 2.5x base-value rounding margin (e.g. 4.8M -> 12.2M accepted, 12.6M rejected) without altering Sweet Spot", () => {
    expect(getMaxAllowedListPrice(4.8)).toBe(12.25);
    expect(getMaxAllowedListPrice(1.7)).toBe(4.5);

    // Maldini real OSM case: base 4.8M listed at 12.2M -> ACCEPTED and preserved at 12.2M
    const maldiniOk = validateTransferCreate({
      slotId: "s1",
      playerName: "Maldini",
      position: "MED",
      age: 25,
      overall: 75,
      baseValue: 4.8,
      buyPrice: 4.8,
      listPrice: 12.2,
    });
    expect(maldiniOk.ok).toBe(true);
    if (maldiniOk.ok) {
      expect(maldiniOk.data.listPrice).toBe(12.2);
    }

    // Aurelio real OSM case: base 1.7M listed at 4.3M -> ACCEPTED and preserved at 4.3M
    const aurelioOk = validateTransferCreate({
      slotId: "s1",
      playerName: "Aurelio",
      position: "DEF",
      age: 26,
      overall: 64,
      baseValue: 1.7,
      buyPrice: 1.7,
      listPrice: 4.3,
    });
    expect(aurelioOk.ok).toBe(true);
    if (aurelioOk.ok) {
      expect(aurelioOk.data.listPrice).toBe(4.3);
    }

    // Clearly over 2.5x + rounding margin (4.8M -> 12.6M) -> REJECTED
    const tooHigh = validateTransferCreate({
      slotId: "s1",
      playerName: "Maldini",
      position: "MED",
      age: 25,
      overall: 75,
      baseValue: 4.8,
      buyPrice: 4.8,
      listPrice: 12.6,
    });
    expect(tooHigh.ok).toBe(false);

    // Update validation follows the exact same tolerance
    expect(
      validateTransferUpdate(
        { listPrice: 12.2 },
        { baseValue: 4.8, listPrice: 12.0, status: "LISTED" }
      ).ok
    ).toBe(true);
    expect(
      validateTransferUpdate(
        { listPrice: 12.6 },
        { baseValue: 4.8, listPrice: 12.0, status: "LISTED" }
      ).ok
    ).toBe(false);

    // Sweet Spot stays strictly capped at exact 2.5x (4.8 * 2.5 = 12.0)
    const sweet = calculateFlipSweetSpot({
      baseValue: 4.8,
      buyPrice: 4.8,
      age: 25,
      isTransferMadness: true,
    });
    expect(sweet.maxPrice).toBe(12.0);
    expect(sweet.optimalPrice).toBeLessThanOrEqual(12.0);
  });

  it("11. Evaluates and compares up to 3 market targets (ratio grade, flip profit, sector impact & priority sector)", () => {
    expect(classifyTargetValueRatio(1.27)).toBe("Pechincha");
    expect(classifyTargetValueRatio(1.35)).toBe("Pechincha");
    expect(classifyTargetValueRatio(1.45)).toBe("Justo");
    expect(classifyTargetValueRatio(1.55)).toBe("Justo");
    expect(classifyTargetValueRatio(1.61)).toBe("Caro");

    const slotCtx = {
      gkRating: 81,
      defRating: 80,
      midRating: 78,
      attRating: 86,
      prioritySector: "MED" as const,
      clubFunds: 22.5,
    };

    const casemiro = evaluateMarketTarget(
      {
        id: "t1",
        name: "Casemiro",
        sector: "MED",
        age: 34,
        overall: 81,
        baseValue: 7.5,
        askPrice: 9.5,
      },
      slotCtx
    );
    expect(casemiro.priceToBaseRatio).toBe(1.27);
    expect(casemiro.valueGrade).toBe("Pechincha");
    expect(casemiro.deltaVsSector).toBe(3);
    expect(casemiro.fillsPrioritySector).toBe(true);
    expect(casemiro.withinCurrentFunds).toBe(true);
    expect(casemiro.impactSummary).toContain("+3 OVR face à média MÉD 78");
    expect(casemiro.impactSummary).toContain("Tapa setor prioritário");
    expect(casemiro.sweetSpotProfit).toBeGreaterThan(0);
    expect(casemiro.maxCapPrice).toBe(18.75);

    const comparison = compareMarketTargets(
      [
        {
          id: "t1",
          name: "Casemiro",
          sector: "MED",
          age: 34,
          overall: 81,
          baseValue: 7.5,
          askPrice: 9.5,
        },
        {
          id: "t2",
          name: "Thiaw",
          sector: "DEF",
          age: 25,
          overall: 87,
          baseValue: 10.5,
          askPrice: 16.9,
        },
        {
          id: "t3",
          name: "Overpriced",
          sector: "ATA",
          age: 28,
          overall: 80,
          baseValue: 6.0,
          askPrice: 15.0,
        },
        // 4th entry must be ignored (max 3 targets)
        {
          id: "t4",
          name: "Ignored",
          sector: "GR",
          age: 22,
          overall: 95,
          baseValue: 10.0,
          askPrice: 11.0,
        },
      ],
      slotCtx
    );

    expect(comparison.evaluations).toHaveLength(3);
    expect(comparison.evaluations[1]?.deltaVsSector).toBe(7);
    expect(comparison.evaluations[2]?.valueGrade).toBe("Caro");
    expect(comparison.bestTargetId).toBe("t1");
  });
});
