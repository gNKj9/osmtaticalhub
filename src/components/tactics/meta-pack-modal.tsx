"use client";

import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { createPortal } from "react-dom";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Package,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  buildMetaPackExport,
  parseMetaPackJson,
  type TacticMetaOverrideDTO,
} from "@/lib/meta-pack-schema";
import {
  PACK_COMPETITIVO_NOGUEIRA,
  PACK_COMPETITIVO_NOGUEIRA_FILENAME,
  PACK_COMPETITIVO_NOGUEIRA_NAME,
} from "@/lib/packs/competitivo-nogueira";
import type { TacticalRecommendation } from "@/lib/tactics-types";

interface MetaPackModalProps {
  open: boolean;
  initialShowNogueiraPreview?: boolean;
  overrides: TacticMetaOverrideDTO[];
  currentRecommendation: TacticalRecommendation;
  onClose: () => void;
  onChanged: () => Promise<void>;
}

const TIER_LABEL: Record<string, string> = {
  all: "Todos os perfis",
  favorable: "Favorito",
  underdog: "Underdog",
};

export function MetaPackModal({
  open,
  initialShowNogueiraPreview = false,
  overrides,
  currentRecommendation,
  onClose,
  onChanged,
}: MetaPackModalProps) {
  const [jsonText, setJsonText] = useState("");
  const [importing, setImporting] = useState(false);
  const [applyingNogueira, setApplyingNogueira] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);
  const [showNogueiraPreview, setShowNogueiraPreview] = useState(
    initialShowNogueiraPreview
  );
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const preview = useMemo(() => {
    const trimmed = jsonText.trim();
    if (!trimmed) return null;
    try {
      const parsed: unknown = JSON.parse(trimmed);
      return parseMetaPackJson(parsed);
    } catch {
      return {
        ok: false as const,
        error: "JSON mal formatado. Verifica a sintaxe do ficheiro.",
      };
    }
  }, [jsonText]);

  if (!open) return null;

  function handleExport() {
    const exportPayload =
      overrides.length > 0
        ? buildMetaPackExport(overrides, "2026.2-custom")
        : {
            schemaVersion: "osm-meta-pack/v1" as const,
            metaVersion: "2026.2-template",
            exportedAt: new Date().toISOString(),
            overrides: [
              {
                rivalFormation: currentRecommendation.input.opponentFormation,
                strengthTier: currentRecommendation.profileUsed,
                formation: currentRecommendation.primary.formation,
                playStyle: currentRecommendation.primary.playStyle,
                attackLine:
                  currentRecommendation.primary.lineInstructions.attack,
                midfieldLine:
                  currentRecommendation.primary.lineInstructions.midfield,
                defenseLine:
                  currentRecommendation.primary.lineInstructions.defense,
                marking: currentRecommendation.primary.marking,
                offsideTrap: currentRecommendation.primary.offsideTrap,
                sliderPressing: currentRecommendation.primary.sliders.pressing,
                sliderStyle: currentRecommendation.primary.sliders.style,
                sliderTempo: currentRecommendation.primary.sliders.tempo,
                notes: "Template inicial exportado do OSM Tactical Hub",
                metaVersion: "2026.2-template",
              },
            ],
          };

    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `osm-meta-pack-${exportPayload.metaVersion}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice(
      overrides.length > 0
        ? `Exportado Meta Pack com ${overrides.length} override(s).`
        : "Exportado Meta Pack template com a tática atual."
    );
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    setNotice(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setJsonText(reader.result);
      }
    };
    reader.readAsText(file);
  }

  async function handleImport(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    if (!preview || !preview.ok) {
      setError(
        preview && !preview.ok
          ? preview.error
          : "Carrega um ficheiro .json ou cola um Pacote de Meta válido."
      );
      return;
    }

    try {
      setImporting(true);
      const res = await fetch("/api/tactics/overrides/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pack: preview.data }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        importedCount?: number;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(body.error ?? "Erro ao importar Pacote de Meta.");
      }
      await onChanged();
      setJsonText("");
      setNotice(
        `Meta Pack importado com sucesso (${body.importedCount ?? preview.data.overrides.length} regras sincronizadas).`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao importar Meta Pack."
      );
    } finally {
      setImporting(false);
    }
  }

  function handleDownloadNogueiraPack() {
    const blob = new Blob([JSON.stringify(PACK_COMPETITIVO_NOGUEIRA, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = PACK_COMPETITIVO_NOGUEIRA_FILENAME;
    a.click();
    URL.revokeObjectURL(url);
    setNotice(
      `Download concluído: ${PACK_COMPETITIVO_NOGUEIRA_NAME} (${PACK_COMPETITIVO_NOGUEIRA.overrides.length} regras · 100/100 Coerência).`
    );
  }

  async function handleApplyNogueiraPack() {
    setError(null);
    setNotice(null);
    try {
      setApplyingNogueira(true);
      const res = await fetch("/api/tactics/overrides/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pack: PACK_COMPETITIVO_NOGUEIRA }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        importedCount?: number;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(
          body.error ?? `Erro ao carregar ${PACK_COMPETITIVO_NOGUEIRA_NAME}.`
        );
      }
      await onChanged();
      setNotice(
        `${PACK_COMPETITIVO_NOGUEIRA_NAME} carregado (${body.importedCount ?? PACK_COMPETITIVO_NOGUEIRA.overrides.length} matchups · Coerência 100/100).`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Erro ao carregar Pack Competitivo Nogueira."
      );
    } finally {
      setApplyingNogueira(false);
    }
  }

  async function handleClearAllOverrides() {
    setError(null);
    setNotice(null);
    try {
      setClearingAll(true);
      const res = await fetch("/api/tactics/overrides", { method: "DELETE" });
      if (!res.ok) {
        throw new Error("Erro ao limpar overrides.");
      }
      await onChanged();
      setNotice(
        "Todos os overrides foram removidos — motor revertido para o Meta padrão."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao limpar overrides.");
    } finally {
      setClearingAll(false);
    }
  }

  async function handleDelete(id: string) {
    setError(null);
    setNotice(null);
    try {
      setDeletingId(id);
      const res = await fetch(`/api/tactics/overrides/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        throw new Error("Erro ao remover override.");
      }
      await onChanged();
      setNotice("Override removido — motor voltou à matriz base nesse matchup.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao remover override.");
    } finally {
      setDeletingId(null);
    }
  }

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="meta-pack-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="osm-card max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-b-none p-5 sm:rounded-xl sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-[#3589B8]/35 pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#20B0FA]/50 bg-[#20B0FA]/15 text-[#38C4FF]">
              <Package className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="meta-pack-modal-title"
                className="osm-card-gold-title text-xl"
              >
                Pacotes de Meta (Overrides Persistentes)
              </h2>
              <p className="text-xs text-sky-200/75">
                Exporta ou importa regras personalizadas (.json validado por
                Zod) entre épocas sem editar código.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de Pacotes de Meta"
            className="rounded-lg p-1.5 text-sky-200 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {notice && (
            <div className="flex items-center gap-2 rounded-lg border border-[#4CC827]/55 bg-[#4CC827]/12 px-3 py-2 text-xs text-[#B6FBA0]">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4CC827]" />
              <span>{notice}</span>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-rose-400/50 bg-rose-950/60 px-3 py-2 text-xs text-rose-100">
              {error}
            </div>
          )}

          {/* Featured Official Preset: Pack Competitivo Nogueira (2025/26) */}
          <div
            data-testid="nogueira-pack-panel"
            className="rounded-xl border border-[#F5B82E]/50 bg-gradient-to-br from-[#0E3F5E]/85 to-[#062338]/95 p-3.5"
          >
            <div className="flex flex-wrap items-start justify-between gap-2.5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Sparkles className="h-4 w-4 shrink-0 text-[#F5B82E]" />
                  <span className="font-display text-sm font-extrabold tracking-wider text-[#F5B82E] uppercase">
                    {PACK_COMPETITIVO_NOGUEIRA_NAME}
                  </span>
                  <span className="rounded-md border border-[#4CC827]/55 bg-[#4CC827]/15 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-[#9CF881]">
                    {PACK_COMPETITIVO_NOGUEIRA.overrides.length} regras · 100/100
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-sky-100/80">
                  Matchups competitivos higienizados (antídoto 3-4-3B contra
                  6-3-1A/5-4-1B, blocos 5-2-3A/5-3-2/4-2-3-1 fora e 4-3-3A em
                  casa). Desarme mantém o rigor dinâmico do árbitro.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid="load-nogueira-pack-button"
                  onClick={() => setShowNogueiraPreview((v) => !v)}
                  className="osm-pill-amber inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Carregar Pack Competitivo Nogueira</span>
                  {showNogueiraPreview ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  data-testid="download-nogueira-pack-button"
                  onClick={handleDownloadNogueiraPack}
                  className="rounded-lg border border-[#3589B8]/55 bg-[#051B2D]/90 px-2.5 py-1.5 font-display text-xs font-bold tracking-wider text-sky-100 uppercase hover:border-[#20B0FA]/80 hover:text-white inline-flex items-center gap-1"
                >
                  <Download className="h-3.5 w-3.5 text-[#38C4FF]" />
                  <span>JSON</span>
                </button>
              </div>
            </div>

            {showNogueiraPreview && (
              <div
                data-testid="nogueira-pack-preview"
                className="mt-3 space-y-2.5 border-t border-[#3589B8]/35 pt-3"
              >
                <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                  {PACK_COMPETITIVO_NOGUEIRA.overrides.map((ov) => (
                    <div
                      key={`${ov.rivalFormation}-${ov.strengthTier}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#3589B8]/30 bg-[#051B2D]/85 px-2.5 py-1.5 text-[11px]"
                    >
                      <span className="font-display font-extrabold text-white uppercase">
                        vs {ov.rivalFormation}{" "}
                        <span className="text-[#38C4FF]">
                          ({TIER_LABEL[ov.strengthTier] ?? ov.strengthTier})
                        </span>{" "}
                        →{" "}
                        <span className="text-[#F5B82E]">
                          {ov.formation} · {ov.playStyle}
                        </span>
                      </span>
                      <span className="font-mono-tabular text-[10px] text-sky-200/80">
                        {ov.sliderPressing}/{ov.sliderStyle}/{ov.sliderTempo} ·{" "}
                        {ov.marking} · FdJ: {ov.offsideTrap ? "Sim" : "Não"}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNogueiraPreview(false)}
                    className="rounded-lg border border-[#3589B8]/40 bg-[#051B2D]/80 px-3 py-1.5 font-display text-xs font-bold tracking-wider text-sky-200 uppercase hover:bg-white/10"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={applyingNogueira}
                    data-testid="confirm-apply-nogueira-pack"
                    onClick={() => void handleApplyNogueiraPack()}
                    className="osm-pill-amber rounded-lg px-3.5 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase disabled:opacity-50"
                  >
                    {applyingNogueira
                      ? "A aplicar..."
                      : `Aplicar ${PACK_COMPETITIVO_NOGUEIRA.overrides.length} Regras`}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Active Overrides List + Export Button */}
          <div className="osm-card-inset space-y-3 rounded-xl p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-display text-xs font-extrabold tracking-wider text-[#F5B82E] uppercase">
                Overrides Ativos na BD ({overrides.length})
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {overrides.length > 0 && (
                  <button
                    type="button"
                    disabled={clearingAll}
                    data-testid="clear-all-overrides-button"
                    onClick={() => void handleClearAllOverrides()}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-400/50 bg-rose-950/45 px-2.5 py-1.5 font-display text-xs font-bold tracking-wider text-rose-100 uppercase hover:bg-rose-900/55 disabled:opacity-45"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>
                      {clearingAll ? "A limpar..." : "Reverter p/ Padrão"}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="export-meta-pack-button"
                  onClick={handleExport}
                  className="osm-pill-cyan inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Exportar Meta Pack (.json)</span>
                </button>
              </div>
            </div>

            {overrides.length === 0 ? (
              <p className="text-xs text-sky-200/75">
                Sem overrides personalizados ativos. Usa o Simulador Tático para
                guardar um matchup ou importa um Pacote de Meta abaixo.
              </p>
            ) : (
              <div className="space-y-2">
                {overrides.map((ov) => (
                  <div
                    key={ov.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#3589B8]/35 bg-[#062338]/85 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-display text-sm font-extrabold text-white uppercase">
                        vs {ov.rivalFormation}{" "}
                        <span className="text-[#38C4FF]">
                          ({TIER_LABEL[ov.strengthTier] ?? ov.strengthTier})
                        </span>{" "}
                        →{" "}
                        <span className="text-[#F5B82E]">
                          {ov.formation} · {ov.playStyle}
                        </span>
                      </p>
                      <p className="font-mono-tabular text-[11px] text-sky-200/75">
                        P:{ov.sliderPressing} / E:{ov.sliderStyle} / T:
                        {ov.sliderTempo} · {ov.marking} · FdJ:{" "}
                        {ov.offsideTrap ? "Sim" : "Não"}
                        {ov.notes ? ` · ${ov.notes}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={deletingId === ov.id}
                      onClick={() => void handleDelete(ov.id)}
                      aria-label={`Remover override contra ${ov.rivalFormation}`}
                      className="rounded-lg border border-[#3589B8]/40 bg-[#051B2D] p-1.5 text-sky-200 hover:border-rose-400/70 hover:text-rose-200 disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Import Meta Pack (.json) with live Zod preview */}
          <form onSubmit={handleImport} className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="meta-pack-json"
                className="font-display text-xs font-extrabold tracking-wider text-sky-200 uppercase"
              >
                Importar Meta Pack (.json · Zod Idempotente)
              </label>
              <label className="osm-pill-amber inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 font-display text-xs font-extrabold tracking-wider uppercase">
                <Upload className="h-3.5 w-3.5" />
                <span>Carregar Ficheiro</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            </div>

            <textarea
              id="meta-pack-json"
              data-testid="meta-pack-textarea"
              rows={5}
              placeholder='Cola aqui um Meta Pack JSON (schemaVersion: "osm-meta-pack/v1")...'
              value={jsonText}
              onChange={(e) => {
                setJsonText(e.target.value);
                setError(null);
              }}
              className="osm-input w-full rounded-xl px-3 py-2 font-mono text-[11px] leading-relaxed placeholder:text-slate-500"
            />

            {preview && (
              <div
                data-testid="meta-pack-preview"
                className={`rounded-xl border px-3 py-2 text-xs ${
                  preview.ok
                    ? "border-[#4CC827]/50 bg-[#4CC827]/10 text-[#B6FBA0]"
                    : "border-rose-400/50 bg-rose-950/45 text-rose-200"
                }`}
              >
                {preview.ok
                  ? `Meta Pack válido (${preview.data.metaVersion}): ${preview.data.overrides.length} regra(s) prontas a sincronizar.`
                  : preview.error}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#3589B8]/45 bg-[#051B2D]/80 px-4 py-2 font-display text-xs font-bold tracking-wider text-sky-200 uppercase hover:bg-white/10"
              >
                Fechar
              </button>
              <button
                type="submit"
                disabled={importing || !preview?.ok}
                data-testid="confirm-import-meta-pack"
                className="osm-pill-amber rounded-xl px-4 py-2 font-display text-xs font-extrabold tracking-wider uppercase disabled:opacity-45"
              >
                {importing ? "A importar..." : "Importar Meta Pack"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );

  if (typeof document === "undefined") {
    return modalContent;
  }

  return createPortal(modalContent, document.body);
}
