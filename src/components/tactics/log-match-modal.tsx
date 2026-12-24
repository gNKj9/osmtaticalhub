"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { CalendarPlus, CheckCircle2, Clock, Flame, X } from "lucide-react";
import type { SlotDTO } from "@/lib/slot-validation";
import type {
  MatchLogDTO,
  MatchStatus,
  SourcePreset,
} from "@/lib/match-validation";
import type { TacticalInput, TacticSetup } from "@/lib/tactics-types";

export interface MatchDraft {
  input: TacticalInput;
  setup: TacticSetup;
  sourcePreset: SourcePreset;
}

interface LogMatchModalProps {
  open: boolean;
  draft: MatchDraft | null;
  slots: SlotDTO[];
  activeSlot: SlotDTO | null;
  onClose: () => void;
  onSaved: (match: MatchLogDTO) => void;
}

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const PRESET_LABEL: Record<SourcePreset, string> = {
  principal: "Principal",
  conservadora: "Conservadora",
  ofensiva: "Ofensiva",
  manual: "Manual",
};

export function LogMatchModal({
  open,
  draft,
  slots,
  activeSlot,
  onClose,
  onSaved,
}: LogMatchModalProps) {
  const [slotId, setSlotId] = useState("");
  const [opponentName, setOpponentName] = useState("");
  const [matchDate, setMatchDate] = useState(getTodayDateString());
  const [usedCamp, setUsedCamp] = useState(false);
  const [isHumanOpponent, setIsHumanOpponent] = useState(true);
  const [status, setStatus] = useState<MatchStatus>("PENDING");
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
    if (!open) return;
    setError(null);
    setSlotId(activeSlot?.id ?? slots[0]?.id ?? "");
    setOpponentName("");
    setMatchDate(getTodayDateString());
    setUsedCamp(false);
    setIsHumanOpponent(true);
    setStatus("PENDING");
    setGoalsFor("2");
    setGoalsAgainst("0");
    setShotsFor("");
    setShotsAgainst("");
    setShotAccuracyFor("");
    setPossessionFor("");
    setNotes("");
  }, [open, activeSlot, slots]);

  if (!open || !draft) return null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!draft) return;
    setError(null);

    if (!slotId) {
      setError("Cria primeiro um slot em /slots antes de registar jogos.");
      return;
    }

    const payload = {
      slotId,
      matchDate: new Date(`${matchDate}T12:00:00`).toISOString(),
      opponentName: opponentName.trim(),
      opponentFormation: draft.input.opponentFormation,
      opponentStyle: draft.input.opponentStyle,
      isHome: draft.input.venue === "Casa",
      stadiumLevel: draft.input.opponentStadiumLevel,
      strengthDiff: draft.input.squadStrength,
      refereeColor: draft.input.refereeSeverity,
      opponentCamp: draft.input.opponentTrainingCamp,
      isHumanOpponent,
      usedFormation: draft.setup.formation,
      usedStyle: draft.setup.playStyle,
      usedMarking: draft.setup.marking,
      usedOffside: draft.setup.offsideTrap,
      usedAggression: draft.setup.aggression,
      sliderPressing: draft.setup.sliders.pressing,
      sliderStyle: draft.setup.sliders.style,
      sliderTempo: draft.setup.sliders.tempo,
      usedCamp,
      sourcePreset: draft.sourcePreset,
      status,
      ...(status === "COMPLETED"
        ? {
            goalsFor: Number(goalsFor),
            goalsAgainst: Number(goalsAgainst),
            shotsFor: shotsFor.trim() !== "" ? Number(shotsFor) : null,
            shotsAgainst:
              shotsAgainst.trim() !== "" ? Number(shotsAgainst) : null,
            shotAccuracyFor:
              shotAccuracyFor.trim() !== "" ? Number(shotAccuracyFor) : null,
            possessionFor:
              possessionFor.trim() !== "" ? Number(possessionFor) : null,
          }
        : {}),
      notes: notes.trim() || null,
    };

    try {
      setSubmitting(true);
      const res = await fetch("/api/matches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = (await res.json().catch(() => ({}))) as {
        match?: MatchLogDTO;
        error?: string;
      };

      if (!res.ok || !body.match) {
        throw new Error(body.error ?? "Erro ao guardar o jogo.");
      }

      onSaved(body.match);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao guardar o jogo.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-match-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="osm-card max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-b-none p-5 sm:rounded-xl sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/12 text-emerald-400">
              <CalendarPlus className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="log-match-modal-title"
                className="text-base font-bold text-slate-100"
              >
                Agendar / Registar Jogo
              </h2>
              <p className="text-xs text-slate-400">
                Pré-preenchido com a tática{" "}
                <span className="font-semibold text-emerald-300">
                  {PRESET_LABEL[draft.sourcePreset]}
                </span>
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

        {/* Pre-filled Tactical Snapshot */}
        <div className="mt-4 rounded-xl border border-slate-800 bg-[#090F17] p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-tabular font-bold text-emerald-400">
              {draft.setup.formation} · {draft.setup.playStyle}
            </span>
            <span className="font-mono-tabular text-[11px] text-slate-400">
              P:{draft.setup.sliders.pressing} / E:{draft.setup.sliders.style} /
              T:{draft.setup.sliders.tempo}
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] text-slate-400">
            <span className="rounded bg-slate-800/80 px-2 py-0.5">
              vs {draft.input.opponentFormation} ({draft.input.opponentStyle})
            </span>
            <span className="rounded bg-slate-800/80 px-2 py-0.5">
              {draft.input.venue}
              {draft.input.venue === "Fora"
                ? ` · Estádio Nv.${draft.input.opponentStadiumLevel}`
                : ""}
            </span>
            <span className="rounded bg-slate-800/80 px-2 py-0.5">
              {draft.setup.aggression}
            </span>
            <span className="rounded bg-slate-800/80 px-2 py-0.5">
              {draft.setup.marking}
            </span>
          </div>
        </div>

        {slots.length === 0 ? (
          <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
            Precisas de ter pelo menos 1 slot criado para associar este jogo.{" "}
            <Link
              href="/slots"
              onClick={onClose}
              className="font-semibold text-emerald-300 underline"
            >
              Ir para Slots
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {error && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {error}
              </div>
            )}

            {/* Status mode toggle */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setStatus("PENDING")}
                data-testid="match-status-pending"
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                  status === "PENDING"
                    ? "border-amber-400 bg-amber-500/15 text-amber-200"
                    : "border-slate-800 bg-[#090F17] text-slate-400 hover:border-slate-700"
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                Guardar Pendente
              </button>
              <button
                type="button"
                onClick={() => setStatus("COMPLETED")}
                data-testid="match-status-completed"
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                  status === "COMPLETED"
                    ? "border-emerald-500 bg-emerald-500/15 text-emerald-200"
                    : "border-slate-800 bg-[#090F17] text-slate-400 hover:border-slate-700"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Já Concluído
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="log-slotId"
                  className="block text-xs font-medium text-slate-300"
                >
                  Clube (Slot)
                </label>
                <select
                  id="log-slotId"
                  value={slotId}
                  onChange={(e) => setSlotId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3 py-2.5 text-xs font-semibold text-slate-100 focus:border-emerald-500 focus:outline-none"
                >
                  {slots.map((slot) => (
                    <option key={slot.id} value={slot.id} className="bg-[#0D141F]">
                      S{slot.slotNumber} — {slot.clubName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="log-matchDate"
                  className="block text-xs font-medium text-slate-300"
                >
                  Data do Jogo
                </label>
                <input
                  id="log-matchDate"
                  type="date"
                  required
                  value={matchDate}
                  onChange={(e) => setMatchDate(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3 py-2 font-mono-tabular text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="log-opponentName"
                className="block text-xs font-medium text-slate-300"
              >
                Nome do Adversário
              </label>
              <input
                id="log-opponentName"
                name="opponentName"
                type="text"
                required
                placeholder="ex: FC Porto, Manchester City"
                value={opponentName}
                onChange={(e) => setOpponentName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#090D14] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {/* Own Training Camp & Human vs Bot toggles */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#090F17] px-3 py-2.5">
                <span className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <Flame
                    className={`h-4 w-4 ${
                      usedCamp ? "text-emerald-400" : "text-slate-500"
                    }`}
                  />
                  Meu Estágio
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={usedCamp}
                  onClick={() => setUsedCamp((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition ${
                    usedCamp
                      ? "border-emerald-400 bg-emerald-500"
                      : "border-slate-700 bg-slate-800"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-slate-950 transition-transform ${
                      usedCamp ? "translate-x-5" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#090F17] px-3 py-2.5">
                <span className="text-xs font-medium text-slate-300">
                  Rival: {isHumanOpponent ? "Humano" : "Bot / CPU"}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isHumanOpponent}
                  onClick={() => setIsHumanOpponent((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition ${
                    isHumanOpponent
                      ? "border-sky-400 bg-sky-500"
                      : "border-slate-700 bg-slate-800"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-slate-950 transition-transform ${
                      isHumanOpponent ? "translate-x-5" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Score & Stats if COMPLETED */}
            {status === "COMPLETED" && (
              <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5">
                <p className="text-[11px] font-semibold tracking-wider text-emerald-300 uppercase">
                  Resultado e Estatísticas
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="log-goalsFor"
                      className="block text-[11px] text-slate-300"
                    >
                      Golos Marcados
                    </label>
                    <input
                      id="log-goalsFor"
                      type="number"
                      min="0"
                      max="30"
                      required
                      value={goalsFor}
                      onChange={(e) => setGoalsFor(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090D14] px-3 py-2 font-mono-tabular text-sm font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="log-goalsAgainst"
                      className="block text-[11px] text-slate-300"
                    >
                      Golos Sofridos
                    </label>
                    <input
                      id="log-goalsAgainst"
                      type="number"
                      min="0"
                      max="30"
                      required
                      value={goalsAgainst}
                      onChange={(e) => setGoalsAgainst(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090D14] px-3 py-2 font-mono-tabular text-sm font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div>
                    <label
                      htmlFor="log-shotsFor"
                      className="block text-[11px] text-slate-400"
                    >
                      Remates F
                    </label>
                    <input
                      id="log-shotsFor"
                      type="number"
                      min="0"
                      max="60"
                      placeholder="—"
                      value={shotsFor}
                      onChange={(e) => setShotsFor(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090D14] px-2.5 py-1.5 font-mono-tabular text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="log-shotsAgainst"
                      className="block text-[11px] text-slate-400"
                    >
                      Remates C
                    </label>
                    <input
                      id="log-shotsAgainst"
                      type="number"
                      min="0"
                      max="60"
                      placeholder="—"
                      value={shotsAgainst}
                      onChange={(e) => setShotsAgainst(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090D14] px-2.5 py-1.5 font-mono-tabular text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="log-accuracy"
                      className="block text-[11px] text-slate-400"
                    >
                      Precisão (%)
                    </label>
                    <input
                      id="log-accuracy"
                      type="number"
                      min="0"
                      max="100"
                      placeholder="24"
                      value={shotAccuracyFor}
                      onChange={(e) => setShotAccuracyFor(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090D14] px-2.5 py-1.5 font-mono-tabular text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="log-possession"
                      className="block text-[11px] text-slate-400"
                    >
                      Posse (%)
                    </label>
                    <input
                      id="log-possession"
                      type="number"
                      min="0"
                      max="100"
                      placeholder="55"
                      value={possessionFor}
                      onChange={(e) => setPossessionFor(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090D14] px-2.5 py-1.5 font-mono-tabular text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="log-notes"
                className="block text-xs font-medium text-slate-300"
              >
                Notas Táticas (opcional)
              </label>
              <textarea
                id="log-notes"
                rows={2}
                placeholder="ex: Adversário trocou para 4-3-3B em cima da hora..."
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
                data-testid="submit-log-match"
                className="osm-pill-amber rounded-xl px-4 py-2 font-display text-sm font-extrabold tracking-wider uppercase transition disabled:opacity-50"
              >
                {submitting
                  ? "A guardar..."
                  : status === "PENDING"
                    ? "Guardar como Pendente"
                    : "Registar Jogo Concluído"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
