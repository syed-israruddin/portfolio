import type { CSSProperties } from "react";
import { caveat } from "@/app/fonts";
import { toolkit } from "@/content/toolkit";

/*
 * Where each group's note sits and its arrow runs, in px from the middle of the group on
 * the edge of the glass: the top edge for notes above, the bottom edge for those below.
 * Drawn for 16px text, and scaled with it.
 */
type Placement = { side: "above" | "below"; text: [x: number, y: number]; line: string; head: string };
const DRAWN_AT = 16;
const PLACEMENTS: Record<string, Placement> = {
  Design: { side: "above", text: [-92, -40], line: "M-72 -58C-58 -70-38 -81-23 -72C-4 -60 8 -35 7 -9", head: "M-1 -17 7 -8 14 -16" },
  AI: { side: "below", text: [-11, 44], line: "M21 46C37 47 48 35 45 10", head: "M38 18 45 9 53 16" },
  Motion: { side: "above", text: [-14, -33], line: "M24 -42C40 -44 46 -27 34 -9", head: "M32.5 -19 33.5 -8.5 43 -13" },
  "Build & Ship": { side: "below", text: [14, 37], line: "M-62 39C-79 41-92 30-91 10", head: "M-98 18-91 9-83 16" },
};

const slots = toolkit.reduce((count, group) => count + group.items.length, 0);
const notes = toolkit.flatMap((group, index) => {
  const placement = PLACEMENTS[group.category];
  if (!placement) return [];
  const first = toolkit.slice(0, index).reduce((count, before) => count + before.items.length, 0);
  return [
    {
      ...placement,
      id: group.category,
      note: group.note,
      // From the middle of the dock to the middle of the group, in slots and in dividers
      position: { "--slots": first + group.items.length / 2 - slots / 2, "--dividers": index - (toolkit.length - 1) / 2 } as CSSProperties,
    },
  ];
});

/**
 * The handwritten notes around the dock, one per group. They describe the dock as it comes,
 * so they leave once it's rearranged, and otherwise stay put: swollen icons and tooltips
 * simply pass in front. Decorative, as the buttons already say their category.
 */
export function DockNotes({ shown }: { shown: boolean }) {
  return (
    <div className={`tk-notes ${caveat.className}`} data-shown={shown} aria-hidden="true">
      {notes.map(({ id, note, side, text: [x, y], line, head, position }) => (
        <div key={id} className="tk-note" data-side={side} style={position}>
          <span className="tk-note__text" style={{ left: `${x / DRAWN_AT}em`, top: `${y / DRAWN_AT}em` }}>
            {note}
          </span>
          <svg className="tk-note__arrow" width="1em" height="1em" viewBox={`0 0 ${DRAWN_AT} ${DRAWN_AT}`} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <path d={line} />
            <path d={head} />
          </svg>
        </div>
      ))}
    </div>
  );
}
