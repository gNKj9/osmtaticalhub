"use client";

import { useEffect, useMemo, useState } from "react";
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

function getPresetCardTheme(presetId: string): string {
  switch (presetId) {
    case "estrelas-85":
      return "from-[#5A21A8]/90 via-[#3B1778]/92 to-[#1B0D44]/95 border-[#C084FC]/60";
    case "jovens-flipping":
      return "from-[#12558C]/90 via-[#0C3C6B]/92 to-[#072446]/95 border-[#38C4FF]/60";
    case "laterais-ofensivos":
      return "from-[#1D4ED8]/85 via-[#173A9E]/92 to-[#0D215E]/95 border-[#60A5FA]/60";
    case "gr-jovem":
      return "from-[#0E5E6F]/90 via-[#094252]/92 to-[#052430]/95 border-[#2DD4BF]/55";
    case "titulares-80-84":
      return "from-[#1E40AF]/88 via-[#172F7E]/92 to-[#0C1B4C]/95 border-[#93C5FD]/55";
    default:
      return "from-[#2E387E]/90 via-[#1E2559]/92 to-[#101538]/95 border-[#818CF8]/55";
  }
}

interface ScoutBuilderViewProps {
  initialCriteria?: ScoutCriteria | null;
  initialTip?: string | null;
}

