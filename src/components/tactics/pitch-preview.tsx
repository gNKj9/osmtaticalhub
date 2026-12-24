"use client";

import type { Formation } from "@/lib/tactics-types";

type Point = [number, number]; // x (0-100), y (0-140, bottom=GK, top=ST)

const FORMATION_COORDS: Record<Formation, Point[]> = {
  "4-3-3A": [
    [50, 126],
    [16, 102], [38, 106], [62, 106], [84, 102],
    [28, 74], [72, 74], [50, 56],
    [18, 30], [50, 22], [82, 30],
  ],
  "4-3-3B": [
    [50, 126],
    [16, 102], [38, 106], [62, 106], [84, 102],
    [50, 84], [28, 64], [72, 64],
    [18, 30], [50, 22], [82, 30],
  ],
  "4-4-2A": [
    [50, 126],
    [16, 104], [38, 107], [62, 107], [84, 104],
    [16, 70], [39, 72], [61, 72], [84, 70],
    [36, 28], [64, 28],
  ],
  "4-4-2B": [
    [50, 126],
    [16, 104], [38, 107], [62, 107], [84, 104],
    [50, 86], [24, 68], [76, 68], [50, 52],
    [36, 26], [64, 26],
  ],
  "4-5-1": [
    [50, 126],
    [16, 104], [38, 107], [62, 107], [84, 104],
    [50, 86], [16, 66], [38, 68], [62, 68], [84, 66],
    [50, 26],
  ],
  "4-2-3-1": [
    [50, 126],
    [16, 104], [38, 107], [62, 107], [84, 104],
    [36, 84], [64, 84],
    [20, 56], [50, 54], [80, 56],
    [50, 24],
  ],
  "5-4-1A": [
    [50, 126],
    [13, 98], [31, 106], [50, 108], [69, 106], [87, 98],
    [18, 70], [40, 74], [60, 74], [82, 70],
    [50, 26],
  ],
  "5-4-1B": [
    [50, 126],
    [13, 98], [31, 106], [50, 108], [69, 106], [87, 98],
    [50, 86], [24, 68], [76, 68], [50, 52],
    [50, 24],
  ],
  "5-3-1-1": [
    [50, 126],
    [13, 98], [31, 106], [50, 108], [69, 106], [87, 98],
    [26, 72], [50, 76], [74, 72],
    [50, 48],
    [50, 24],
  ],
  "5-2-3A": [
    [50, 126],
    [13, 98], [31, 106], [50, 108], [69, 106], [87, 98],
    [36, 72], [64, 72],
    [20, 32], [50, 24], [80, 32],
  ],
  "5-2-3B": [
    [50, 126],
    [13, 98], [31, 106], [50, 108], [69, 106], [87, 98],
    [50, 82], [50, 60],
    [20, 32], [50, 24], [80, 32],
  ],
  "5-3-2": [
    [50, 126],
    [13, 98], [31, 106], [50, 108], [69, 106], [87, 98],
    [26, 70], [50, 74], [74, 70],
    [36, 28], [64, 28],
  ],
  "3-4-3A": [
    [50, 126],
    [26, 104], [50, 108], [74, 104],
    [16, 72], [50, 82], [84, 72], [50, 56],
    [20, 30], [50, 22], [80, 30],
  ],
  "3-4-3B": [
    [50, 126],
    [26, 104], [50, 108], [74, 104],
    [18, 70], [39, 76], [61, 76], [82, 70],
    [20, 30], [50, 22], [80, 30],
  ],
  "3-3-2-2": [
    [50, 126],
    [26, 104], [50, 108], [74, 104],
    [26, 78], [50, 82], [74, 78],
    [34, 54], [66, 54],
    [36, 26], [64, 26],
  ],
  "6-3-1": [
    [50, 126],
    [12, 96], [27, 105], [42, 108], [58, 108], [73, 105], [88, 96],
    [26, 68], [50, 72], [74, 68],
    [50, 26],
  ],
  "6-3-1A": [
    [50, 126],
    [12, 96], [27, 105], [42, 108], [58, 108], [73, 105], [88, 96],
    [26, 68], [50, 72], [74, 68],
    [50, 26],
  ],
};

interface PitchPreviewProps {
  formation: Formation;
  accent?: "emerald" | "sky" | "amber";
}

export function PitchPreview({
  formation,
  accent = "emerald",
}: PitchPreviewProps) {
  const points = FORMATION_COORDS[formation] ?? FORMATION_COORDS["4-3-3B"];
  const dotFill =
    accent === "emerald"
      ? "#20B0FA"
      : accent === "sky"
        ? "#38C4FF"
        : "#FFB020";

  return (
    <div className="relative flex flex-col items-center justify-center rounded-xl border border-[#3589B8]/55 bg-[#051B2D]/90 p-2.5 shadow-inner">
      <svg
        viewBox="0 0 100 140"
        className="h-40 w-30 rounded-lg sm:h-44 sm:w-34"
        role="img"
        aria-label={`Diagrama tático da formação ${formation}`}
      >
        <defs>
          <linearGradient id="richPitch" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#1E8A3D" />
            <stop offset="50%" stopColor="#167032" />
            <stop offset="100%" stopColor="#0E4F24" />
          </linearGradient>
        </defs>

        {/* Rich Emerald Grass Base */}
        <rect x="2" y="2" width="96" height="136" rx="5" fill="url(#richPitch)" />

        {/* Mowed Grass Stripes */}
        {[0, 2, 4, 6].map((idx) => (
          <rect
            key={idx}
            x="4"
            y={6 + idx * 18}
            width="92"
            height="14"
            fill="#FFFFFF"
            fillOpacity="0.06"
          />
        ))}

        {/* Crisp White Pitch Markings */}
        <rect
          x="5"
          y="5"
          width="90"
          height="130"
          rx="2"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.78"
          strokeWidth="1.4"
        />
        <line
          x1="5"
          y1="70"
          x2="95"
          y2="70"
          stroke="#FFFFFF"
          strokeOpacity="0.72"
          strokeWidth="1.3"
        />
        <circle
          cx="50"
          cy="70"
          r="12"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.72"
          strokeWidth="1.3"
        />
        <circle cx="50" cy="70" r="1.5" fill="#FFFFFF" fillOpacity="0.8" />

        {/* Penalty Boxes */}
        <rect
          x="23"
          y="5"
          width="54"
          height="18"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.72"
          strokeWidth="1.3"
        />
        <rect
          x="23"
          y="117"
          width="54"
          height="18"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.72"
          strokeWidth="1.3"
        />

        {/* Metallic Player Tokens */}
        {points.map(([x, y], idx) => (
          <g key={`${formation}-${idx}`}>
            <circle
              cx={x}
              cy={y + 1.2}
              r={4.7}
              fill="#000000"
              fillOpacity="0.35"
            />
            <circle
              cx={x}
              cy={y}
              r={idx === 0 ? 4.6 : 4.4}
              fill={idx === 0 ? "#F5B82E" : dotFill}
              stroke="#FFFFFF"
              strokeWidth="1.4"
            />
          </g>
        ))}
      </svg>
      <span className="mt-1.5 font-display text-sm font-extrabold tracking-widest text-[#F5B82E] uppercase">
        {formation}
      </span>
    </div>
  );
}
