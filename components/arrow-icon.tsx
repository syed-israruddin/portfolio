/** The site's one glyph: a thin round-capped arrow, drawn in the current text colour */
export function ArrowIcon({ direction = "right" }: { direction?: "left" | "right" }) {
  return (
    <svg width="18" height="17" viewBox="0 0 13 12" fill="none" aria-hidden="true" style={direction === "left" ? { transform: "scaleX(-1)" } : undefined}>
      <path d="M1 6h10.5M7 1.5 11.5 6 7 10.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
