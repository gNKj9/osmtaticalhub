"use client";

import { Suspense, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, Crosshair, Lock } from "lucide-react";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/slots";

  const [pin, setPin] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    try {
      setSubmitting(true);
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });

      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok || !body.ok) {
        setError(body.error ?? "PIN inválido.");
        return;
      }

      const safeTarget =
        nextPath.startsWith("/") && !nextPath.startsWith("//")
          ? nextPath
          : "/slots";
      router.replace(safeTarget);
      router.refresh();
    } catch {
      setError("Erro de ligação ao validar o PIN.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#090D12] px-4 py-10 text-slate-100">
      <div className="w-full max-w-sm rounded-2xl border border-slate-800/90 bg-[#0D141F] p-6 shadow-2xl shadow-black/50 sm:p-7">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/12 text-emerald-400">
            <Crosshair className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-bold tracking-tight text-slate-100">
            OSM Tactical Hub
          </h1>
          <p className="mt-1 font-mono-tabular text-[11px] tracking-widest text-emerald-400/90 uppercase">
            Acesso Pessoal Restrito
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="access-pin"
              className="block text-xs font-semibold tracking-wide text-slate-300 uppercase"
            >
              PIN de Acesso
            </label>
            <div className="relative mt-2">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="access-pin"
                name="pin"
                type="password"
                inputMode="numeric"
                autoComplete="current-password"
                autoFocus
                required
                placeholder="••••••"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#090F17] py-3 pr-4 pl-10 font-mono-tabular text-base tracking-[0.25em] text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || pin.trim().length === 0}
            className="flex w-full items-center justify-center rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/15 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "A verificar..." : "Entrar"}
          </button>
        </form>

        <p className="mt-5 text-center text-[11px] text-slate-500">
          Sessão segura assinada por 30 dias (cookie HttpOnly).
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#090D12] text-xs text-slate-500">
          A carregar...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
