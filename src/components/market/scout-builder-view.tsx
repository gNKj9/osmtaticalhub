"use client";

import { useMemo, useState } from "react";
import { Check, Compass, Copy, Sparkles } from "lucide-react";
import {
  buildScoutFilterCard,
  getStylesForPosition,
  SCOUT_CATALOG,
  type ScoutCriteria,
  type ScoutPositionCode,
  type ScoutPreset,
} from "@/lib/scout-helper";

const INITIAL_PRESET = SCOUT_CATALOG.presets[0];

export function ScoutBuilderView() {
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(
    INITIAL_PRESET?.id ?? null
  );
  const [criteria, setCriteria] = useState<ScoutCriteria>(
    INITIAL_PRESET?.criteria ?? {
      position: "ATA",
      style: "Extremo",
      quality: "75–79",
      age: "< 25",
      league: "Qualquer",
      nationality: "Qualquer",
    }
  );
  const [customTip, setCustomTip] = useState<string | undefined>(
    INITIAL_PRESET?.tip
  );
  const [copied, setCopied] = useState(false);

  const availableStyles = useMemo(
    () => getStylesForPosition(criteria.position),
    [criteria.position]
  );

  const filterCard = useMemo(
    () => buildScoutFilterCard(criteria, customTip),
    [criteria, customTip]
  );

  function applyPreset(preset: ScoutPreset) {
    setSelectedPresetId(preset.id);
    setCriteria({ ...preset.criteria });
    setCustomTip(preset.tip);
  }

  function updateField<K extends keyof ScoutCriteria>(
    key: K,
    value: ScoutCriteria[K]
  ) {
    setSelectedPresetId(null);
    setCustomTip(undefined);
    setCriteria((prev) => {
      if (key === "position") {
        const nextPos = value as ScoutPositionCode;
        const styles = getStylesForPosition(nextPos);
        return {
          ...prev,
          position: nextPos,
          style: styles[0] ?? "Qualquer",
        };
      }
      return { ...prev, [key]: value };
    });
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(filterCard.copyText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  }

  return (
    <div className="space-y-5" data-testid="scout-builder-view">
      {/* Quick Presets */}
      <section className="rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-slate-100">
              Presets Rápidos do Olheiro
            </h3>
          </div>
          <code className="rounded border border-slate-800 bg-[#090F17] px-2 py-0.5 font-mono-tabular text-[10px] text-slate-400">
            src/data/scout-presets.json
          </code>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {SCOUT_CATALOG.presets.map((preset) => {
            const active = selectedPresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`scout-preset-${preset.id}`}
                onClick={() => applyPreset(preset)}
                className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition ${
                  active
                    ? "border-emerald-500 bg-emerald-500/12"
                    : "border-slate-800 bg-[#090F17] hover:border-slate-700"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-100">
                    {preset.name}
                  </span>
                  <span
                    className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                      active
                        ? "bg-emerald-500 text-slate-950"
                        : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {preset.badge}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                  {preset.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Manual Filters + Live Scout Output Card */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_420px]">
        <section className="space-y-4 rounded-2xl border border-slate-800/90 bg-[#0D141F] p-4 sm:p-5">
          <h3 className="text-sm font-bold text-slate-100">
            Refinar Filtros Manualmente
          </h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Position */}
            <div>
              <label
                htmlFor="scout-position"
                className="block text-xs font-semibold text-slate-300 uppercase"
              >
                Posição
              </label>
              <select
                id="scout-position"
                value={criteria.position}
                onChange={(e) =>
                  updateField("position", e.target.value as ScoutPositionCode)
                }
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090F17] px-3 py-2.5 text-xs font-semibold text-slate-100 focus:border-emerald-500 focus:outline-none"
              >
                {SCOUT_CATALOG.positions.map((pos) => (
                  <option
                    key={pos.code}
                    value={pos.code}
                    className="bg-[#0D141F]"
                  >
                    {pos.label} ({pos.code})
                  </option>
                ))}
              </select>
            </div>

            {/* Specific Style */}
            <div>
              <label
                htmlFor="scout-style"
                className="block text-xs font-semibold text-slate-300 uppercase"
              >
                Estilo Específico
              </label>
              <select
                id="scout-style"
                value={criteria.style}
                onChange={(e) => updateField("style", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090F17] px-3 py-2.5 text-xs font-semibold text-slate-100 focus:border-emerald-500 focus:outline-none"
              >
                {availableStyles.map((st) => (
                  <option key={st} value={st} className="bg-[#0D141F]">
                    {st}
                  </option>
                ))}
              </select>
            </div>

            {/* Quality */}
            <div>
              <span className="block text-xs font-semibold text-slate-300 uppercase">
                Qualidade (Overall)
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                {SCOUT_CATALOG.qualities.map((q) => {
                  const selected = criteria.quality === q.id;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => updateField("quality", q.id)}
                      className={`rounded-xl border py-2 font-mono-tabular text-xs font-bold transition ${
                        selected
                          ? "border-emerald-500 bg-emerald-500/15 text-emerald-200"
                          : "border-slate-800 bg-[#090F17] text-slate-400 hover:border-slate-700"
                      }`}
                    >
                      {q.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Age */}
            <div>
              <span className="block text-xs font-semibold text-slate-300 uppercase">
                Idade
              </span>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {SCOUT_CATALOG.ages.map((a) => {
                  const selected = criteria.age === a.id;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => updateField("age", a.id)}
                      className={`rounded-xl border py-2 font-mono-tabular text-xs font-bold transition ${
                        selected
                          ? "border-emerald-500 bg-emerald-500/15 text-emerald-200"
                          : "border-slate-800 bg-[#090F17] text-slate-400 hover:border-slate-700"
                      }`}
                    >
                      {a.id}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* League */}
            <div>
              <label
                htmlFor="scout-league"
                className="block text-xs font-semibold text-slate-300 uppercase"
              >
                Liga
              </label>
              <select
                id="scout-league"
                value={criteria.league}
                onChange={(e) => updateField("league", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090F17] px-3 py-2.5 text-xs font-semibold text-slate-100 focus:border-emerald-500 focus:outline-none"
              >
                {SCOUT_CATALOG.leagues.map((l) => (
                  <option key={l} value={l} className="bg-[#0D141F]">
                    {l}
                  </option>
                ))}
              </select>
            </div>

            {/* Nationality */}
            <div>
              <label
                htmlFor="scout-nationality"
                className="block text-xs font-semibold text-slate-300 uppercase"
              >
                Nacionalidade
              </label>
              <select
                id="scout-nationality"
                value={criteria.nationality}
                onChange={(e) => updateField("nationality", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090F17] px-3 py-2.5 text-xs font-semibold text-slate-100 focus:border-emerald-500 focus:outline-none"
              >
                {SCOUT_CATALOG.nationalities.map((n) => (
                  <option key={n} value={n} className="bg-[#0D141F]">
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Exact OSM Scout Output Card */}
        <section
          data-testid="scout-output-card"
          className="flex flex-col justify-between rounded-2xl border border-emerald-500/40 bg-[#0E1722] p-5 shadow-[0_0_24px_rgba(16,185,129,0.08)]"
        >
          <div>
            <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-3.5">
              <div className="flex items-center gap-2">
                <Compass className="h-4 w-4 text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-100">
                  Filtros Exatos para o Olheiro
                </h3>
              </div>

              <button
                type="button"
                onClick={() => void handleCopy()}
                data-testid="copy-scout-filters"
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/12 px-2.5 py-1 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copiar
                  </>
                )}
              </button>
            </div>

            <dl className="mt-4 space-y-2 text-xs">
              {[
                {
                  label: "Posição",
                  value: `${filterCard.positionLabel} (${criteria.position})`,
                },
                { label: "Estilo Específico", value: filterCard.style },
                { label: "Qualidade", value: filterCard.quality },
                { label: "Idade", value: filterCard.ageLabel },
                { label: "Liga", value: filterCard.league },
                { label: "Nacionalidade", value: filterCard.nationality },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-800/90 bg-[#090F17] px-3 py-2"
                >
                  <dt className="text-slate-400">{row.label}</dt>
                  <dd className="font-mono-tabular font-bold text-slate-100">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
              <span className="block text-[10px] font-semibold tracking-wider text-emerald-300 uppercase">
                Valor de Mercado Estimado
              </span>
              <p
                data-testid="scout-estimated-value"
                className="mt-1 font-mono-tabular text-lg font-extrabold text-emerald-300"
              >
                {filterCard.estimatedMinM.toFixed(1)}M€ –{" "}
                {filterCard.estimatedMaxM.toFixed(1)}M€
              </p>
            </div>
          </div>

          <p className="mt-4 border-t border-slate-800/80 pt-3 text-xs leading-relaxed text-slate-400">
            <strong className="text-slate-200">Nota OSM: </strong>
            {filterCard.tip}
          </p>
        </section>
      </div>
    </div>
  );
}
