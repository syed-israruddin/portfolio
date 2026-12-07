"use client";

import { type MouseEvent, type ReactNode, useRef } from "react";

const OPEN = { duration: 560, easing: "cubic-bezier(.22, 1, .36, 1)" };
const CLOSE = { duration: 480, easing: "cubic-bezier(.22, 1, .36, 1)" };
const TEXT_FADE_OUT = 200; // matches the panel text's fade in case-study-redesign.css

/**
 * The case study's accordion: plain <details> sections, with the opening and closing
 * animated here so the panel glides open and folds shut in every browser (native
 * <details> just snaps). Closing first fades the text (the `is-closing` class), then
 * folds the panel, and only marks the section closed once it's out of sight.
 */
export function CaseStudyAccordion({ children }: { children: ReactNode }) {
  const animations = useRef(new WeakMap<HTMLDetailsElement, Animation>());

  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    const summary = (event.target as HTMLElement).closest("summary");
    const details = summary?.parentElement;
    if (!summary || !(details instanceof HTMLDetailsElement) || !event.currentTarget.contains(details)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return; // let it snap

    event.preventDefault();
    const running = animations.current.get(details);
    const from = details.getBoundingClientRect().height; // mid-animation too, so a quick re-tap reverses smoothly
    running?.cancel();

    const closing = details.open && !details.classList.contains("is-closing");
    const closedHeight = summary.offsetHeight + (parseFloat(getComputedStyle(details).borderBottomWidth) || 0);
    details.style.overflow = "hidden";

    let to: number;
    if (closing) {
      details.classList.add("is-closing");
      to = closedHeight;
    } else {
      details.classList.remove("is-closing");
      details.open = true; // lay the panel out to find its full height
      to = details.getBoundingClientRect().height;
    }

    const animation = details.animate([{ height: `${from}px` }, { height: `${to}px` }], {
      ...(closing ? CLOSE : OPEN),
      // Closing: give the text a head start fading before the panel folds over it
      delay: closing && !running ? TEXT_FADE_OUT * 0.4 : 0,
      fill: "both",
    });
    animations.current.set(details, animation);
    animation.onfinish = () => {
      if (closing) {
        details.open = false;
        details.classList.remove("is-closing");
      }
      animation.cancel();
      details.style.height = "";
      details.style.overflow = "";
      animations.current.delete(details);
    };
  };

  return (
    <div className="case-study-accordion" onClick={onClick}>
      {children}
    </div>
  );
}
