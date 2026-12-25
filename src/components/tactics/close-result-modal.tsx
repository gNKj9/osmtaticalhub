"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, X } from "lucide-react";
import type { MatchLogDTO } from "@/lib/match-validation";

interface CloseResultModalProps {
  match: MatchLogDTO | null;
  onClose: () => void;
  onSaved: (match: MatchLogDTO) => void;
}

export function CloseResultModal({
  match,
  onClose,
  onSaved,
}: CloseResultModalProps) {
  const [goalsFor, setGoalsFor] = useState("2");
  const [goalsAgainst, setGoalsAgainst] = useState("0");
  const [shotsFor, setShotsFor] = useState("");
  const [shotsAgainst, setShotsAgainst] = useState("");
  const [shotAccuracyFor, setShotAccuracyFor] = useState("");
  const [possessionFor, setPossessionFor] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!match) return;
    setError(null);
    setGoalsFor(match.goalsFor !== null ? String(match.goalsFor) : "2");
    setGoalsAgainst(
      match.goalsAgainst !== null ? String(match.goalsAgainst) : "0"
    );
    setShotsFor(match.shotsFor !== null ? String(match.shotsFor) : "");
    setShotsAgainst(
      match.shotsAgainst !== null ? String(match.shotsAgainst) : ""
    );
    setShotAccuracyFor(
      match.shotAccuracyFor != null ? String(match.shotAccuracyFor) : ""
    );
    setPossessionFor(
      match.possessionFor !== null ? String(match.possessionFor) : ""
    );
    setNotes(match.notes ?? "");
  }, [match]);

  if (!match) return null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!match) return;
    setError(null);

    try {
      setSubmitting(true);
      const res = await fetch(`/api/matches/${match.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "COMPLETED",
          goalsFor: Number(goalsFor),
          goalsAgainst: Number(goalsAgainst),
          shotsFor: shotsFor.trim() !== "" ? Number(shotsFor) : null,
          shotsAgainst:
            shotsAgainst.trim() !== "" ? Number(shotsAgainst) : null,
          shotAccuracyFor:
            shotAccuracyFor.trim() !== "" ? Number(shotAccuracyFor) : null,
          possessionFor:
            possessionFor.trim() !== "" ? Number(possessionFor) : null,
          notes: notes.trim() || null,
        }),
      });

      const body = (await res.json().catch(() => ({}))) as {
        match?: MatchLogDTO;
        error?: string;
      };

      if (!res.ok || !body.match) {
        throw new Error(body.error ?? "Erro ao fechar o resultado.");
      }

      onSaved(body.match);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao fechar o resultado."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="close-result-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="osm-card w-full max-w-md rounded-b-none p-5 sm:rounded-xl sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/12 text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="close-result-modal-title"
                className="text-base font-bold text-slate-100"
              >
                {match.status === "PENDING"
                  ? "Fechar Resultado"
                  : "Editar Resultado"}
              </h2>
              <p className="text-xs text-slate-400">
                {match.slot?.clubName ?? match.clubNameSnapshot ?? "Clube"} vs{" "}
                {match.opponentName} (
                {match.usedFormation} vs {match.opponentFormation})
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="close-goalsFor"
                className="block text-xs font-medium text-slate-300"
              >
                Golos Marcados
              </label>
              <input
                id="close-goalsFor"
                name="goalsFor"
                type="number"
                min="0"
                max="30"
                required
                value={goalsFor}
                onChange={(e) => setGoalsFor(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3.5 py-2.5 font-mono-tabular text-lg font-bold text-emerald-400 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="close-goalsAgainst"
                className="block text-xs font-medium text-slate-300"
              >
                Golos Sofridos
              </label>
              <input
                id="close-goalsAgainst"
                name="goalsAgainst"
                type="number"
                min="0"
                max="30"
                required
                value={goalsAgainst}
                onChange={(e) => setGoalsAgainst(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3.5 py-2.5 font-mono-tabular text-lg font-bold text-rose-300 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div>
              <label
                htmlFor="close-shotsFor"
                className="block text-[11px] font-medium text-slate-400"
              >
                Remates F
              </label>
              <input
                id="close-shotsFor"
                name="shotsFor"
                type="number"
                min="0"
                max="60"
                placeholder="14"
                value={shotsFor}
                onChange={(e) => setShotsFor(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3 py-2 font-mono-tabular text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="close-shotsAgainst"
                className="block text-[11px] font-medium text-slate-400"
              >
                Remates C
              </label>
              <input
                id="close-shotsAgainst"
                name="shotsAgainst"
                type="number"
                min="0"
                max="60"
                placeholder="6"
                value={shotsAgainst}
                onChange={(e) => setShotsAgainst(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3 py-2 font-mono-tabular text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="close-accuracy"
                className="block text-[11px] font-medium text-slate-400"
              >
                Precisão (%)
              </label>
              <input
                id="close-accuracy"
                name="shotAccuracyFor"
                type="number"
                min="0"
                max="100"
                placeholder="22"
                value={shotAccuracyFor}
                onChange={(e) => setShotAccuracyFor(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3 py-2 font-mono-tabular text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="close-possession"
                className="block text-[11px] font-medium text-slate-400"
              >
                Posse (%)
              </label>
              <input
                id="close-possession"
                name="possessionFor"
                type="number"
                min="0"
                max="100"
                placeholder="56"
                value={possessionFor}
                onChange={(e) => setPossessionFor(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3 py-2 font-mono-tabular text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="close-notes"
              className="block text-xs font-medium text-slate-300"
            >
              Notas Pós-Jogo (opcional)
            </label>
            <textarea
              id="close-notes"
              rows={2}
              placeholder="ex: Dominámos posse mas sofremos num contra-ataque..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>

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
              data-testid="confirm-close-result"
              className="osm-pill-green rounded-xl px-4 py-2 font-display text-sm font-extrabold tracking-wider uppercase transition disabled:opacity-50"
            >
              {submitting ? "A guardar..." : "Confirmar Resultado"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
