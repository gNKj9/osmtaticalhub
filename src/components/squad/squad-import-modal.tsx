"use client";

import { useMemo, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, FileText, Upload, X } from "lucide-react";
import { parseSquadTextLines } from "@/lib/squad-validation";

interface SquadImportModalProps {
  open: boolean;
  slotId: string | null;
  clubName: string;
  onClose: () => void;
  onImported: () => Promise<void>;
}

const EXAMPLE_TEXT = `Caprile | GR | 10 | 81 | 81 | 25 | Itália
van Dijk | DC | 7 | 91 | 91 | 35 | Países Baixos
M. Nunes | DD | 45 | 88 | 88 | 28 | Portugal
M. Llorente | DE | 40 | 83 | 83 | 31 | Espanha
J. Rodríguez | DC | 12 | 76 | 76 | 21 | Espanha
Olmo | MCO | 89 | 85 | 87 | 28 | Espanha
Romano | MCD | 76 | 82 | 79 | 20 | Itália
Adopo | MC | 76 | 78 | 77 | 26 | França
Fazzini | MC | 75 | 73 | 74 | 23 | Itália
Fadera | EE | 73 | 22 | 73 | 25 | Gâmbia
Torres | PL | 86 | 8 | 86 | 26 | Espanha`;

export function SquadImportModal({
  open,
  slotId,
  clubName,
  onClose,
  onImported,
}: SquadImportModalProps) {
  const [format, setFormat] = useState<"text" | "json">("text");
  const [mode, setMode] = useState<"merge" | "replace">("merge");
  const [rawInput, setRawInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const preview = useMemo(() => {
    const trimmed = rawInput.trim();
    if (!trimmed) return null;

    if (format === "text") {
      const res = parseSquadTextLines(trimmed);
      if (res.players.length === 0) {
        return {
          ok: false as const,
          message:
            res.errors[0] ??
            "Nenhuma linha válida encontrada. Usa: Nome | Pos | Ata | Def | OVR | Idade | Nacionalidade",
        };
      }
      return {
        ok: true as const,
        count: res.players.length,
        warningCount: res.errors.length,
        message: `${res.players.length} jogador(es) válidos detetados${res.errors.length > 0 ? ` (${res.errors.length} linha(s) ignoradas)` : ""}.`,
      };
    }

    try {
      const parsed: unknown = JSON.parse(trimmed);
      const list = Array.isArray(parsed)
        ? parsed
        : parsed &&
            typeof parsed === "object" &&
            Array.isArray((parsed as { players?: unknown[] }).players)
          ? (parsed as { players: unknown[] }).players
          : null;
      if (!list || list.length === 0) {
        return {
          ok: false as const,
          message: 'JSON deve ser um array ou objeto { "players": [...] }.',
        };
      }
      return {
        ok: true as const,
        count: list.length,
        warningCount: 0,
        message: `JSON válido com ${list.length} jogador(es) prontos a importar.`,
      };
    } catch {
      return {
        ok: false as const,
        message: "JSON mal formatado. Verifica chavetas e vírgulas.",
      };
    }
  }, [rawInput, format]);

  if (!open) return null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!slotId) {
      setError("Seleciona primeiro um clube em /slots.");
      return;
    }
    if (!preview?.ok) {
      setError(preview?.message ?? "Cola os jogadores antes de importar.");
      return;
    }

    setError(null);
    try {
      setSubmitting(true);
      let payload: Record<string, unknown>;
      if (format === "text") {
        payload = { rawText: rawInput, mode };
      } else {
        const parsed: unknown = JSON.parse(rawInput);
        const players = Array.isArray(parsed)
          ? parsed
          : (parsed as { players: unknown[] }).players;
        payload = { players, mode };
      }

      const res = await fetch(`/api/slots/${slotId}/squad`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(body.error ?? "Erro ao importar plantel.");
      }

      await onImported();
      setRawInput("");
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao importar jogadores."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const content = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="squad-import-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="osm-card max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-b-none p-5 sm:rounded-xl sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-[#3589B8]/35 pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#20B0FA]/50 bg-[#20B0FA]/15 text-[#38C4FF]">
              <Upload className="h-4 w-4" />
            </span>
            <div>
              <h2 id="squad-import-title" className="osm-card-gold-title text-xl">
                Importação Rápida de Plantel — {clubName}
              </h2>
              <p className="text-xs text-sky-200/75">
                Cola o plantel em texto (`Nome | Pos | Ata | Def | OVR | Idade |
                Nacionalidade`) ou JSON.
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

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="osm-card-inset inline-flex gap-1 rounded-xl p-1">
              <button
                type="button"
                onClick={() => setFormat("text")}
                className={`rounded-lg px-3 py-1 font-display text-xs font-extrabold tracking-wider uppercase ${
                  format === "text" ? "osm-pill-amber" : "text-sky-200/80"
                }`}
              >
                Texto Colado
              </button>
              <button
                type="button"
                onClick={() => setFormat("json")}
                className={`rounded-lg px-3 py-1 font-display text-xs font-extrabold tracking-wider uppercase ${
                  format === "json" ? "osm-pill-amber" : "text-sky-200/80"
                }`}
              >
                JSON
              </button>
            </div>

            <div className="flex items-center gap-2">
              {format === "text" && (
                <button
                  type="button"
                  onClick={() => setRawInput(EXAMPLE_TEXT)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#3589B8]/50 bg-[#051B2D]/85 px-2.5 py-1.5 font-display text-[11px] font-bold tracking-wider text-sky-200 uppercase hover:border-[#20B0FA] hover:text-white"
                >
                  <FileText className="h-3.5 w-3.5 text-[#38C4FF]" />
                  <span>Exemplo XI</span>
                </button>
              )}

              <select
                aria-label="Modo de importação"
                value={mode}
                onChange={(e) =>
                  setMode(e.target.value === "replace" ? "replace" : "merge")
                }
                className="osm-input rounded-lg px-2.5 py-1.5 font-display text-xs font-bold uppercase"
              >
                <option value="merge" className="bg-[#062338]">
                  Fundir (atualiza nomes)
                </option>
                <option value="replace" className="bg-[#062338]">
                  Substituir plantel
                </option>
              </select>
            </div>
          </div>

          <textarea
            rows={8}
            data-testid="squad-import-textarea"
            value={rawInput}
            onChange={(e) => {
              setRawInput(e.target.value);
              setError(null);
            }}
            placeholder={
              format === "text"
                ? "Nome | Pos | Ata | Def | OVR | Idade | Nacionalidade\nOlmo | MCO | 89 | 85 | 87 | 28 | Espanha"
                : '{ "players": [{ "name": "Olmo", "position": "MCO", "attack": 89, "defense": 85, "overall": 87, "age": 28, "nationality": "Espanha" }] }'
            }
            className="osm-input w-full rounded-xl px-3 py-2 font-mono text-xs leading-relaxed placeholder:text-slate-500"
          />

          {preview && (
            <div
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
                preview.ok
                  ? "border-[#4CC827]/50 bg-[#4CC827]/12 text-[#B6FBA0]"
                  : "border-rose-400/50 bg-rose-950/50 text-rose-200"
              }`}
            >
              {preview.ok && (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4CC827]" />
              )}
              <span>{preview.message}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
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
              data-testid="squad-import-submit"
              className="osm-pill-amber rounded-xl px-4 py-2 font-display text-xs font-extrabold tracking-wider uppercase disabled:opacity-45"
            >
              {submitting ? "A importar..." : "Importar Jogadores"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  if (typeof document === "undefined") return content;
  return createPortal(content, document.body);
}
