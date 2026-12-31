import type { ReactNode } from "react";

/*
 * Drawn tiles for tools with no supplied icon file, on a 64 × 64 artboard. Plain
 * pictograms, not the products' logos. A file named after the id in
 * public/assets/toolkit/ replaces its tile.
 *
 * Figma Motion and Figma Make are the finished pictograms; the rest are interim.
 */
const line = { fill: "none", stroke: "currentColor", strokeWidth: 3.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

type Tile = { tone: "violet" | "amber" | "paper" | "crimson" | "lime" | "clay" | "teal"; art: ReactNode };

const tiles: Record<string, Tile> = {
  /* A curved path between two keyframe diamonds */
  "figma-motion": {
    tone: "violet",
    art: (
      <>
        <path {...line} d="M19 45C35 45 29 19 45 19" />
        <path fill="currentColor" d="m17 37.5 7.5 7.5-7.5 7.5L9.5 45zM47 11.5l7.5 7.5-7.5 7.5-7.5-7.5z" />
      </>
    ),
  },
  /* A pointer and a four-point spark */
  "figma-make": {
    tone: "amber",
    art: (
      <>
        <path fill="currentColor" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" d="m17 23 26.5 10.5-11.5 4-4 11.5z" />
        <path fill="currentColor" d="M44 9c1.1 6.2 2.8 7.9 9 9-6.2 1.1-7.9 2.8-9 9-1.1-6.2-2.8-7.9-9-9 6.2-1.1 7.9-2.8 9-9z" />
      </>
    ),
  },
  /* A spread with columns of text */
  indesign: {
    tone: "crimson",
    art: <path {...line} d="M13 18h38v28H13zM32 18v28M20 26h5M20 32h5M20 38h5M39 26h5M39 32h5" />,
  },
  /* A curve with its handles */
  illustrator: {
    tone: "crimson",
    art: (
      <>
        <path {...line} d="M16 45c0-17 32-17 32 0M14 20h36" />
        <path fill="currentColor" d="M27.5 15.5h9v9h-9zM11.5 41.5h9v9h-9zM43.5 41.5h9v9h-9z" />
        <circle cx="13" cy="20" r="3.5" fill="currentColor" />
        <circle cx="51" cy="20" r="3.5" fill="currentColor" />
      </>
    ),
  },
  /* A picture */
  photoshop: {
    tone: "crimson",
    art: (
      <>
        <path {...line} d="M13 17h38v30H13zM14 42l11-11 8 8 6-6 11 10" />
        <circle cx="40" cy="25.5" r="3" fill="currentColor" />
      </>
    ),
  },
  /* Two overlapping shapes */
  "affinity-designer": {
    tone: "lime",
    art: (
      <>
        <path {...line} d="M14 14h23v23H14z" />
        <circle {...line} cx="39" cy="39" r="12" />
      </>
    ),
  },
  /* A lens and its blades */
  "affinity-photo": {
    tone: "lime",
    art: (
      <>
        <circle {...line} cx="32" cy="32" r="19" />
        <path {...line} d="m32 13 9.5 16.5M48.5 22.5 32 41.5M48.5 41.5h-19M32 51l-9.5-16.5M15.5 41.5 32 22.5M15.5 22.5h19" />
      </>
    ),
  },
  /* A page with a headline and text */
  "affinity-publisher": {
    tone: "lime",
    art: <path {...line} d="M17 12h30v40H17zM24 21h16M24 29h16M24 36h16M24 43h9" />,
  },
  /* A terminal prompt */
  "claude-code": { tone: "clay", art: <path {...line} strokeWidth={4.5} d="m16 21 12 11-12 11M33 44h15" /> },
  /* A pen nib */
  "claude-design": {
    tone: "clay",
    art: (
      <>
        <path {...line} d="M32 12c8 8 13 15 13 23l-6 11H25l-6-11c0-8 5-15 13-23zM32 13v17M25 52h14" />
        <circle cx="32" cy="33" r="3.5" fill="currentColor" />
      </>
    ),
  },
  /* Code in brackets */
  codex: { tone: "paper", art: <path {...line} strokeWidth={4} d="m22 20-12 12 12 12M42 20l12 12-12 12M36 16l-8 32" /> },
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
