"use client";

import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import {
  CheckCircle2,
  FileJson,
  Upload,
  X,
} from "lucide-react";
import type { SlotDTO } from "@/lib/slot-validation";
import { parseOsmSnapshot } from "@/lib/snapshot-importer";

export interface SnapshotImportSummary {
  slotNumber: number;
  clubName: string;
  queueCount: number;
  trainingsCount: number;
  transfersCount: number;
  nextMatchScheduled: boolean;
  nextMatchOpponent: string | null;
}

interface ImportSnapshotModalProps {
  open: boolean;
  slots: SlotDTO[];
  activeSlot: SlotDTO | null;
  onClose: () => void;
  onImported: (summary: SnapshotImportSummary) => Promise<void>;
}

export function ImportSnapshotModal({
  open,
  slots,
  activeSlot,
  onClose,
  onImported,
}: ImportSnapshotModalProps) {
  const [targetSlotId, setTargetSlotId] = useState<string>("auto");
  const [jsonText, setJsonText] = useState("");
  const [importSlot, setImportSlot] = useState(true);
  const [importQueue, setImportQueue] = useState(true);
  const [importTrainings, setImportTrainings] = useState(true);
  const [importTransfers, setImportTransfers] = useState(true);
  const [importNextMatch, setImportNextMatch] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const preview = useMemo(() => {
    const trimmed = jsonText.trim();
    if (!trimmed) return null;
    try {
      const parsedJson: unknown = JSON.parse(trimmed);
      return parseOsmSnapshot(parsedJson);
    } catch {
      return {
        ok: false as const,
        error: "JSON mal formatado. Verifica se copiaste o ficheiro completo.",
      };
    }
  }, [jsonText]);

  if (!open) return null;

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setJsonText(reader.result);
      }
    };
    reader.onerror = () => {
      setError("Não foi possível ler o ficheiro JSON selecionado.");
    };
    reader.readAsText(file);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!preview || !preview.ok) {
      setError(
        preview && !preview.ok
          ? preview.error
          : "Carrega um ficheiro .json ou cola o snapshot antes de importar."
      );
      return;
    }

    let rawSnapshot: unknown;
    try {
      rawSnapshot = JSON.parse(jsonText.trim());
    } catch {
      setError("JSON inválido.");
      return;
    }

    try {
      setSubmitting(true);
      const resolvedSlotId =
        targetSlotId === "auto"
          ? undefined
          : targetSlotId === "active"
            ? activeSlot?.id
            : targetSlotId;

      const res = await fetch("/api/import/snapshot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(resolvedSlotId ? { slotId: resolvedSlotId } : {}),
          snapshot: rawSnapshot,
          options: {
            importSlot,
            importQueue,
            importTrainings,
            importTransfers,
            importNextMatch,
          },
        }),
      });

      const body = (await res.json().catch(() => ({}))) as {
        summary?: SnapshotImportSummary;
        error?: string;
      };

      if (!res.ok || !body.summary) {
        throw new Error(body.error ?? "Erro ao importar snapshot JSON.");
      }

      await onImported(body.summary);
      setJsonText("");
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao importar snapshot."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-snapshot-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="osm-card max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-b-none p-5 sm:rounded-xl sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-[#3589B8]/35 pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#20B0FA]/50 bg-[#20B0FA]/15 text-[#38C4FF]">
              <FileJson className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="import-snapshot-title"
                className="osm-card-gold-title text-xl"
              >
                Importar Snapshot JSON
              </h2>
              <p className="text-xs text-sky-200/75">
                Carrega um ficheiro de snapshot local (ex.:{" "}
                <code className="text-[#38C4FF]">snapshot-cagliari.json</code>)
                em 1 clique.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de importação"
            className="rounded-lg p-1.5 text-sky-200 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-400/50 bg-rose-950/60 px-3 py-2 text-xs text-rose-100">
              {error}
            </div>
          )}

          {/* Target Slot Selector */}
          <div>
            <label
              htmlFor="import-target-slot"
              className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase"
            >
              Slot de Destino
            </label>
            <select
              id="import-target-slot"
              value={targetSlotId}
              onChange={(e) => setTargetSlotId(e.target.value)}
              className="osm-input mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-xs font-semibold"
            >
              <option value="auto" className="bg-[#062338]">
                Automático (atualiza clube com o mesmo nome ou cria novo slot)
              </option>
              {slots.map((s) => (
                <option key={s.id} value={s.id} className="bg-[#062338]">
                  Slot {s.slotNumber} — {s.clubName} ({s.league})
                </option>
              ))}
            </select>
          </div>

          {/* File Upload + Paste JSON */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="import-json-textarea"
                className="font-display text-xs font-bold tracking-wider text-sky-200 uppercase"
              >
                Conteúdo do Snapshot (.json)
              </label>
              <label className="osm-pill-cyan inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 font-display text-xs font-extrabold tracking-wider uppercase">
                <Upload className="h-3.5 w-3.5" />
                <span>Escolher Ficheiro</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            </div>
            <textarea
              id="import-json-textarea"
              data-testid="snapshot-json-textarea"
              rows={6}
              placeholder='Cola aqui o JSON do snapshot (ex: { "club": { "name": "Cagliari", ... } })'
              value={jsonText}
              onChange={(e) => {
                setJsonText(e.target.value);
                setError(null);
              }}
              className="osm-input w-full rounded-xl px-3 py-2.5 font-mono text-[11px] leading-relaxed placeholder:text-slate-500"
            />
          </div>

          {/* Instant Client-side Preview */}
          {preview && (
            <div
              data-testid="snapshot-preview-box"
              className={`rounded-xl border p-3 text-xs ${
                preview.ok
                  ? "border-[#4CC827]/50 bg-[#4CC827]/10 text-sky-100"
                  : "border-rose-400/50 bg-rose-950/40 text-rose-200"
              }`}
            >
              {preview.ok ? (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 font-display text-sm font-extrabold tracking-wide text-[#9CF881] uppercase">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      {preview.data.club.clubName} · {preview.data.club.league}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 font-mono-tabular text-[11px]">
                    <span className="osm-card-inset rounded px-2 py-0.5 text-[#38C4FF]">
                      Plantel {preview.data.club.squadValue.toFixed(1)}M€
                    </span>
                    {preview.data.club.clubFunds !== null && (
                      <span className="osm-card-inset rounded px-2 py-0.5 text-[#4CC827]">
                        Fundos {preview.data.club.clubFunds.toFixed(1)}M€
                      </span>
                    )}
                    {preview.data.club.overallRating !== null && (
                      <span className="osm-card-inset rounded px-2 py-0.5 text-[#F5B82E]">
                        OVR {preview.data.club.overallRating}
                      </span>
                    )}
                    <span className="osm-card-inset rounded px-2 py-0.5 text-white">
                      {preview.data.activeTrainings.length} treinos
                    </span>
                    <span className="osm-card-inset rounded px-2 py-0.5 text-white">
                      {preview.data.queue.length} na fila
                    </span>
                    <span className="osm-card-inset rounded px-2 py-0.5 text-white">
                      {preview.data.transfers.length}/4 mercado
                    </span>
                    {preview.data.nextMatch && (
                      <span className="osm-card-inset rounded px-2 py-0.5 text-[#FFB020]">
                        Próx: vs {preview.data.nextMatch.opponentName} (
                        {preview.data.nextMatch.opponentFormation} ·{" "}
                        {preview.data.nextMatch.strengthDiff})
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <span>{preview.error}</span>
              )}
            </div>
          )}

          {/* Sections Checkboxes */}
          <div className="osm-card-inset rounded-xl p-3">
            <p className="font-display text-xs font-bold tracking-wider text-sky-200 uppercase">
              Módulos a Sincronizar (Idempotente)
            </p>
            <div className="mt-2 grid grid-cols-1 gap-2 text-xs text-sky-100 sm:grid-cols-2">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={importSlot}
                  onChange={(e) => setImportSlot(e.target.checked)}
                  className="h-4 w-4 accent-[#FFB020]"
                />
                <span>Dados do Clube, Fundos & Estádio</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={importTrainings}
                  onChange={(e) => setImportTrainings(e.target.checked)}
                  className="h-4 w-4 accent-[#FFB020]"
                />
                <span>Treinos Ativos (incl. 5º Universal)</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={importQueue}
                  onChange={(e) => setImportQueue(e.target.checked)}
                  className="h-4 w-4 accent-[#FFB020]"
                />
                <span>Fila de Rotação (Top Jovens)</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={importTransfers}
                  onChange={(e) => setImportTransfers(e.target.checked)}
                  className="h-4 w-4 accent-[#FFB020]"
                />
                <span>Lista de Transferências (preserva vendas)</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={importNextMatch}
                  onChange={(e) => setImportNextMatch(e.target.checked)}
                  className="h-4 w-4 accent-[#FFB020]"
                />
                <span>Agendar Próximo Jogo Pendente com Contra-Tática</span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#3589B8]/45 bg-[#051B2D]/80 px-4 py-2 font-display text-xs font-bold tracking-wider text-sky-200 uppercase hover:bg-white/10"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || !preview?.ok}
              data-testid="confirm-import-snapshot"
              className="osm-pill-amber rounded-xl px-5 py-2 font-display text-sm font-extrabold tracking-wider uppercase transition disabled:cursor-not-allowed disabled:opacity-45"
            >
              {submitting ? "A importar..." : "Importar Snapshot"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
