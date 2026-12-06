"use client";

import { type CSSProperties, type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import "./designers-eye.css";

type Position = { x: number; y: number }; // the circle's centre, as fractions of the area's inner width / height
type Result = { distance: number; verdict: string };

const verdicts: [limit: number, verdict: string][] = [
  [.5, "Up to my standards, well done."],
  [2, "You’re making me nervous, almost there..."],
  [5, "You’ve got a designer’s eye."],
  [10, "Close. Very Close. But not close enough."],
  [20, "Uhm try harder bc what the freaky."],
  [Infinity, "Yeah that’s gotta be on purpose."],
];

/* Somewhere clearly off-centre, kept clear of the edges */
function randomStart(): Position {
  for (;;) {
    const x = .12 + Math.random() * .76;
    const y = .2 + Math.random() * .6;
    if (Math.abs(x - .5) > .2 || Math.abs(y - .5) > .22) return { x, y };
  }
}

/**
 * "The Designer's Eye" — a footer Easter egg. Drag the circle to what looks like
 * the exact centre of the area; letting go reveals the true centre and how many
 * CSS pixels off it you were. Works with mouse, touch and keyboard (arrow keys
 * nudge 1px, Shift + arrows 10px, Enter places).
 */
export function DesignersEye() {
  const areaRef = useRef<HTMLDivElement>(null);
  const circleRef = useRef<HTMLButtonElement>(null);
  const retryRef = useRef<HTMLButtonElement>(null);
  const [position, setPosition] = useState<Position | null>(null);
  const positionRef = useRef<Position | null>(null);
  const grabRef = useRef<{ dx: number; dy: number; pointerId: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [shown, setShown] = useState<Result | null>(null); // stays put while the result fades out

  const place = (next: Position) => {
    positionRef.current = next;
    setPosition(next);
  };

  // Random start on the client only, so the server and browser render the same markup
  useEffect(() => {
    const frame = requestAnimationFrame(() => place(randomStart()));
    return () => cancelAnimationFrame(frame);
  }, []);

  /* The area's inner box (inside its border) — the circle is positioned within it */
  const measure = () => {
    const area = areaRef.current;
    const circle = circleRef.current;
    if (!area || !circle) return null;
    const rect = area.getBoundingClientRect();
    return {
      left: rect.left + area.clientLeft,
      top: rect.top + area.clientTop,
      width: area.clientWidth,
      height: area.clientHeight,
      radius: circle.offsetWidth / 2,
    };
  };

  /* Move the circle's centre to (x, y) px inside the area, never past its edges */
  const moveTo = (x: number, y: number) => {
    const box = measure();
    if (!box) return;
    const clamp = (value: number, size: number) => Math.min(Math.max(value, box.radius), size - box.radius);
    place({ x: clamp(x, box.width) / box.width, y: clamp(y, box.height) / box.height });
  };

  /* Distance in CSS px between the circle's centre and the area's true centre */
  const judge = () => {
    const box = measure();
    const current = positionRef.current;
    if (!box || !current) return;
    const distance = Math.hypot((current.x - .5) * box.width, (current.y - .5) * box.height);
    const next = { distance, verdict: verdicts.find(([limit]) => distance <= limit)![1] };
    setResult(next);
    setShown(next);
  };

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (result || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    // Keep the point that was grabbed under the pointer, so the circle doesn't jump
    grabRef.current = {
      dx: event.clientX - (rect.left + rect.width / 2),
      dy: event.clientY - (rect.top + rect.height / 2),
      pointerId: event.pointerId,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.focus({ preventScroll: true });
    setDragging(true);
  };

  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const grab = grabRef.current;
    const box = measure();
    if (!grab || grab.pointerId !== event.pointerId || !box) return;
    moveTo(event.clientX - grab.dx - box.left, event.clientY - grab.dy - box.top);
  };

  const onPointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    if (grabRef.current?.pointerId !== event.pointerId) return;
    grabRef.current = null;
    setDragging(false);
    if (event.type === "pointerup") judge();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (result) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      judge();
      requestAnimationFrame(() => retryRef.current?.focus());
      return;
    }
    const step = event.shiftKey ? 10 : 1;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const move = moves[event.key];
    const box = measure();
    const current = positionRef.current;
    if (!move || !box || !current) return;
    event.preventDefault();
    moveTo(current.x * box.width + move[0], current.y * box.height + move[1]);
  };

  const tryAgain = () => {
    setResult(null);
    setResetting(true); // the circle glides to its new spot instead of jumping
    place(randomStart());
    circleRef.current?.focus({ preventScroll: true });
    window.setTimeout(() => setResetting(false), 700);
  };

  const distanceLabel = shown ? (shown.distance < .05 ? "0px" : `${shown.distance.toFixed(1)}px`) : "";
  const style = position ? ({ "--eye-x": position.x, "--eye-y": position.y } as CSSProperties) : undefined;

  return (
    <section
      className={`eye${dragging ? " eye--dragging" : ""}${resetting ? " eye--resetting" : ""}${result ? " eye--revealed" : ""}`}
      aria-label="The Designer’s Eye: a centring game"
    >
      <div ref={areaRef} className="eye__area" style={style}>
        {/* Only shown after letting go: the true centre */}
        <span className="eye__guide eye__guide--x" aria-hidden="true" />
        <span className="eye__guide eye__guide--y" aria-hidden="true" />
        <span className="eye__centre" aria-hidden="true" />
        {position && (
          <button
            ref={circleRef}
            type="button"
            className="eye__circle"
            aria-label="Circle. Drag it, or move it with the arrow keys and press Enter to place it."
            aria-disabled={result ? true : undefined}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown}
          />
        )}
      </div>

      {/* The instruction and the result share one spot and cross-fade */}
      <div className="eye__status" aria-live="polite">
        <p className="eye__hint" aria-hidden={result ? true : undefined}>
          Drag the circle to the exact centre.
        </p>
        <p className="eye__result" aria-hidden={result ? undefined : true} inert={!result}>
          {shown && (
            <>
              <span className="eye__distance">{distanceLabel} off.</span> {shown.verdict}{" "}
              <button ref={retryRef} type="button" className="eye__retry" onClick={tryAgain}>
                Try again
              </button>
            </>
          )}
        </p>
      </div>
    </section>
  );
}
