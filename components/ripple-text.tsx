"use client";

import { Fragment, useLayoutEffect, useRef } from "react";

/**
 * Text split into letters for the hover width ripple used across the redesign
 * (styles: `.ripple-text` in redesign-canvas.css). Screen readers get the plain
 * text; words never break apart mid-word.
 *
 * Widening letters makes a line longer, which could push its last word onto the
 * next line mid-hover. So once laid out at rest, the line breaks are pinned where
 * they fell (re-measured whenever the page resizes or fonts load): hovering can
 * only stretch a line, never re-wrap it.
 */
export function RippleText({ text }: { text: string }) {
  const rootRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const pinLines = () => {
      const spaces = root.querySelectorAll<HTMLElement>(".ripple-text__space");
      // Let the text wrap naturally, see where each word lands, then pin those breaks
      root.classList.remove("ripple-text--pinned");
      spaces.forEach((space) => delete space.dataset.break);
      spaces.forEach((space) => {
        const before = space.previousElementSibling as HTMLElement | null;
        const after = space.nextElementSibling as HTMLElement | null;
        if (before && after && after.offsetTop > before.offsetTop + before.offsetHeight / 2) space.dataset.break = "";
      });
      root.classList.add("ripple-text--pinned");
    };

    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(pinLines);
    };

    pinLines();
    let lastWidth = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth === lastWidth) return; // phones resize the height while scrolling
      lastWidth = window.innerWidth;
      schedule();
    };
    window.addEventListener("resize", onResize);
    document.fonts?.ready.then(schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
    };
  }, [text]);

  return (
    <>
      <span className="redesign-sr-only">{text}</span>
      <span ref={rootRef} className="ripple-text" aria-hidden="true">
        {text.split(" ").map((word, wordIndex) => (
          <Fragment key={wordIndex}>
            {wordIndex > 0 && <span className="ripple-text__space"> </span>}
            <span className="ripple-text__word">
              {[...word].map((letter, index) => (
                <span key={index} className="ripple-text__letter">
                  {letter}
                </span>
              ))}
            </span>
          </Fragment>
        ))}
      </span>
    </>
  );
}
