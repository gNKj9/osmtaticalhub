"use client";

import { useMemo, useState } from "react";
import {
  Award,
  Flame,
  Plus,
  Scale,
  Sparkles,
  Trash2,
  TrendingUp,
} from "lucide-react";
import {
  compareMarketTargets,
  type MarketTargetInput,
  type ReinvestmentPlan,
  type TargetValueGrade,
} from "@/lib/market-engine";
import type { ScoutPositionCode } from "@/lib/scout-helper";
import type { SlotDTO } from "@/lib/slot-validation";

interface TargetComparatorProps {
  activeSlot: SlotDTO | null;
  reinvestmentPlan: ReinvestmentPlan;
}

interface TargetFormRow {
  id: string;
  name: string;
  sector: ScoutPositionCode;
  age: string;
  overall: string;
  baseValue: string;
  askPrice: string;
}

const SECTOR_OPTIONS: Array<{ value: ScoutPositionCode; label: string }> = [
  { value: "GR", label: "GR" },
  { value: "DEF", label: "DEF" },
  { value: "MED", label: "MÉD" },
  { value: "ATA", label: "ATA" },
];

const INITIAL_ROWS: TargetFormRow[] = [
  {
    id: "target-1",
    name: "Alvo 1",
    sector: "DEF",
    age: "25",
    overall: "87",
    baseValue: "10.5",
    askPrice: "16.9",
  },
  {
    id: "target-2",
    name: "Alvo 2",
    sector: "MED",
    age: "25",
    overall: "85",
    baseValue: "11.0",
    askPrice: "14.2",
  },
];

function getGradeBadgeClass(grade: TargetValueGrade): string {
  switch (grade) {
    case "Pechincha":
      return "border-[#4CC827]/65 bg-[#4CC827]/20 text-[#9CF881]";
    case "Justo":
      return "border-[#FFB020]/65 bg-[#FFB020]/20 text-amber-200";
    case "Caro":
      return "border-rose-400/65 bg-rose-600/25 text-rose-100";
  }
}

