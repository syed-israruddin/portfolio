import type { ReactNode } from "react";

/*
 * Drawn tiles for tools with no supplied icon file, on a 64 × 64 artboard. Plain
 * pictograms, not the products' logos; a tool without one gets its first two letters.
 * A file named after the id in public/assets/toolkit/ replaces its tile.
 */
const line = { fill: "none", stroke: "currentColor", strokeWidth: 3.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

type Tile = { tone: "paper" | "teal"; art: ReactNode };

const tiles: Record<string, Tile> = {
  /* An easing curve in its frame */
  lottiefiles: { tone: "teal", art: <path {...line} strokeWidth={4.5} d="M15 47c17 0 17-30 34-30" /> },
};

export function InterimIcon({ id, name }: { id: string; name: string }) {
  const tile = tiles[id];
  return (
    <span className="tk-tile" data-tone={tile?.tone ?? "paper"}>
      <svg viewBox="0 0 64 64" focusable="false">
        {tile?.art ?? (
          <text x="32" y="41" textAnchor="middle" fontSize="26" fontWeight="600" fill="currentColor">
            {name.slice(0, 2)}
          </text>
        )}
      </svg>
    </span>
  );
}
