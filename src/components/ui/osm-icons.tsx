"use client";

import { useId } from "react";
import type { RefereeSeverity } from "@/lib/tactics-types";

/* 1. Original "OSM HUB" Central Broadcast Emblem */
export function OsmHubLogo({
  compact = false,
  size = "md",
}: {
  compact?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  const uid = useId();
  const dimensions =
    size === "lg"
      ? "h-16 w-40"
      : size === "sm"
        ? "h-9 w-24"
        : "h-12 w-32";

  return (
    <svg
      viewBox="0 0 180 68"
      className={`${dimensions} shrink-0 drop-shadow-[0_4px_10px_rgba(0,0,0,0.55)]`}
      role="img"
      aria-label="OSM Tactical Hub"
    >
      <defs>
        <linearGradient id={`${uid}-rim`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFE17D" />
          <stop offset="50%" stopColor="#F5B82E" />
          <stop offset="100%" stopColor="#B8740A" />
        </linearGradient>
        <linearGradient id={`${uid}-bg`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#124A70" />
          <stop offset="55%" stopColor="#07263D" />
          <stop offset="100%" stopColor="#031524" />
        </linearGradient>
        <linearGradient id={`${uid}-sheen`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Outer metallic bevel hexagon/oval */}
      <path
        d="M24 6 H156 L174 34 L156 62 H24 L6 34 Z"
        fill={`url(#${uid}-bg)`}
        stroke={`url(#${uid}-rim)`}
        strokeWidth="3.5"
      />
      {/* Top glossy sheen */}
      <path
        d="M27 10 H153 L167 32 H13 Z"
        fill={`url(#${uid}-sheen)`}
      />
      {/* Inner accent line */}
      <path
        d="M28 11 H152 L166 34 L152 57 H28 L14 34 Z"
        fill="none"
        stroke="#3589B8"
        strokeOpacity="0.55"
        strokeWidth="1.2"
      />

      {/* Decorative tactical stars */}
      <circle cx="24" cy="34" r="3" fill="#F5B82E" />
      <circle cx="156" cy="34" r="3" fill="#F5B82E" />

      {/* Lettering */}
      <text
        x="90"
        y={compact ? "41" : "37"}
        textAnchor="middle"
        fill={`url(#${uid}-rim)`}
        fontFamily="var(--font-display), Barlow Condensed, sans-serif"
        fontWeight="800"
        fontSize={compact ? "25" : "24"}
        letterSpacing="2"
      >
        OSM HUB
      </text>
      {!compact && (
        <text
          x="90"
          y="51"
          textAnchor="middle"
          fill="#8CD4FF"
          fontFamily="var(--font-display), Barlow Condensed, sans-serif"
          fontWeight="700"
          fontSize="9.5"
          letterSpacing="2.8"
        >
          TACTICAL CENTER
        </text>
      )}
    </svg>
  );
}

/* 2. Deterministic Metallic Club Shield with Monogram */
const SHIELD_PALETTES: readonly [string, string][] = [
  ["#B91C1C", "#0F2942"], // Crimson & Navy
  ["#0E5B8A", "#13293D"], // Royal & Deep Navy
  ["#C2410C", "#1E293B"], // Burnt Orange & Slate
  ["#15803D", "#0B2922"], // Emerald & Forest
  ["#6D28D9", "#1E1B4B"], // Royal Purple & Indigo
  ["#0284C7", "#0C2D48"], // Sky & Petrol
  ["#9F1239", "#1F2937"], // Claret & Charcoal
  ["#B45309", "#172554"], // Gold Amber & Midnight
];

function getClubHash(name: string): number {
  let hash = 0;
  const clean = name.trim().toUpperCase();
  for (let i = 0; i < clean.length; i += 1) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function getClubMonogram(name: string): string {
  const words = name
    .trim()
    .replace(/[^A-Za-zÀ-ÿ0-9\s]/g, "")
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "OSM";
  if (words.length === 1) {
    return (words[0] ?? "OSM").slice(0, 3).toUpperCase();
  }
  const initials = words
    .slice(0, 3)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();
  return initials || "OSM";
}

export function ClubShield({
  clubName,
  size = "md",
  opponent = false,
}: {
  clubName: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  opponent?: boolean;
}) {
  const hash = getClubHash(clubName || "OSM");
  const palette = opponent
    ? (["#334155", "#0F172A"] as const)
    : (SHIELD_PALETTES[hash % SHIELD_PALETTES.length] ?? SHIELD_PALETTES[0]!);
  const monogram = opponent
    ? clubName
      ? getClubMonogram(clubName)
      : "ADV"
    : getClubMonogram(clubName);

  const sizeClass =
    size === "xl"
      ? "h-16 w-14 sm:h-20 sm:w-18"
      : size === "lg"
        ? "h-13 w-11"
        : size === "md"
          ? "h-10 w-9"
          : size === "sm"
            ? "h-8 w-7"
            : "h-6 w-5";

  const uid = `shield-${hash}-${opponent ? "opp" : "own"}-${size}`;

  return (
    <svg
      viewBox="0 0 64 74"
      className={`${sizeClass} shrink-0 drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)]`}
      role="img"
      aria-label={`Escudo ${clubName}`}
    >
      <defs>
        <linearGradient id={`${uid}-rim`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFE694" />
          <stop offset="50%" stopColor="#F5B82E" />
          <stop offset="100%" stopColor="#9A6208" />
        </linearGradient>
        <clipPath id={`${uid}-clip`}>
          <path d="M32 5 L57 13 V36 C57 52 46 62 32 69 C18 62 7 52 7 36 V13 Z" />
        </clipPath>
      </defs>

      {/* Split bicolor shield fill */}
      <g clipPath={`url(#${uid}-clip)`}>
        <rect x="0" y="0" width="64" height="74" fill={palette[0]} />
        <polygon points="32,0 64,0 64,74 16,74" fill={palette[1]} />
        {/* Glossy top reflection */}
        <path
          d="M5 5 H59 V30 C44 24 20 24 5 30 Z"
          fill="#FFFFFF"
          fillOpacity="0.14"
        />
      </g>

      {/* Gold metallic rim */}
      <path
        d="M32 5 L57 13 V36 C57 52 46 62 32 69 C18 62 7 52 7 36 V13 Z"
        fill="none"
        stroke={`url(#${uid}-rim)`}
        strokeWidth="3.2"
        strokeLinejoin="round"
      />

      {/* Center ribbon + Monogram */}
      <rect
        x="11"
        y="26"
        width="42"
        height="19"
        rx="4"
        fill="#041524"
        fillOpacity="0.78"
        stroke="#F5B82E"
        strokeOpacity="0.65"
        strokeWidth="1.2"
      />
      <text
        x="32"
        y="40"
        textAnchor="middle"
        fill="#FFFFFF"
        fontFamily="var(--font-display), Barlow Condensed, sans-serif"
        fontWeight="800"
        fontSize={monogram.length >= 3 ? "13" : "15"}
        letterSpacing="0.8"
      >
        {monogram}
      </text>
    </svg>
  );
}

/* 3. Stylized Cyan Training Cone */
export function TrainingConeIcon({ className = "h-7 w-7" }: { className?: string }) {
  const uid = useId();
  return (
    <svg
      viewBox="0 0 48 48"
      className={`${className} shrink-0 drop-shadow-[0_3px_6px_rgba(0,0,0,0.45)]`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-cone`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#5EE7FF" />
          <stop offset="55%" stopColor="#1EA8F4" />
          <stop offset="100%" stopColor="#0A5C99" />
        </linearGradient>
      </defs>
      {/* Base */}
      <ellipse cx="24" cy="39" rx="18" ry="5" fill="#0B5F9E" stroke="#7AD8FF" strokeWidth="1.5" />
      {/* Cone */}
      <path
        d="M21 8 H27 L36 37 H12 Z"
        fill={`url(#${uid}-cone)`}
        stroke="#B4ECFF"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Reflective white band */}
      <path d="M17.2 21 H30.8 L32.6 27 H15.4 Z" fill="#FFFFFF" fillOpacity="0.88" />
    </svg>
  );
}

/* 4. Amber Transfer List Arrow Badge */
export function TransferArrowBadge({ className = "h-7 w-7" }: { className?: string }) {
  const uid = useId();
  return (
    <svg
      viewBox="0 0 48 48"
      className={`${className} shrink-0 drop-shadow-[0_3px_6px_rgba(0,0,0,0.45)]`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-orb`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFC847" />
          <stop offset="100%" stopColor="#DF7C00" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="20" fill={`url(#${uid}-orb)`} stroke="#FFF0B8" strokeWidth="2.2" />
      <path
        d="M24 12 L34 23 H28 V35 H20 V23 H14 Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

/* 5. Dynamic Referee Severity Thermometer Icon */
const REFEREE_COLORS: Record<
  RefereeSeverity,
  { level: number; color: string; glow: string }
> = {
  Verde: { level: 1, color: "#4CC827", glow: "rgba(76, 200, 39, 0.55)" },
  Azul: { level: 2, color: "#20B0FA", glow: "rgba(32, 176, 250, 0.55)" },
  Amarelo: { level: 3, color: "#FACC15", glow: "rgba(250, 204, 21, 0.55)" },
  Laranja: { level: 4, color: "#F97316", glow: "rgba(249, 115, 22, 0.55)" },
  Vermelho: { level: 5, color: "#EF4444", glow: "rgba(239, 68, 68, 0.65)" },
};

export function RefereeSeverityIcon({
  severity,
  className = "h-10 w-6",
}: {
  severity: RefereeSeverity;
  className?: string;
}) {
  const meta = REFEREE_COLORS[severity];
  const segments = [5, 4, 3, 2, 1];

  return (
    <svg
      viewBox="0 0 28 52"
      className={`${className} shrink-0`}
      style={{ filter: `drop-shadow(0 0 6px ${meta.glow})` }}
      role="img"
      aria-label={`Severidade do árbitro: ${severity}`}
    >
      <rect
        x="7"
        y="3"
        width="14"
        height="34"
        rx="7"
        fill="#051828"
        stroke="#52A3D1"
        strokeWidth="1.6"
      />
      {segments.map((seg, idx) => {
        const active = seg <= meta.level;
        return (
          <rect
            key={seg}
            x="10"
            y={7 + idx * 5.6}
            width="8"
            height="4"
            rx="1.5"
            fill={active ? meta.color : "#14354E"}
          />
        );
      })}
      <circle
        cx="14"
        cy="42"
        r="7.5"
        fill={meta.color}
        stroke="#E2F2FF"
        strokeWidth="1.8"
      />
    </svg>
  );
}

/* 6. Metallic Rank Medal Badge (Gold/Silver/Bronze/Navy) */
export function RankBadge({ rank }: { rank: number }) {
  const style =
    rank === 1
      ? { top: "#FFE382", bottom: "#C98508", text: "#2A1800" }
      : rank === 2
        ? { top: "#F1F5F9", bottom: "#94A3B8", text: "#0F172A" }
        : rank === 3
          ? { top: "#FDBA74", bottom: "#B45309", text: "#271002" }
          : { top: "#1B5E8A", bottom: "#0A2C47", text: "#E2F2FF" };

  return (
    <span
      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/30 font-display text-sm font-extrabold shadow"
      style={{
        background: `linear-gradient(180deg, ${style.top} 0%, ${style.bottom} 100%)`,
        color: style.text,
      }}
    >
      #{rank}
    </span>
  );
}
