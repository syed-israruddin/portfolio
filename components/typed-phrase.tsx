"use client";

import { useEffect, useState } from "react";

const TIMING = {
  start: 2700, // wait for the hero intro to finish (see --hh-rest-delay + fade)
  hold: 2600, // how long a finished phrase stays before being erased
  erase: 38, // ms per backspace — quick and even, like a held key
  gap: 380, // pause on the empty slot before typing resumes
  typeMin: 45, // ms per keystroke, randomised for a human rhythm
  typeMax: 105,
};

/**
 * Cycles through phrases as if typed on a keyboard: the current phrase is
 * backspaced character by character, then the next one is typed in.
 * Screen readers only get the first phrase; reduced motion shows it statically.
 */
export function TypedPhrase({ phrases }: { phrases: string[] }) {
  const [text, setText] = useState(phrases[0]);
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    if (phrases.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let timer: number;
    let index = 0;
    let shown = phrases[0];
    const wait = (ms: number, next: () => void) => {
      timer = window.setTimeout(next, ms);
    };

    const erase = () => {
      setTyping(true);
      if (shown.length > 0) {
        shown = shown.slice(0, -1);
        setText(shown);
        wait(TIMING.erase, erase);
        return;
      }
      index = (index + 1) % phrases.length;
      wait(TIMING.gap, type);
    };

    const type = () => {
      const target = phrases[index];
      if (shown.length < target.length) {
        shown = target.slice(0, shown.length + 1);
        setText(shown);
        wait(TIMING.typeMin + Math.random() * (TIMING.typeMax - TIMING.typeMin), type);
        return;
      }
      setTyping(false);
      wait(TIMING.hold, erase);
    };

    wait(TIMING.start + TIMING.hold, erase);
    return () => window.clearTimeout(timer);
  }, [phrases]);

  return (
    <span className="typed-phrase">
      <span className="hero-header__sr-only">{phrases[0]}</span>
      <span aria-hidden="true">
        {text}
        <span className={`typed-phrase__caret${typing ? " typed-phrase__caret--typing" : ""}`} />
      </span>
    </span>
  );
}
