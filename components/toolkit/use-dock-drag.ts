import { type PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { toolkit } from "@/content/toolkit";
import type { createDockMagnifier } from "./dock-magnifier";

/*
 * Rearranging the dock. Drag an icon over another and hold it there: the one underneath
 * shrinks to show it's about to give way, then the two swap places. Letting go squarely
 * on top of an icon swaps straight away; letting go anywhere else sends the icon home.
 */
const DWELL_MS = 300; // long enough to pass over an icon without disturbing it
const START_DISTANCE = 5; // less than this is still a click
const TOUCH_START_DISTANCE = 9;
/* How much of an icon has to be covered, as a share of it */
const OVER = .35; // for the wait to begin
const DROPPED_ON = .5; // to swap at once when let go

export const DEFAULT_ORDER = toolkit.flatMap((group) => group.items.map((item) => item.id));

const swapped = (order: string[], a: string, b: string) => order.map((id) => (id === a ? b : id === b ? a : id));

type Callbacks = {
  onStart: () => void;
  onSwap: (id: string, other: string) => void;
  /* Where the pointer let go, in the window */
  onEnd: (x: number, y: number, pointerType: string) => void;
};

export function useDockDrag(magnifier: ReturnType<typeof createDockMagnifier>, { onStart, onSwap, onEnd }: Callbacks) {
  const [order, setOrder] = useState(DEFAULT_ORDER);
  const [dragging, setDragging] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);
  useEffect(() => () => stopRef.current?.(), []);

  /* Rendered at once, so the next pointer event already sees the new places */
  const swap = useCallback(
    (id: string, other: string) => {
      flushSync(() => setOrder((current) => swapped(current, id, other)));
      onSwap(id, other);
    },
    [onSwap],
  );

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-item]") : null;
    const icon = button?.querySelector("[data-slot]");
    const id = button?.dataset.item;
    if (!icon || !id || event.button !== 0 || !event.isPrimary) return;
    stopRef.current?.();

    const { pointerId, pointerType, clientX: startX, clientY: startY } = event;
    const box = icon.getBoundingClientRect();
    // Which spot of the icon is held, so that spot stays under the pointer as the icon changes size
    const grip = { x: (startX - box.left) / box.width - .5, y: (startY - box.top) / box.height - .5 };
    const orderBefore = order;
    let last = { x: startX, y: startY };
    let active = false;
    let target: string | null = null;
    let timer = 0;
    /* The icon just swapped with is still partly covered, so it's left alone until the
       pointer moves clear of it, or deliberately back over it */
    let settled: { id: string; across: number } | null = null;

    const aim = (next: string | null) => {
      if (next === target) return;
      window.clearTimeout(timer);
      target = next;
      magnifier.yieldBy(next);
      if (next) timer = window.setTimeout(() => swapWith(next), DWELL_MS);
    };

    const swapWith = (other: string) => {
      aim(null);
      swap(id, other);
      settled = { id: other, across: magnifier.covered().find((tool) => tool.id === other)?.across ?? 0 };
    };

    const look = () => {
      const covered = magnifier.covered();
      const share = (tool: string) => covered.find((candidate) => candidate.id === tool)?.share ?? 0;
      if (settled) {
        const again = covered.find((tool) => tool.id === settled?.id);
        if (!again || again.share < OVER || again.across > Math.min(settled.across + .2, .98)) settled = null;
      }
      const best = covered.filter((tool) => tool.share >= OVER && tool.id !== settled?.id).sort((a, b) => b.share - a.share)[0];
      // Between two icons, keep to the first unless the other is clearly the one meant
      if (best && target && best.id !== target && share(target) >= OVER && best.share < share(target) + .12) return;
      aim(best?.id ?? null);
    };

    const onMove = (move: PointerEvent) => {
      if (move.pointerId !== pointerId) return;
      last = { x: move.clientX, y: move.clientY };
      if (!active) {
        if (Math.hypot(last.x - startX, last.y - startY) < (pointerType === "touch" ? TOUCH_START_DISTANCE : START_DISTANCE)) return;
        active = true;
        document.documentElement.dataset.tkDragging = "true";
        magnifier.grab(id, grip);
        setDragging(true);
        onStart();
      }
      magnifier.drag(last.x, last.y);
      look();
    };

    const stop = () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("blur", finish);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKeyDown, true);
      stopRef.current = null;
      if (!active) return;
      delete document.documentElement.dataset.tkDragging;
      magnifier.yieldBy(null);
      magnifier.release();
    };

    const finish = () => {
      stop();
      if (!active) return;
      setDragging(false);
      onEnd(last.x, last.y, pointerType);
    };

    const onUp = (up: PointerEvent) => {
      if (up.pointerId !== pointerId) return;
      const under = active && target ? magnifier.covered().find((tool) => tool.id === target) : undefined;
      if (under && under.share >= DROPPED_ON) swapWith(under.id);
      finish();
    };
    const onCancel = (cancel: PointerEvent) => {
      if (cancel.pointerId === pointerId) finish();
    };
    const onScroll = () => {
      if (!active) return;
      magnifier.drag(last.x, last.y);
      look();
    };
    /* Escape calls the whole thing off, swaps included */
    const onKeyDown = (key: KeyboardEvent) => {
      if (key.key !== "Escape" || !active) return;
      key.preventDefault();
      key.stopPropagation();
      flushSync(() => setOrder(orderBefore));
      finish();
    };

    stopRef.current = stop;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("blur", finish);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKeyDown, true);
  };

  const reset = useCallback(() => setOrder(DEFAULT_ORDER), []);
  const reordered = order.some((id, index) => id !== DEFAULT_ORDER[index]);
  return { order, reordered, dragging, onPointerDown, swap, reset };
}
