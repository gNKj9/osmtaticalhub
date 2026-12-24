"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Pencil, X } from "lucide-react";

const STORAGE_KEY = "osm_hub_manager_profile";

export interface ManagerProfile {
  name: string;
  country: string;
  level: number;
}

const DEFAULT_PROFILE: ManagerProfile = {
  name: "AziaOnFire",
  country: "PT",
  level: 9,
};

function loadStoredProfile(): ManagerProfile {
  if (typeof window === "undefined") return DEFAULT_PROFILE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw) as Partial<ManagerProfile>;
    const name =
      typeof parsed.name === "string" && parsed.name.trim().length > 0
        ? parsed.name.trim().slice(0, 24)
        : DEFAULT_PROFILE.name;
    const country =
      typeof parsed.country === "string" &&
      /^[A-Za-z]{2}$/.test(parsed.country.trim())
        ? parsed.country.trim().toUpperCase()
        : DEFAULT_PROFILE.country;
    const level =
      typeof parsed.level === "number" &&
      Number.isInteger(parsed.level) &&
      parsed.level >= 1 &&
      parsed.level <= 99
        ? parsed.level
        : DEFAULT_PROFILE.level;
    return { name, country, level };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function ManagerProfilePopover() {
  const [profile, setProfile] = useState<ManagerProfile>(DEFAULT_PROFILE);
  const [open, setOpen] = useState(false);
  const [nameInput, setNameInput] = useState(DEFAULT_PROFILE.name);
  const [countryInput, setCountryInput] = useState(DEFAULT_PROFILE.country);
  const [levelInput, setLevelInput] = useState(String(DEFAULT_PROFILE.level));
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stored = loadStoredProfile();
    setProfile(stored);
    setNameInput(stored.name);
    setCountryInput(stored.country);
    setLevelInput(String(stored.level));
  }, []);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  function handleToggle() {
    if (!open) {
      setNameInput(profile.name);
      setCountryInput(profile.country);
      setLevelInput(String(profile.level));
    }
    setOpen((v) => !v);
  }

  function handleSave(event: FormEvent) {
    event.preventDefault();
    const cleanName = nameInput.trim().slice(0, 24) || DEFAULT_PROFILE.name;
    const cleanCountry =
      countryInput
        .trim()
        .replace(/[^A-Za-z]/g, "")
        .slice(0, 2)
        .toUpperCase() || DEFAULT_PROFILE.country;
    const parsedLevel = Number(levelInput);
    const cleanLevel =
      Number.isInteger(parsedLevel) && parsedLevel >= 1 && parsedLevel <= 99
        ? parsedLevel
        : profile.level;

    const next: ManagerProfile = {
      name: cleanName,
      country: cleanCountry,
      level: cleanLevel,
    };

    setProfile(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    setOpen(false);
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        aria-label="Editar perfil do treinador"
        data-testid="manager-profile-trigger"
        className="group flex items-center gap-3 rounded-lg py-1 pl-2 text-right transition hover:opacity-90"
      >
        <div className="min-w-0 text-right">
          <div className="flex items-center justify-end gap-1.5">
            <Pencil className="h-3 w-3 shrink-0 text-[#083350]/50 transition group-hover:text-[#083350]" />
            <p
              data-testid="manager-profile-name"
              className="truncate font-display text-lg leading-tight font-extrabold tracking-wide text-[#07263D] uppercase"
            >
              {profile.name}
            </p>
          </div>
          <div className="mt-0.5 flex items-center justify-end gap-1.5">
            <span
              data-testid="manager-profile-country"
              className="rounded bg-[#083350] px-1.5 py-0.5 font-display text-[10px] font-bold tracking-wider text-white"
            >
              {profile.country}
            </span>
            <span className="text-[11px] font-semibold text-slate-600">
              Manager Pro
            </span>
          </div>
        </div>

        {/* Metallic Level Shield */}
        <div
          data-testid="manager-profile-level"
          title={`Nível de Treinador ${profile.level}`}
          className="flex h-10 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-[#F5B82E] bg-gradient-to-b from-[#0E4A73] to-[#062338] font-display text-lg font-extrabold text-[#FFE17D] shadow font-mono-tabular"
        >
          {profile.level}
        </div>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Editar Perfil do Treinador"
          data-testid="manager-profile-popover"
          className="osm-card absolute right-0 z-50 mt-2 w-72 p-4 text-left shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-[#3589B8]/35 pb-2.5">
            <span className="osm-card-gold-title text-sm">
              Perfil do Treinador
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Fechar popover"
              className="rounded p-1 text-sky-200 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <form onSubmit={handleSave} className="mt-3 space-y-3">
            <div>
              <label
                htmlFor="mgr-name"
                className="block font-display text-[11px] font-bold tracking-wider text-sky-200 uppercase"
              >
                Nome do Treinador
              </label>
              <input
                id="mgr-name"
                type="text"
                maxLength={24}
                required
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="osm-input mt-1 w-full rounded-lg px-3 py-1.5 text-xs font-semibold"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="mgr-country"
                  className="block font-display text-[11px] font-bold tracking-wider text-sky-200 uppercase"
                >
                  País (2 letras)
                </label>
                <input
                  id="mgr-country"
                  type="text"
                  maxLength={2}
                  required
                  value={countryInput}
                  onChange={(e) =>
                    setCountryInput(
                      e.target.value.replace(/[^A-Za-z]/g, "").toUpperCase()
                    )
                  }
                  className="osm-input mt-1 w-full rounded-lg px-3 py-1.5 font-display text-sm font-extrabold tracking-widest uppercase"
                />
              </div>

              <div>
                <label
                  htmlFor="mgr-level"
                  className="block font-display text-[11px] font-bold tracking-wider text-sky-200 uppercase"
                >
                  Nível (1–99)
                </label>
                <input
                  id="mgr-level"
                  type="number"
                  min={1}
                  max={99}
                  required
                  value={levelInput}
                  onChange={(e) => setLevelInput(e.target.value)}
                  className="osm-input mt-1 w-full rounded-lg px-3 py-1.5 font-mono-tabular text-sm font-bold"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-[#3589B8]/40 bg-[#051B2D]/80 px-3 py-1.5 font-display text-xs font-bold tracking-wider text-sky-200 uppercase hover:bg-white/10"
              >
                Cancelar
              </button>
              <button
                type="submit"
                data-testid="manager-profile-save"
                className="osm-pill-amber rounded-lg px-3.5 py-1.5 font-display text-xs font-extrabold tracking-wider uppercase"
              >
                Guardar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
