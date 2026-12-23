"use client";

import { useState } from "react";
import { Check, Code2, Copy, X } from "lucide-react";
import { DEFAULT_TACTICS_MATRIX } from "@/lib/tactics-engine";

export function MatrixInspectorButton() {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const formattedJson = JSON.stringify(DEFAULT_TACTICS_MATRIX, null, 2);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(formattedJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in some non-secure contexts
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#121B28] px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-emerald-500/40 hover:text-emerald-300"
      >
        <Code2 className="h-3.5 w-3.5 text-emerald-400" />
        <span>Matriz JSON ({DEFAULT_TACTICS_MATRIX.metaVersion})</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Matriz JSON de Contra-Táticas"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#0D141F] shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div>
                <h3 className="text-sm font-bold text-slate-100">
                  Calibração do Meta — tactics-matrix.json
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Edita{" "}
                  <code className="font-mono-tabular text-emerald-400">
                    src/config/tactics-matrix.json
                  </code>{" "}
                  para ajustar regras, sliders e severidade dos árbitros.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300 hover:border-slate-500"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copiar JSON
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Fechar"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <pre className="flex-1 overflow-auto bg-[#080C12] p-4 font-mono-tabular text-[11px] leading-relaxed text-slate-300">
              {formattedJson}
            </pre>
          </div>
        </div>
      )}
    </>
  );
}
