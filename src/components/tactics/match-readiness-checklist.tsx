"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Flag,
} from "lucide-react";
import {
  evaluateMatchReadiness,
  MATCH_READINESS_ITEMS,
  NATIONALITY_BONUS_ITEM,
  type OptionalBonusFieldKey,
  type ReadinessFieldKey,
} from "@/lib/match-readiness";
import type { MatchLogDTO } from "@/lib/match-validation";

interface MatchReadinessChecklistProps {
  match: MatchLogDTO;
  simulationTime?: string | null;
  now?: Date;
  compact?: boolean;
  onUpdated: (updated: MatchLogDTO) => void;
}

export function MatchReadinessChecklist({
  match,
  simulationTime,
  now,
  compact = false,
  onUpdated,
}: MatchReadinessChecklistProps) {
  const [busyKey, setBusyKey] = useState<
    ReadinessFieldKey | OptionalBonusFieldKey | null
  >(null);
  const [error, setError] = useState<string | null>(null);

  const readiness = evaluateMatchReadiness(match, simulationTime, now);

  async function toggleItem(key: ReadinessFieldKey | OptionalBonusFieldKey) {
    const nextValue = !(match[key] === true);
    setError(null);
    setBusyKey(key);

    // Optimistic update
    const optimistic: MatchLogDTO = {
      ...match,
      [key]: nextValue,
    };
    onUpdated(optimistic);

    try {
      const res = await fetch(`/api/matches/${match.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [key]: nextValue }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        match?: MatchLogDTO;
        error?: string;
      };
      if (!res.ok || !body.match) {
        onUpdated(match);
        setError(body.error ?? "Erro ao guardar checklist.");
        return;
      }
      onUpdated(body.match);
    } catch {
      onUpdated(match);
      setError("Falha de rede ao guardar checklist.");
    } finally {
      setBusyKey(null);
    }
  }

  const containerTone = readiness.isReady
    ? "border-[#4CC827]/50 bg-[#4CC827]/10"
    : readiness.isUrgentWindow
      ? "border-[#FFB020]/85 bg-gradient-to-r from-[#FFB020]/15 via-rose-950/35 to-[#062338]/90 ring-1 ring-[#FFB020]/60"
      : "border-[#3589B8]/40 bg-[#051B2D]/75";

  return (
    <div
      data-testid={
        compact ? "hero-readiness-checklist" : "match-readiness-checklist"
      }
      className={`rounded-xl border p-3 transition ${containerTone}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {readiness.isUrgentWindow ? (
            <AlertTriangle className="h-4 w-4 shrink-0 animate-pulse text-[#FFB020]" />
          ) : (
            <ClipboardCheck
              className={`h-4 w-4 shrink-0 ${
                readiness.isReady ? "text-[#4CC827]" : "text-[#F5B82E]"
              }`}
            />
          )}
          <span className="font-display text-xs font-extrabold tracking-wider text-white uppercase">
            Checklist Pré-Jogo · vs {match.opponentName}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {readiness.isUrgentWindow && (
            <span
              data-testid="readiness-urgent-badge"
              className="osm-pill-amber animate-pulse rounded-full px-2.5 py-0.5 font-display text-[10px] font-extrabold tracking-wider uppercase"
            >
              Urgente &lt; 2h30
            </span>
          )}
          <span
            data-testid="readiness-progress-badge"
            className={`rounded-full px-2.5 py-0.5 font-display text-[11px] font-extrabold tracking-wider font-mono-tabular uppercase ${
              readiness.isReady
                ? "osm-pill-green"
                : readiness.isUrgentWindow
                  ? "border border-rose-400/70 bg-rose-600/80 text-white"
                  : "border border-[#3589B8]/45 bg-[#062338] text-[#F5B82E]"
            }`}
          >
            {readiness.isReady
              ? "PRONTO 4/4"
              : `${readiness.completedCount}/${readiness.totalCount} PRONTOS`}
          </span>
        </div>
      </div>

      <div
        className={`mt-2.5 grid gap-1.5 ${
          compact
            ? "grid-cols-2 lg:grid-cols-4"
            : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
        }`}
      >
        {MATCH_READINESS_ITEMS.map((item) => {
          const checked = match[item.key] === true;
          const isBusy = busyKey === item.key;

          return (
            <button
              key={item.key}
              type="button"
              disabled={isBusy}
              title={item.hint}
              aria-pressed={checked}
              data-testid={`readiness-toggle-${item.key}`}
              onClick={() => void toggleItem(item.key)}
              className={`flex min-w-0 items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition disabled:opacity-60 ${
                checked
                  ? "border-[#4CC827]/60 bg-[#4CC827]/15 text-[#B6FBA0]"
                  : readiness.isUrgentWindow
                    ? "border-[#FFB020]/50 bg-[#051828]/85 text-amber-100 hover:border-[#FFB020]"
                    : "border-[#3589B8]/35 bg-[#062338]/85 text-sky-100/85 hover:border-[#20B0FA]"
              }`}
            >
              {checked ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4CC827]" />
              ) : (
                <Circle
                  className={`h-4 w-4 shrink-0 ${
                    readiness.isUrgentWindow
                      ? "text-[#FFB020]"
                      : "text-sky-300/60"
                  }`}
                />
              )}
              <span className="truncate">
                {compact ? item.shortLabel : item.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Optional Nationality Bonus (6+) Pill — Never penalizes the 4 required checks */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#3589B8]/25 pt-2">
        <button
          type="button"
          disabled={busyKey === NATIONALITY_BONUS_ITEM.key}
          title={NATIONALITY_BONUS_ITEM.hint}
          aria-pressed={readiness.hasNationalityBonus}
          data-testid="readiness-toggle-prepNationalityBonus"
          onClick={() => void toggleItem(NATIONALITY_BONUS_ITEM.key)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-display text-[11px] font-extrabold tracking-wider uppercase transition disabled:opacity-60 ${
            readiness.hasNationalityBonus
              ? "border-[#F5B82E]/75 bg-[#F5B82E]/20 text-[#FFE17D]"
              : "border-[#3589B8]/35 bg-[#062338]/75 text-sky-200/80 hover:border-[#F5B82E]/60 hover:text-white"
          }`}
        >
          <Flag className="h-3 w-3 shrink-0" />
          <span>
            {readiness.hasNationalityBonus
              ? `+ ${NATIONALITY_BONUS_ITEM.shortLabel} Ativo`
              : `+ ${NATIONALITY_BONUS_ITEM.shortLabel} (Opcional)`}
          </span>
        </button>
        <span className="text-[10px] text-sky-200/70">
          6+ titulares mesma nacionalidade · bónus extra sem penalizar 4/4
        </span>
      </div>

      {error && (
        <p className="mt-2 text-[11px] font-medium text-rose-300">{error}</p>
      )}
    </div>
  );
}