export function TargetComparator({
  activeSlot,
  reinvestmentPlan,
}: TargetComparatorProps) {
  const [rows, setRows] = useState<TargetFormRow[]>(INITIAL_ROWS);
  const [isTransferMadness, setIsTransferMadness] = useState(false);

  const slotContext = useMemo(
    () => ({
      gkRating: activeSlot?.gkRating ?? null,
      defRating: activeSlot?.defRating ?? null,
      midRating: activeSlot?.midRating ?? null,
      attRating: activeSlot?.attRating ?? null,
      prioritySector: reinvestmentPlan.weakestSector?.sector ?? null,
      clubFunds: activeSlot?.clubFunds ?? null,
    }),
    [activeSlot, reinvestmentPlan]
  );

  const comparison = useMemo(() => {
    const parsedTargets: MarketTargetInput[] = rows.map((row) => ({
      id: row.id,
      name: row.name,
      sector: row.sector,
      age: Math.max(15, Math.min(45, Number(row.age) || 24)),
      overall: Math.max(1, Math.min(150, Number(row.overall) || 75)),
      baseValue: Math.max(0.1, Number(row.baseValue.replace(",", ".")) || 0.1),
      askPrice: Math.max(0.1, Number(row.askPrice.replace(",", ".")) || 0.1),
    }));
    return compareMarketTargets(parsedTargets, slotContext, {
      isTransferMadness,
    });
  }, [rows, slotContext, isTransferMadness]);

  function updateRow(
    id: string,
    field: keyof Omit<TargetFormRow, "id">,
    value: string
  ) {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  }

  function addRow() {
    if (rows.length >= 3) return;
    const nextIdx = rows.length + 1;
    const defaultSector = reinvestmentPlan.weakestSector?.sector ?? "ATA";
    setRows((prev) => [
      ...prev,
      {
        id: `target-${Date.now()}-${nextIdx}`,
        name: `Alvo ${nextIdx}`,
        sector: defaultSector,
        age: "24",
        overall: "84",
        baseValue: "9.0",
        askPrice: "12.0",
      },
    ]);
  }

  function removeRow(id: string) {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((r) => r.id !== id));
  }

  return (
    <section
      data-testid="target-comparator-section"
      className="osm-card space-y-4 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#3589B8]/35 pb-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#20B0FA]/50 bg-[#20B0FA]/15 text-[#38C4FF]">
            <Scale className="h-4 w-4" />
          </span>
          <div>
            <span className="osm-card-gold-title block text-xs">
              Avaliador Rápido de Alvos (Até 3 Jogadores)
            </span>
            <h3 className="font-display text-lg font-extrabold tracking-wide text-white uppercase">
              Comparador de Alvos da Lista de Transferências
            </h3>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsTransferMadness((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-display text-[11px] font-extrabold tracking-wider uppercase transition ${
              isTransferMadness
                ? "border-[#FFB020] bg-[#FFB020]/20 text-amber-100"
                : "osm-card-inset text-sky-200/80 hover:text-white"
            }`}
          >
            <Flame className="h-3.5 w-3.5 text-[#FFB020]" />
            <span>Madness {isTransferMadness ? "ON" : "OFF"}</span>
          </button>

          {rows.length < 3 && (
            <button
              type="button"
              data-testid="add-target-button"
              onClick={addRow}
              className="osm-pill-cyan inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Adicionar Alvo ({rows.length}/3)</span>
            </button>
          )}
        </div>
      </div>

      {/* Slot context summary bar */}
      {activeSlot && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#3589B8]/30 bg-[#051B2D]/80 px-3 py-2 text-[11px] text-sky-200">
          <span className="font-mono-tabular">
            <strong className="text-white">{activeSlot.clubName}:</strong> GR{" "}
            {activeSlot.gkRating ?? "—"} · DEF {activeSlot.defRating ?? "—"} ·
            MÉD {activeSlot.midRating ?? "—"} · ATA {activeSlot.attRating ?? "—"}
            {activeSlot.clubFunds != null
              ? ` · Caixa ${activeSlot.clubFunds.toFixed(1)}M€`
              : ""}
          </span>
          {reinvestmentPlan.weakestSector && (
            <span className="font-display text-xs font-extrabold tracking-wider text-[#F5B82E] uppercase">
              Foco Prioritário: {reinvestmentPlan.weakestSector.label} (
              {reinvestmentPlan.weakestSector.rating})
            </span>
          )}
        </div>
      )}

      {/* Up to 3 Target Cards Side-by-Side */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {rows.map((row, idx) => {
          const ev = comparison.evaluations[idx];
          if (!ev) return null;
          const isBest = comparison.bestTargetId === ev.id;

          return (
            <article
              key={row.id}
              data-testid={`target-card-${idx}`}
              className={`osm-card-inset flex flex-col justify-between space-y-3 rounded-xl p-3.5 ${
                isBest ? "ring-1 ring-[#F5B82E]/80" : ""
              }`}
            >
              <div className="space-y-3">
                {/* Header + Delete */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    {isBest && (
                      <span
                        data-testid={`best-target-badge-${idx}`}
                        className="inline-flex items-center gap-1 rounded-md border border-[#F5B82E]/70 bg-[#F5B82E]/20 px-1.5 py-0.5 font-display text-[10px] font-extrabold tracking-wider text-[#FFE17D] uppercase"
                      >
                        <Award className="h-3 w-3 shrink-0" />
                        Melhor Negócio
                      </span>
                    )}
                    <span
                      data-testid={`target-grade-${idx}`}
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 font-display text-[10px] font-extrabold tracking-wider font-mono-tabular uppercase ${getGradeBadgeClass(
                        ev.valueGrade
                      )}`}
                    >
                      {ev.valueGrade} · {ev.priceToBaseRatio.toFixed(2)}×
                    </span>
                  </div>

                  {rows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeRow(row.id)}
                      aria-label={`Remover ${row.name}`}
                      className="rounded-lg p-1 text-sky-300/70 hover:bg-white/10 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Compact Inputs */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="col-span-2">
                    <label className="block text-[10px] font-bold tracking-wider text-sky-200/75 uppercase">
                      Nome do Jogador
                    </label>
                    <input
                      type="text"
                      value={row.name}
                      onChange={(e) => updateRow(row.id, "name", e.target.value)}
                      placeholder="Ex.: Thiaw"
                      className="osm-input mt-1 w-full rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold tracking-wider text-sky-200/75 uppercase">
                      Setor
                    </label>
                    <select
                      value={row.sector}
                      onChange={(e) =>
                        updateRow(row.id, "sector", e.target.value)
                      }
                      className="osm-input mt-1 w-full rounded-lg px-2 py-1.5 font-display text-xs font-bold uppercase"
                    >
                      {SECTOR_OPTIONS.map((opt) => (
                        <option
                          key={opt.value}
                          value={opt.value}
                          className="bg-[#062338]"
                        >
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="block text-[10px] font-bold tracking-wider text-sky-200/75 uppercase">
                        Idade
                      </label>
                      <input
                        type="number"
                        min="15"
                        max="45"
                        value={row.age}
                        onChange={(e) =>
                          updateRow(row.id, "age", e.target.value)
                        }
                        className="osm-input mt-1 w-full rounded-lg px-2 py-1.5 font-mono-tabular text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold tracking-wider text-sky-200/75 uppercase">
                        OVR
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="150"
                        value={row.overall}
                        onChange={(e) =>
                          updateRow(row.id, "overall", e.target.value)
                        }
                        className="osm-input mt-1 w-full rounded-lg px-2 py-1.5 font-mono-tabular text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold tracking-wider text-sky-200/75 uppercase">
                      Valor Base (M€)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      value={row.baseValue}
                      onChange={(e) =>
                        updateRow(row.id, "baseValue", e.target.value)
                      }
                      className="osm-input mt-1 w-full rounded-lg px-2.5 py-1.5 font-mono-tabular text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold tracking-wider text-sky-200/75 uppercase">
                      Preço Pedido (M€)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      value={row.askPrice}
                      onChange={(e) =>
                        updateRow(row.id, "askPrice", e.target.value)
                      }
                      className="osm-input mt-1 w-full rounded-lg px-2.5 py-1.5 font-mono-tabular text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Computed Flip & Sector Impact Output */}
              <div className="space-y-2 border-t border-[#3589B8]/30 pt-2.5">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg bg-[#051B2D]/85 p-2">
                    <span className="block text-[10px] text-sky-200/70">
                      Sweet Spot ({ev.sweetSpotPrice.toFixed(1)}M€)
                    </span>
                    <span
                      className={`font-display text-base font-extrabold font-mono-tabular ${
                        ev.sweetSpotProfit >= 0
                          ? "text-[#4CC827]"
                          : "text-rose-400"
                      }`}
                    >
                      {ev.sweetSpotProfit >= 0 ? "+" : ""}
                      {ev.sweetSpotProfit.toFixed(1)}M€
                    </span>
                    <span className="ml-1 font-mono-tabular text-[10px] text-[#38C4FF]">
                      ({ev.sweetSpotRoi.toFixed(0)}%)
                    </span>
                  </div>

                  <div className="rounded-lg bg-[#051B2D]/85 p-2">
                    <span className="block text-[10px] text-sky-200/70">
                      Teto 2.5× ({ev.maxCapPrice.toFixed(1)}M€)
                    </span>
                    <span
                      className={`font-display text-base font-extrabold font-mono-tabular ${
                        ev.maxCapProfit >= 0 ? "text-white" : "text-rose-400"
                      }`}
                    >
                      {ev.maxCapProfit >= 0 ? "+" : ""}
                      {ev.maxCapProfit.toFixed(1)}M€
                    </span>
                    <span className="ml-1 text-[10px] text-sky-200/70">
                      {ev.liquidity}
                    </span>
                  </div>
                </div>

                {/* Real Sector Impact */}
                <div
                  data-testid={`target-impact-${idx}`}
                  className={`flex items-start gap-1.5 rounded-lg border px-2.5 py-2 text-[11px] leading-snug ${
                    ev.fillsPrioritySector
                      ? "border-[#F5B82E]/55 bg-[#F5B82E]/12 text-amber-100"
                      : "border-[#3589B8]/35 bg-[#051B2D]/80 text-sky-100"
                  }`}
                >
                  {ev.fillsPrioritySector ? (
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F5B82E]" />
                  ) : (
                    <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#38C4FF]" />
                  )}
                  <span className="min-w-0">
                    {ev.impactSummary}
                    {ev.withinCurrentFunds !== null && (
                      <span
                        className={`ml-1 font-bold ${
                          ev.withinCurrentFunds
                            ? "text-[#9CF881]"
                            : "text-rose-300"
                        }`}
                      >
                        · {ev.withinCurrentFunds ? "Cabe na caixa" : "Acima da caixa"}
                      </span>
                    )}
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
