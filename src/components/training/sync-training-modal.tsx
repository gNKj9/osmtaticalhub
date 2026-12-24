"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Clock, Dumbbell, X } from "lucide-react";
import {
  TRAINING_SECTOR_LABELS,
  type TrainingSessionSector,
} from "@/lib/training-engine";
import type {
  TrainingQueuePlayerDTO,
  TrainingSessionDTO,
} from "@/lib/training-validation";

export interface SyncModalContext {
  mode: "start" | "sync-existing";
  slotId: string;
  clubName: string;
  sector: TrainingSessionSector;
  durationMinutes: number;
  existingSession?: TrainingSessionDTO | null;
  queueCandidates?: TrainingQueuePlayerDTO[];
  defaultSyncTimer?: boolean;
}

interface SyncTrainingModalProps {
  context: SyncModalContext | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export function SyncTrainingModal({
  context,
  onClose,
  onSaved,
}: SyncTrainingModalProps) {
  const [playerName, setPlayerName] = useState("");
  const [playerAge, setPlayerAge] = useState("20");
  const [overall, setOverall] = useState("80");
  const [isStarter, setIsStarter] = useState(false);
  const [progressPct, setProgressPct] = useState("");
  const [useCustomRemaining, setUseCustomRemaining] = useState(false);
  const [remHours, setRemHours] = useState("1");
  const [remMinutes, setRemMinutes] = useState("30");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!context) return;
    setError(null);

