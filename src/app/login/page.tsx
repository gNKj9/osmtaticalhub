"use client";

import { Suspense, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, Lock } from "lucide-react";
import { OsmHubLogo } from "@/components/ui/osm-icons";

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
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10 text-slate-100">
      <div className="mb-5 flex flex-col items-center">
        <OsmHubLogo size="lg" />
      </div>

      <div className="osm-card w-full max-w-sm p-6 sm:p-7">
        <div className="text-center">
          <h1 className="osm-card-gold-title text-2xl">
            Acesso Pessoal Restrito
          </h1>
          <p className="mt-1 text-xs text-sky-100/75">
            Introduz o teu PIN para entrar no centro tático.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-400/50 bg-rose-950/60 px-3 py-2.5 text-xs text-rose-100"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="access-pin"
              className="block font-display text-xs font-bold tracking-wider text-sky-200 uppercase"
            >
              PIN de Acesso
            </label>
            <div className="relative mt-2">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-sky-300/70" />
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
                className="osm-input w-full rounded-xl py-3 pr-4 pl-10 font-display text-lg font-bold tracking-[0.3em] placeholder:text-slate-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || pin.trim().length === 0}
            className="osm-pill-amber flex w-full items-center justify-center rounded-xl px-4 py-3 font-display text-base font-extrabold tracking-wider uppercase transition disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "A verificar..." : "Entrar"}
          </button>
        </form>

        <p className="mt-5 text-center text-[11px] text-sky-200/60">
          Sessão encriptada válida por 30 dias (HttpOnly).
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-xs text-sky-200/70">
          A carregar...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