export function ScoutBuilderView({
  initialCriteria = null,
  initialTip = null,
}: ScoutBuilderViewProps) {
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(
    initialCriteria ? null : INITIAL_PRESET?.id ?? null
  );
  const [criteria, setCriteria] = useState<ScoutCriteria>(
    initialCriteria ??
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
    initialCriteria ? initialTip ?? undefined : INITIAL_PRESET?.tip
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!initialCriteria) return;
    setSelectedPresetId(null);
    setCriteria({ ...initialCriteria });
    setCustomTip(initialTip ?? undefined);
  }, [initialCriteria, initialTip]);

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
      // Clipboard may be unavailable
    }
  }

  return (
    <div className="space-y-5" data-testid="scout-builder-view">
      {/* Player-Card Style Quick Presets */}
      <section className="osm-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#F5B82E]" />
            <h3 className="osm-card-gold-title text-base">
              Presets Rápidos do Olheiro
            </h3>
          </div>
          <code className="osm-card-inset rounded px-2 py-0.5 font-mono-tabular text-[10px] text-sky-200">
            src/data/scout-presets.json
          </code>
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SCOUT_CATALOG.presets.map((preset) => {
            const active = selectedPresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`scout-preset-${preset.id}`}
                onClick={() => applyPreset(preset)}
                className={`relative flex flex-col items-start overflow-hidden rounded-xl border bg-gradient-to-b p-4 text-left shadow-lg transition hover:-translate-y-0.5 ${getPresetCardTheme(
                  preset.id
                )} ${active ? "ring-2 ring-[#F5B82E]" : ""}`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="font-display text-lg font-extrabold tracking-wide text-white uppercase">
                    {preset.name}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 font-display text-[10px] font-extrabold tracking-wider uppercase ${
                      active
                        ? "osm-pill-amber"
                        : "bg-black/40 text-[#FFE17D] border border-[#F5B82E]/40"
                    }`}
                  >
                    {preset.badge}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap gap-1 font-mono-tabular text-[10px] font-bold text-white/90">
                  <span className="rounded bg-black/35 px-1.5 py-0.5">
                    {preset.criteria.position}
                  </span>
                  <span className="rounded bg-black/35 px-1.5 py-0.5">
                    {preset.criteria.quality}
                  </span>
                  <span className="rounded bg-black/35 px-1.5 py-0.5">
                    {preset.criteria.age}
                  </span>
                </div>

                <p className="mt-2 text-[11px] leading-relaxed text-sky-100/85">
                  {preset.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Manual Filters + Live Scout Output Card */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_420px]">
        <section className="osm-card space-y-4 p-4 sm:p-5">
          <h3 className="osm-card-gold-title text-base">
            Refinar Filtros Manualmente
          </h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="scout-position"
                className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase"
              >
                Posição
              </label>
              <select
                id="scout-position"
                value={criteria.position}
                onChange={(e) =>
                  updateField("position", e.target.value as ScoutPositionCode)
                }
                className="osm-input mt-1.5 w-full rounded-xl px-3 py-2.5 text-xs font-bold"
              >
                {SCOUT_CATALOG.positions.map((pos) => (
                  <option
                    key={pos.code}
                    value={pos.code}
                    className="bg-[#062338]"
                  >
                    {pos.label} ({pos.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="scout-style"
                className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase"
              >
                Estilo Específico
              </label>
              <select
                id="scout-style"
                value={criteria.style}
                onChange={(e) => updateField("style", e.target.value)}
                className="osm-input mt-1.5 w-full rounded-xl px-3 py-2.5 text-xs font-bold"
              >
                {availableStyles.map((st) => (
                  <option key={st} value={st} className="bg-[#062338]">
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase">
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
                      className={`rounded-xl py-2 font-display text-sm font-extrabold font-mono-tabular transition ${
                        selected
                          ? "osm-pill-amber"
                          : "osm-card-inset text-sky-100/80 hover:border-[#20B0FA]"
                      }`}
                    >
                      {q.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase">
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
                      className={`rounded-xl py-2 font-display text-sm font-extrabold font-mono-tabular transition ${
                        selected
                          ? "osm-pill-cyan"
                          : "osm-card-inset text-sky-100/80 hover:border-[#20B0FA]"
                      }`}
                    >
                      {a.id}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="scout-league"
                className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase"
              >
                Liga
              </label>
              <select
                id="scout-league"
                value={criteria.league}
                onChange={(e) => updateField("league", e.target.value)}
                className="osm-input mt-1.5 w-full rounded-xl px-3 py-2.5 text-xs font-bold"
              >
                {SCOUT_CATALOG.leagues.map((l) => (
                  <option key={l} value={l} className="bg-[#062338]">
                    {l}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="scout-nationality"
                className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase"
              >
                Nacionalidade
              </label>
              <select
                id="scout-nationality"
                value={criteria.nationality}
                onChange={(e) => updateField("nationality", e.target.value)}
                className="osm-input mt-1.5 w-full rounded-xl px-3 py-2.5 text-xs font-bold"
              >
                {SCOUT_CATALOG.nationalities.map((n) => (
                  <option key={n} value={n} className="bg-[#062338]">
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
          className="osm-card flex flex-col justify-between p-5 ring-1 ring-[#F5B82E]/60"
        >
          <div>
            <div className="flex items-center justify-between gap-2 border-b border-[#3589B8]/35 pb-3.5">
              <div className="flex items-center gap-2">
                <Compass className="h-4 w-4 text-[#F5B82E]" />
                <h3 className="osm-card-gold-title text-base">
                  Filtros Exatos para o Olheiro
                </h3>
              </div>

              <button
                type="button"
                onClick={() => void handleCopy()}
                data-testid="copy-scout-filters"
                className="osm-pill-cyan inline-flex items-center gap-1.5 rounded-lg px-3 py-1 font-display text-xs font-extrabold tracking-wider uppercase"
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
                  className="osm-card-inset flex items-center justify-between gap-3 rounded-lg px-3 py-2"
                >
                  <dt className="text-sky-200/80">{row.label}</dt>
                  <dd className="font-display text-sm font-extrabold tracking-wide text-white uppercase">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-4 rounded-xl border border-[#F5B82E]/45 bg-[#F5B82E]/12 p-3">
              <span className="block font-display text-[11px] font-bold tracking-wider text-[#F5B82E] uppercase">
                Valor de Mercado Estimado
              </span>
              <p
                data-testid="scout-estimated-value"
                className="mt-1 font-display text-2xl font-extrabold text-white font-mono-tabular"
              >
                {filterCard.estimatedMinM.toFixed(1)}M€ –{" "}
                {filterCard.estimatedMaxM.toFixed(1)}M€
              </p>
            </div>
          </div>

          <p className="mt-4 border-t border-[#3589B8]/30 pt-3 text-xs leading-relaxed text-sky-100/80">
            <strong className="text-[#F5B82E]">Nota OSM: </strong>
            {filterCard.tip}
          </p>
        </section>
      </div>
    </div>
  );
}