    if (context.mode === "sync-existing" && context.existingSession) {
      setPlayerName(context.existingSession.playerName);
      setPlayerAge(String(context.existingSession.playerAge));
      setOverall(String(context.existingSession.overall));
      setIsStarter(context.existingSession.isStarter);
      setProgressPct(
        context.existingSession.progressPct != null
          ? String(context.existingSession.progressPct)
          : ""
      );
      setUseCustomRemaining(true);
      const msLeft = Math.max(
        60_000,
        new Date(context.existingSession.endsAt).getTime() - Date.now()
      );
      const totalMins = Math.max(1, Math.round(msLeft / 60_000));
      setRemHours(String(Math.floor(totalMins / 60)));
      setRemMinutes(String(totalMins % 60));
    } else {
      const firstCandidate = context.queueCandidates?.[0];
      setPlayerName(firstCandidate?.playerName ?? "");
      setPlayerAge(String(firstCandidate?.playerAge ?? 20));
      setOverall(String(firstCandidate?.overall ?? 80));
      setIsStarter(firstCandidate?.isStarter ?? false);
      setProgressPct("");
      setUseCustomRemaining(Boolean(context.defaultSyncTimer));
      const half = Math.max(30, Math.floor(context.durationMinutes / 2));
      setRemHours(String(Math.floor(half / 60)));
      setRemMinutes(String(half % 60));
    }
  }, [context]);

  if (!context) return null;

  const maxHours = Math.floor(context.durationMinutes / 60);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!context) return;
    setError(null);

    const totalRemainingMinutes =
      (Number(remHours) || 0) * 60 + (Number(remMinutes) || 0);

    if (
      (context.mode === "sync-existing" || useCustomRemaining) &&
      (totalRemainingMinutes < 1 ||
        totalRemainingMinutes > context.durationMinutes)
    ) {
      setError(
        `O tempo restante deve estar entre 1 min e ${maxHours}h 00m (${context.durationMinutes} min).`
      );
      return;
    }

    const parsedProgress =
      progressPct.trim() === "" ? null : Number(progressPct.trim());
    if (
      parsedProgress !== null &&
      (!Number.isInteger(parsedProgress) ||
        parsedProgress < 0 ||
        parsedProgress > 99)
    ) {
      setError("A progressão (%) deve ser um inteiro entre 0 e 99.");
      return;
    }

    try {
      setSubmitting(true);
      if (context.mode === "sync-existing" && context.existingSession) {
        const res = await fetch(
          `/api/trainings/${context.existingSession.id}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              remainingMinutes: totalRemainingMinutes,
              progressPct: parsedProgress,
            }),
          }
        );
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          throw new Error(body.error ?? "Erro ao sincronizar o tempo.");
        }
      } else {
        const res = await fetch("/api/trainings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            slotId: context.slotId,
            sector: context.sector,
            playerName: playerName.trim(),
            playerAge: Number(playerAge),
            overall: Number(overall),
            isStarter,
            ...(parsedProgress !== null ? { progressPct: parsedProgress } : {}),
            durationMinutes: context.durationMinutes,
            ...(useCustomRemaining
              ? { remainingMinutes: totalRemainingMinutes }
              : {}),
          }),
        });
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          throw new Error(body.error ?? "Erro ao iniciar o treino.");
        }
      }

      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-training-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="osm-card max-h-[92vh] w-full max-w-md overflow-y-auto rounded-b-none p-5 sm:rounded-xl sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/12 text-emerald-400">
              {context.mode === "sync-existing" ? (
                <Clock className="h-4 w-4" />
              ) : (
                <Dumbbell className="h-4 w-4" />
              )}
            </span>
            <div>
              <h2
                id="sync-training-modal-title"
                className="text-base font-bold text-slate-100"
              >
                {context.mode === "sync-existing"
                  ? `Sincronizar Tempo — ${TRAINING_SECTOR_LABELS[context.sector]}`
                  : `Iniciar Treino — ${TRAINING_SECTOR_LABELS[context.sector]}`}
              </h2>
              <p className="text-xs text-slate-400">
                {context.clubName} · Ciclo de {maxHours}h
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          {context.mode === "start" && (
            <>
              {context.queueCandidates &&
                context.queueCandidates.length > 0 && (
                  <div>
                    <span className="block text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                      Escolher da Fila ({context.sector})
                    </span>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {context.queueCandidates.map((cand) => (
                        <button
                          key={cand.id}
                          type="button"
                          onClick={() => {
                            setPlayerName(cand.playerName);
                            setPlayerAge(String(cand.playerAge));
                            setOverall(String(cand.overall));
                            setIsStarter(cand.isStarter);
                          }}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                            playerName === cand.playerName
                              ? "border-emerald-500 bg-emerald-500/15 text-emerald-200"
                              : "border-slate-800 bg-[#090F17] text-slate-300 hover:border-slate-700"
                          }`}
                        >
                          {cand.playerName} ({cand.playerAge}a)
                        </button>
                      ))}
                    </div>
                  </div>
                )}

              <div>
                <label
                  htmlFor="train-playerName"
                  className="block text-xs font-medium text-slate-300"
                >
                  Nome do Jogador
                </label>
                <input
                  id="train-playerName"
                  type="text"
                  required
                  placeholder="ex: Saka, Lamine Yamal"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label
                    htmlFor="train-age"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Idade
                  </label>
                  <input
                    id="train-age"
                    type="number"
                    min="15"
                    max="45"
                    required
                    value={playerAge}
                    onChange={(e) => setPlayerAge(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3 py-2 font-mono-tabular text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="train-ovr"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Overall
                  </label>
                  <input
                    id="train-ovr"
                    type="number"
                    min="40"
                    max="140"
                    required
                    value={overall}
                    onChange={(e) => setOverall(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3 py-2 font-mono-tabular text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="train-progress"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Progresso %
                  </label>
                  <input
                    id="train-progress"
                    type="number"
                    min="0"
                    max="99"
                    placeholder="ex: 85"
                    value={progressPct}
                    onChange={(e) => setProgressPct(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3 py-2 font-mono-tabular text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#090F17] px-3.5 py-2.5 text-xs">
                <span className="text-slate-300">É Titular do Onze Base?</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isStarter}
                  onClick={() => setIsStarter((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition ${
                    isStarter
                      ? "border-amber-400 bg-amber-500"
                      : "border-slate-700 bg-slate-800"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-slate-950 transition-transform ${
                      isStarter ? "translate-x-5" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#090F17] px-3.5 py-2.5 text-xs">
                <span className="text-slate-300">
                  Já iniciou no OSM? (Sincronizar tempo)
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={useCustomRemaining}
                  onClick={() => setUseCustomRemaining((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition ${
                    useCustomRemaining
                      ? "border-emerald-400 bg-emerald-500"
                      : "border-slate-700 bg-slate-800"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-slate-950 transition-transform ${
                      useCustomRemaining ? "translate-x-5" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            </>
          )}

          {context.mode === "sync-existing" && (
            <div>
              <label
                htmlFor="sync-progress"
                className="block text-xs font-medium text-slate-300"
              >
                Progressão atual rumo ao próximo +1 (%, opcional)
              </label>
              <input
                id="sync-progress"
                type="number"
                min="0"
                max="99"
                placeholder="ex: 85"
                value={progressPct}
                onChange={(e) => setProgressPct(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3 py-2 font-mono-tabular text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          )}

          {(context.mode === "sync-existing" || useCustomRemaining) && (
            <div className="space-y-2 rounded-xl border border-sky-500/30 bg-sky-500/5 p-3.5">
              <p className="text-xs font-semibold text-sky-300">
                Tempo Restante no Jogo (OSM)
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="sync-hours"
                    className="block text-[11px] text-slate-400"
                  >
                    Horas (0–{maxHours})
                  </label>
                  <input
                    id="sync-hours"
                    name="remHours"
                    type="number"
                    min="0"
                    max={maxHours}
                    required
                    value={remHours}
                    onChange={(e) => setRemHours(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090D14] px-3 py-2 font-mono-tabular text-sm font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sync-minutes"
                    className="block text-[11px] text-slate-400"
                  >
                    Minutos (0–59)
                  </label>
                  <input
                    id="sync-minutes"
                    name="remMinutes"
                    type="number"
                    min="0"
                    max="59"
                    required
                    value={remMinutes}
                    onChange={(e) => setRemMinutes(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090D14] px-3 py-2 font-mono-tabular text-sm font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              data-testid="confirm-sync-training"
              className="osm-pill-amber rounded-xl px-4 py-2 font-display text-sm font-extrabold tracking-wider uppercase transition disabled:opacity-50"
            >
              {submitting
                ? "A guardar..."
                : context.mode === "sync-existing"
                  ? "Sincronizar Temporizador"
                  : "Iniciar Treino"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
