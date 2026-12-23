"use client";

import type { Formation } from "@/lib/tactics-types";

type Point = [number, number]; // x (0-100), y (0-140, bottom=GK, top=ST)

const FORMATION_COORDS: Record<Formation, Point[]> = {
  "4-3-3A": [
    [50, 126], // GK
    [16, 102], [38, 106], [62, 106], [84, 102], // DEF
    [28, 74], [72, 74], [50, 56], // MID (2 CM + 1 CAM)
    [18, 30], [50, 22], [82, 30], // ATT
  ],
  "4-3-3B": [
    [50, 126],
    [16, 102], [38, 106], [62, 106], [84, 102],
    [50, 84], [28, 64], [72, 64], // MID (1 CDM + 2 CM)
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
    [50, 86], [24, 68], [76, 68], [50, 52], // Diamond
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
      ? "#10B981"
      : accent === "sky"
        ? "#38BDF8"
        : "#F59E0B";

  return (
    <div className="relative flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-[#081018] p-2.5">
      <svg
        viewBox="0 0 100 140"
        className="h-36 w-28 sm:h-40 sm:w-32"
        role="img"
        aria-label={`Diagrama tático da formação ${formation}`}
      >
        {/* Pitch boundary */}
        <rect
          x="4"
          y="4"
          width="92"
          height="132"
          rx="4"
          fill="#0B1620"
          stroke="#1E2D3D"
          strokeWidth="1.5"
        />
        {/* Halfway line */}
        <line
          x1="4"
          y1="70"
          x2="96"
          y2="70"
          stroke="#1E2D3D"
          strokeWidth="1.2"
        />
        <circle
          cx="50"
          cy="70"
          r="11"
          fill="none"
          stroke="#1E2D3D"
          strokeWidth="1.2"
        />
        {/* Penalty boxes */}
        <rect
          x="24"
          y="4"
          width="52"
          height="18"
          fill="none"
          stroke="#1E2D3D"
          strokeWidth="1.2"
        />
        <rect
          x="24"
          y="118"
          width="52"
          height="18"
          fill="none"
          stroke="#1E2D3D"
          strokeWidth="1.2"
        />

        {/* Players */}
        {points.map(([x, y], idx) => (
          <g key={`${formation}-${idx}`}>
            <circle
              cx={x}
              cy={y}
              r={idx === 0 ? 4.4 : 4.2}
              fill={idx === 0 ? "#F59E0B" : dotFill}
              stroke="#090D12"
              strokeWidth="1.3"
            />
          </g>
        ))}
      </svg>
      <span className="mt-1 font-mono-tabular text-[11px] font-bold tracking-wider text-slate-300">
        {formation}
      </span>
    </div>
  );
}
