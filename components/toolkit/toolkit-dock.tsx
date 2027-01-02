"use client";

import Image from "next/image";
import { type FocusEvent, type KeyboardEvent as ReactKeyboardEvent, memo, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { isStack, mobileMore, mobileShown, opens, toolkit, type ToolkitItem, toolkitLeaves, type ToolkitStack, toolkitStacks } from "@/content/toolkit";
import { ArrowIcon } from "../arrow-icon";
import { GlassPanel } from "../liquid-glass";
import { RippleText } from "../ripple-text";
import { useScrollReveal } from "../use-scroll-reveal";
import { centreIn, createDockMagnifier } from "./dock-magnifier";
import { DockNotes } from "./dock-notes";
import { InterimIcon } from "./interim-icons";
import { DEFAULT_ORDER, useDockDrag } from "./use-dock-drag";
import "./toolkit-dock.css";

type Layout = "dock" | "panel";
/* What's open: a stack, a tool's description, or a description inside a stack */
type View = { stack: string | null; leaf: string | null };

/* Keep in step with the media queries in toolkit-dock.css. In em so enlarged text switches sooner. */
const DOCK_QUERY = "(min-width: 62.5em)";
const VIEWPORT_MARGIN = 16;
const SURFACE_GAP = 10; // between the dock (or a phone's icon) and its tooltip / description
const TOP_BAR = 64; // the pinned name and email
const FOLD_TIME = 600; // a little longer than the grid takes to fold or unfold
const NEAR_RESET = 4; // how many icons, from the right, swell into the Reorganise button

const parentOf = new Map(toolkitLeaves.map((leaf) => [leaf.id, leaf.parent?.id ?? null]));
const stackById = new Map(toolkitStacks.map((stack) => [stack.id, stack]));
/* The tools with a description to open. The others only show their name. */
const describedLeaves = toolkitLeaves.filter(opens);
const leafById = new Map(describedLeaves.map((leaf) => [leaf.id, leaf]));
const itemById = new Map(toolkit.flatMap((group) => group.items.map((item) => [item.id, item])));
const categoryOf = new Map(toolkit.flatMap((group) => group.items.map((item) => [item.id, group.category])));
const nameOf = (id: string) => itemById.get(id)?.name ?? "";
/* The dock's dividers belong to its slots, and stay put when tools are rearranged */
const groupStarts = new Set(toolkit.map((_, index) => toolkit.slice(0, index).reduce((count, group) => count + group.items.length, 0)).slice(1));
const inMore = new Set(mobileMore.map((item) => item.id));
const toolCount = (stack: ToolkitStack) => `${stack.children.length} tools`;

const currentLayout = (): Layout => (window.matchMedia(DOCK_QUERY).matches ? "dock" : "panel");
const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Memoised: there are dozens, and the section renders again for every icon the cursor crosses */
const ToolIcon = memo(function ToolIcon({ id, name, src }: { id: string; name: string; src?: string }) {
  return src ? <Image className="tk-image" src={src} alt="" width={256} height={256} unoptimized draggable={false} /> : <InterimIcon id={id} name={name} />;
});

function ReloadIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Toolkit: one compact dock of the tools I use. Wide screens get a glass dock with
 * magnifying icons, tooltips that grow into descriptions, and stacks that unpack
 * into a smaller dock. Narrower ones get a labelled grid, two rows of three until "See
 * more" unfolds the rest, whose panel turns into each stack, with the same descriptions
 * popping out of the icons. Tools without a description show their name and open nothing. Both read content/toolkit.ts and share one state, so
 * resizing keeps whatever is open; CSS shows one layout at a time. The dock's icons can also be dragged into a new order,
 * which lasts until the page is reloaded; the grid always keeps the original one. The
 * handwritten notes around the dock fade while its icons are out of order.
 */
export function ToolkitDock({ icons }: { icons: Record<string, string> }) {
  const { ref: sectionRef, isVisible } = useScrollReveal<HTMLElement>(0.2);
  const stageRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  /* Where the open description is (or is heading), in the window */
  const surfaceBoxRef = useRef<{ top: number; bottom: number } | null>(null);
  const [magnifier] = useState(createDockMagnifier);

  const [view, setView] = useState<View>({ stack: null, leaf: null });
  /* The grid's "See more". It folds away while a stack is open, and comes back after. */
  const [expanded, setExpanded] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  /* After closing something, the tooltip stays away until the pointer or focus moves on */
  const [suppressed, setSuppressed] = useState(false);
  /* Said aloud by screen readers after a change that opens nothing */
  const [note, setNote] = useState("");

  /* Where focus goes once the new view is up, and whether to bring that view on screen */
  const focusNextRef = useRef<string | null>(null);
  const keepInViewRef = useRef(false);
  const restoringFocusRef = useRef(false);
  /* A tap or swipe that has just closed something is spent: the click a phone sends after
     it would land on whatever icon reappeared under the finger. Cleared by the next press. */
  const spentPressRef = useRef(false);

  const { stack, leaf } = view;
  const unfolded = expanded && !stack;
  const pointedAt = hovered ?? focused;
  const inCurrentRow = pointedAt !== null && (parentOf.get(pointedAt) ?? null) === stack;
  const tip = leaf === null && !suppressed && inCurrentRow ? pointedAt : null;

  /* ---------- Moving between views ---------- */
  const show = useCallback((next: View, focus: string | null, keepInView = true) => {
    focusNextRef.current = focus;
    keepInViewRef.current = keepInView;
    setSuppressed(true);
    setNote("");
    setView(next);
  }, []);

  const activate = (item: ToolkitItem) => {
    if (inMore.has(item.id)) setExpanded(true); // so it's still on show if the dock becomes the grid
    if (isStack(item)) {
      setHovered(null);
      show({ stack: item.id, leaf: null }, `${currentLayout()}-back-${item.id}`);
    } else {
      const closing = leaf === item.id;
      show({ stack, leaf: closing ? null : item.id }, null, !closing);
    }
  };

  const closeStack = useCallback(() => {
    setHovered(null);
    show({ stack: null, leaf: null }, stack && `${currentLayout()}-item-${stack}`);
  }, [show, stack]);

  const toggleMore = (event: ReactMouseEvent<HTMLButtonElement>) => {
    // From the keyboard, focus moves on to the first tool to have appeared that opens
    show({ stack: null, leaf: null }, !expanded && event.detail === 0 ? `panel-item-${mobileMore.find(opens)?.id}` : null, false);
    setNote(expanded ? "" : `${mobileMore.length} more tools shown.`);
    setExpanded(!expanded);
    // Folding up takes the button with it, so the page goes back to the top of the panel
    const above = (panelRef.current?.getBoundingClientRect().top ?? 0) - TOP_BAR - VIEWPORT_MARGIN;
    if (expanded && above < 0) window.scrollBy({ top: above, behavior: prefersReducedMotion() ? "instant" : "smooth" });
  };

  /* While the grid folds, the browser mustn't scroll to hold whatever is below it in place */
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("overflow-anchor", "none");
    const timer = window.setTimeout(() => root.style.removeProperty("overflow-anchor"), FOLD_TIME);
    return () => window.clearTimeout(timer);
  }, [unfolded]);

  /* Up exactly one level: description → its stack → everything */
  const goUp = useCallback(() => {
    if (leaf) show({ stack, leaf: null }, null, false);
    else if (stack) closeStack();
  }, [closeStack, leaf, show, stack]);

  /* ---------- Rearranging the dock ---------- */
  const { order, reordered, dragging, onPointerDown, swap, reset } = useDockDrag(magnifier, {
    onStart: () => {
      setHovered(null);
      show({ stack: null, leaf: null }, null, false);
    },
    onSwap: useCallback((id: string, other: string) => setNote(`${nameOf(id)} swapped places with ${nameOf(other)}.`), []),
    onEnd: (x, y, pointerType) => {
      spentPressRef.current = true; // the click that follows isn't one
      const row = dockRef.current?.querySelector("[data-view='main']")?.getBoundingClientRect();
      if (!row || pointerType === "touch" || x < row.left || x > row.right || y < row.top || y > row.bottom) return;
      setHovered(magnifier.point("main", x - row.left));
      setSuppressed(true);
    },
  });

  /* The same from the keyboard: Shift and an arrow swap an icon with its neighbour */
  const onRowKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
    const id = event.target instanceof HTMLElement ? event.target.dataset.item : undefined;
    if (!step || !event.shiftKey || !id || dragging) return;
    event.preventDefault();
    const other = order[order.indexOf(id) + step];
    if (!other) return;
    if (leaf) show({ stack, leaf: null }, null, false);
    swap(id, other);
    magnifier.focus(id);
  };

  const onReset = (event: ReactMouseEvent<HTMLButtonElement>) => {
    if (!prefersReducedMotion()) event.currentTarget.querySelector("svg")?.animate([{ rotate: "0deg" }, { rotate: "360deg" }], { duration: 600, easing: "cubic-bezier(.3, 0, .2, 1)" });
    // The button is about to go, so keyboard focus moves on to the dock
    if (event.detail === 0) {
      restoringFocusRef.current = true;
      dockRef.current?.querySelector<HTMLElement>(`[data-item="${DEFAULT_ORDER[0]}"]`)?.focus({ preventScroll: true });
      restoringFocusRef.current = false;
    }
    reset();
    setNote("The dock is back in its original order.");
  };

  /* Focus follows the view, but only if it was in here to begin with */
  useLayoutEffect(() => {
    const section = sectionRef.current;
    const target = focusNextRef.current;
    focusNextRef.current = null;
    if (!section || !target || !section.contains(document.activeElement)) return;
    restoringFocusRef.current = true;
    section.querySelector<HTMLElement>(`[data-tk="${target}"]`)?.focus({ preventScroll: true });
    restoringFocusRef.current = false;
  }, [sectionRef, view]);

  /* Escape, and a click or tap outside, each go up one level */
  useEffect(() => {
    if (!stack && !leaf && !tip) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (stack || leaf) goUp();
      else setSuppressed(true);
    };

    /* Pointer events rather than click: phones don't send clicks for taps on empty
       space, and this way a scroll or a drag is never mistaken for a tap */
    const isOutside = ({ target }: PointerEvent) => {
      if (!(target instanceof Element)) return true;
      // The grid fills most of a phone, so the gaps between its icons close a description too,
      // and so do icons that have none of their own
      if (leaf && target.closest(".tk-panel, div.tk-button")) return !target.closest("button");
      return !target.closest("[data-tk-inside]");
    };
    let start: { x: number; y: number } | null = null;
    const onPointerDown = (event: PointerEvent) => {
      start = event.isPrimary && event.button === 0 && isOutside(event) ? { x: event.clientX, y: event.clientY } : null;
    };
    const onPointerUp = (event: PointerEvent) => {
      const tapped = start && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 10;
      start = null;
      if (tapped && isOutside(event)) {
        spentPressRef.current = true;
        goUp();
        keepInViewRef.current = false; // the tap may be following a link elsewhere on the page
      }
    };
    const onPointerCancel = () => (start = null);

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("pointerup", onPointerUp);
    document.addEventListener("pointercancel", onPointerCancel);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointerup", onPointerUp);
      document.removeEventListener("pointercancel", onPointerCancel);
    };
  }, [goUp, leaf, stack, tip]);

  /* ---------- Measuring ---------- */
  /* Fits the glass to the current view, and tells each stack's tools how far away the
     icon they come out of is */
  const measure = useCallback(() => {
    const dock = dockRef.current;
    const panel = panelRef.current;
    magnifier.update(stack ?? "main", leaf);
    const main = panel?.querySelector<HTMLElement>("[data-view='main']");
    const active = stack ? panel?.querySelector<HTMLElement>(`[data-view="${stack}"]`) : main;
    const row = dock?.querySelector<HTMLElement>("[data-view='main']");
    if (row?.offsetWidth) dock?.style.setProperty("--row-width", `${row.offsetWidth}px`);
    // While the grid folds or unfolds the glass is measured every frame, so it mustn't ease as well
    if (panel) panel.dataset.folding = String(!stack && Boolean(moreRef.current?.getAnimations().length));
    if (active?.offsetHeight) {
      panel?.style.setProperty("--glass-height", `${active.offsetHeight}px`);
      panel?.style.setProperty("--view-height", `${active.offsetHeight - (stack ? 0 : (moreRef.current?.offsetHeight ?? 0))}px`);
    }
    for (const root of [dock, panel]) {
      if (!root?.offsetWidth) continue; // the layout that isn't showing
      root.querySelectorAll<HTMLElement>("[data-from]").forEach((element) => {
        const source = root.querySelector<HTMLElement>(`[data-slot="${element.dataset.from}"]`);
        if (!source) return;
        const from = centreIn(source, root);
        const to = centreIn(element.querySelector<HTMLElement>("[data-slot]") ?? element, root);
        element.style.setProperty("--from-x", `${from.x - to.x}px`);
        element.style.setProperty("--from-y", `${from.y - to.y}px`);
      });
      // Only animate changes, not the first measurement
      if (!root.dataset.ready) requestAnimationFrame(() => (root.dataset.ready = "true"));
    }
  }, [leaf, magnifier, stack]);

  /* The one floating surface: a tooltip that grows into a description. It hangs off the
     whole dock on wide screens, and off the tapped icon on phones and tablets. */
  const placeSurface = useCallback(() => {
    const stage = stageRef.current;
    const dock = dockRef.current;
    const panel = panelRef.current;
    const surface = surfaceRef.current;
    if (!stage || !dock || !panel || !surface) return;
    const id = leaf ?? tip;
    // Usually there's nothing to place, and this runs on every scroll: don't measure for it
    if (!id) {
      surface.dataset.open = "false";
      surfaceBoxRef.current = null;
      return;
    }
    const onDock = dock.offsetWidth > 0;
    const layer = surface.querySelector<HTMLElement>(`[data-layer="${leaf ? "detail" : "tip"}-${id}"]`);

    /* What it points at, measured within the stage and ignoring any animation under way */
    let anchor: { x: number; top: number; bottom: number } | null = null;
    if (onDock) {
      const place = magnifier.locate(id);
      // A tooltip rides on its icon as it swells; a description settles over where the icon rests
      if (place) anchor = { x: dock.offsetLeft + (leaf ? place.rest : place.centre), top: dock.offsetTop - (leaf ? 0 : place.rise), bottom: dock.offsetTop + dock.offsetHeight };
    } else if (leaf) {
      const button = panel.querySelector<HTMLElement>(`[data-item="${leaf}"]`);
      if (button) {
        const { x, y } = centreIn(button, stage);
        anchor = { x, top: y - button.offsetHeight / 2, bottom: y + button.offsetHeight / 2 };
      }
    }
    if (!layer || !anchor) {
      surface.dataset.open = "false";
      surfaceBoxRef.current = null;
      return;
    }

    const width = layer.offsetWidth;
    const height = layer.offsetHeight;
    const bounds = stage.getBoundingClientRect();
    const min = VIEWPORT_MARGIN - bounds.left;
    const max = document.documentElement.clientWidth - VIEWPORT_MARGIN - width - bounds.left;
    const left = Math.max(min, Math.min(anchor.x - width / 2, max));

    // Above unless there's no room there; the space below stops at the navigation pill
    const styles = getComputedStyle(stage);
    const pill = parseFloat(styles.getPropertyValue("--glass-nav-height")) + parseFloat(styles.getPropertyValue("--glass-nav-offset"));
    const needed = height + SURFACE_GAP + VIEWPORT_MARGIN - 1; // less a pixel for rounding
    const above = bounds.top + anchor.top - TOP_BAR;
    const below = window.innerHeight - bounds.top - anchor.bottom - pill;
    const wasOpen = surface.dataset.open === "true";
    const fits = { above: above >= needed, below: below >= needed };
    let side: "above" | "below" = "above";
    // In a phone's stack it would cover the Back button and intro; the page is nudged up if it needs room
    if (!onDock && stack) side = "below";
    else if (wasOpen && surface.dataset.id === id && surface.dataset.side === "below" && fits.below) side = "below"; // stay put while it fits
    else if (!fits.above && (fits.below || below > above)) side = "below";
    const edge = side === "above" ? anchor.top - SURFACE_GAP : anchor.bottom + SURFACE_GAP;
    const top = bounds.top + (side === "above" ? edge - height : edge);
    surfaceBoxRef.current = { top, bottom: top + height };

    // Appearing, or swapping sides, starts in place rather than sliding over
    const jump = !wasOpen || surface.dataset.side !== side;
    if (jump) surface.style.transition = "none";
    surface.dataset.side = side;
    surface.dataset.id = id;
    surface.style.width = `${width}px`;
    surface.style.height = `${height}px`;
    surface.style.translate = `${left}px ${edge}px`;
    surface.style.setProperty("--arrow", `${Math.max(18, Math.min(anchor.x - left, width - 18))}px`);
    if (jump) {
      void surface.offsetWidth;
      surface.style.transition = "";
      if (wasOpen) surface.animate([{ opacity: 0 }, { opacity: 1 }], 150);
    }
    surface.dataset.open = "true";
  }, [leaf, magnifier, stack, tip]);

  /* The zoom redraws the dock every frame while it moves; the tooltip keeps up with it */
  useLayoutEffect(() => {
    const dock = dockRef.current;
    if (!dock) return;
    magnifier.attach(dock, () => {
      if (!leaf) placeSurface();
    });
    return magnifier.detach;
  }, [leaf, magnifier, placeSurface]);

  useLayoutEffect(() => {
    measure();
    placeSurface();
    const update = () => {
      measure();
      placeSurface();
    };
    const observer = new ResizeObserver(update);
    stageRef.current?.querySelectorAll(".tk-dock, .tk-panel, [data-view], [data-layer]").forEach((element) => observer.observe(element));
    window.addEventListener("resize", update);
    window.addEventListener("scroll", placeSurface, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", placeSurface);
    };
  }, [measure, order, placeSurface]);

  /* Phones: if what just opened sits off screen (or under the pinned bars), nudge the page to it */
  useEffect(() => {
    const panel = panelRef.current;
    if (!keepInViewRef.current || !panel?.offsetHeight) return;
    keepInViewRef.current = false;
    let box = leaf ? surfaceBoxRef.current : null;
    if (!leaf && stack) {
      const active = panel.querySelector<HTMLElement>(`[data-view="${stack}"]`);
      const main = panel.querySelector<HTMLElement>("[data-view='main']");
      if (!active || !main) return;
      // Where it will settle: centred in the panel, once "See more" has folded away
      const settled = Math.max(active.offsetHeight, main.offsetHeight - (moreRef.current?.offsetHeight ?? 0));
      const top = panel.getBoundingClientRect().top + (settled - active.offsetHeight) / 2;
      box = { top, bottom: top + active.offsetHeight };
    }
    if (!box) return;
    const above = box.top - TOP_BAR - VIEWPORT_MARGIN;
    const below = box.bottom - (window.innerHeight - 100);
    const delta = above < 0 ? above : Math.min(Math.max(below, 0), above);
    if (delta) window.scrollBy({ top: delta, behavior: prefersReducedMotion() ? "instant" : "smooth" });
  }, [leaf, stack]);

  /* ---------- Hover: icons swell under the cursor, as in the macOS Dock ---------- */
  const onRowPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch" || dragging) return;
    const row = event.currentTarget;
    const id = magnifier.point(row.dataset.view ?? "", event.clientX - row.getBoundingClientRect().left);
    if (id !== hovered) {
      setHovered(id);
      setSuppressed(false);
    }
  };

  const onRowPointerLeave = () => {
    if (dragging) return;
    magnifier.leave();
    if (hovered === null) return;
    setHovered(null);
    setSuppressed(false);
  };

  const onDockFocus = (event: FocusEvent<HTMLDivElement>) => {
    const id = event.target.dataset.item;
    const visible = id && event.target.matches(":focus-visible") ? id : null;
    setFocused(visible);
    if (visible) magnifier.focus(visible);
    if (!restoringFocusRef.current) setSuppressed(false);
  };

  const onDockBlur = () => {
    if (focused) magnifier.leave();
    setFocused(null);
  };

  /* ---------- Touch: a deliberate swipe right goes back ---------- */
  const swipeRef = useRef<{ x: number; y: number } | null>(null);
  const onStagePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    // Starts at the very edge belong to the browser's own back gesture
    swipeRef.current = event.pointerType === "touch" && event.isPrimary && event.clientX > 28 ? { x: event.clientX, y: event.clientY } : null;
  };
  const onStagePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = swipeRef.current;
    swipeRef.current = null;
    if (!start || (!stack && !leaf) || currentLayout() !== "panel") return;
    const dx = event.clientX - start.x;
    if (dx < 60 || dx < Math.abs(event.clientY - start.y) * 1.6) return;
    spentPressRef.current = true;
    goUp();
  };

  /* ---------- Rendering ---------- */
  const renderTool = (item: ToolkitItem, layout: Layout) => {
    const family = isStack(item);
    const open = family ? stack === item.id : leaf === item.id;
    const shared = {
      className: "tk-button",
      "data-item": item.id,
      "data-from": parentOf.get(item.id) ?? undefined,
      "aria-label": family ? `${item.name}, ${toolCount(item)}` : item.name,
      "aria-description": layout === "dock" ? categoryOf.get(item.id) : undefined,
      "aria-keyshortcuts": layout === "dock" && !parentOf.get(item.id) ? "Shift+ArrowLeft Shift+ArrowRight" : undefined,
    };
    const face = (
      <>
        <span className={`tk-icon${family ? " tk-icon--stack" : ""}`} data-slot={item.id}>
          <ToolIcon id={item.id} name={item.name} src={icons[item.id]} />
        </span>
        {layout === "panel" && <span className="tk-button__label">{item.short ?? item.name}</span>}
      </>
    );
    // Nothing to open, so not a button. On the dock it still takes focus, for its tooltip and to be rearranged.
    if (!opens(item)) {
      return (
        <div key={item.id} {...shared} role="img" tabIndex={layout === "dock" ? 0 : undefined}>
          {face}
        </div>
      );
    }
    return (
      <button
        key={item.id}
        {...shared}
        type="button"
        data-tk={`${layout}-item-${item.id}`}
        data-open={open}
        aria-expanded={open}
        aria-controls={family ? `tk-${layout}-${item.id}` : `tk-detail-${item.id}`}
        onClick={() => activate(item)}
      >
        {face}
        <span className="tk-button__dot" aria-hidden="true" />
      </button>
    );
  };

  const renderBack = (layout: Layout, from: string) => (
    <button
      type="button"
      className="tk-back"
      data-tk={`${layout}-back-${from}`}
      aria-label="Back to all tools"
      onClick={closeStack}
    >
      <ArrowIcon direction="left" />
      Back
    </button>
  );

  const openLeaf = leaf ? leafById.get(leaf) : undefined;
  const openStack = stack ? stackById.get(stack) : undefined;
  /* The last few icons swell over the Reorganise button, so it steps back while they do */
  const resetCovered = !leaf && pointedAt !== null && order.indexOf(pointedAt) >= order.length - NEAR_RESET;
  const announcement = openLeaf
    ? `${openLeaf.name}. ${openLeaf.description}`
    : openStack
      ? `${openStack.name}, ${toolCount(openStack)}. ${openStack.intro}`
      : note;

  return (
    <section
      ref={sectionRef}
      className={`toolkit${isVisible ? " toolkit--revealed" : ""}`}
      aria-labelledby="toolkit-title"
      onPointerDownCapture={() => (spentPressRef.current = false)}
      onKeyDownCapture={() => (spentPressRef.current = false)}
      onClickCapture={(event) => {
        if (!spentPressRef.current) return;
        spentPressRef.current = false;
        event.stopPropagation();
      }}
    >
      <h2 id="toolkit-title" className="toolkit__title">
        <RippleText text="What’s on my dock?" />
      </h2>

      {/* Every line shares one cell, so opening a stack never moves the dock */}
      <div className="toolkit__lines">
        <p className="toolkit__line" data-active={!stack}>
          A few of the tools I use to design, animate and build.
        </p>
        {toolkitStacks.map((item) => (
          <div key={item.id} className="toolkit__line toolkit__line--stack" data-active={stack === item.id}>
            <h3>{item.name}</h3>
            <p>{item.intro}</p>
          </div>
        ))}
      </div>

      <div
        ref={stageRef}
        className="tk-stage"
        onPointerDown={onStagePointerDown}
        onPointerUp={onStagePointerUp}
        onPointerCancel={() => (swipeRef.current = null)}
      >
        {/* Wide screens: the dock */}
        <div ref={dockRef} className="tk-dock" onFocus={onDockFocus} onBlur={onDockBlur} data-pill-avoid>
          <GlassPanel className="tk-glass" radius={26} data-tk-inside />
          <DockNotes shown={!stack && !dragging && !reordered} />
          <div
            className="tk-row"
            role="group"
            aria-label="Tools"
            data-view="main"
            data-active={!stack}
            inert={Boolean(stack)}
            data-tk-inside
            onPointerDown={onPointerDown}
            onPointerMove={onRowPointerMove}
            onPointerLeave={onRowPointerLeave}
            onKeyDown={onRowKeyDown}
          >
            {order.flatMap((id, slot) => {
              const item = itemById.get(id);
              if (!item) return [];
              const tool = renderTool(item, "dock");
              return groupStarts.has(slot) ? [<span key={`divider-${slot}`} className="tk-divider" aria-hidden="true" />, tool] : [tool];
            })}
          </div>
          <button
            type="button"
            className="tk-reset"
            data-tk="dock-reset"
            data-tk-inside
            data-shown={reordered && !stack && !dragging}
            data-covered={resetCovered}
            data-behind={Boolean(leaf)}
            onClick={onReset}
          >
            <ReloadIcon />
            Reorganise
          </button>
          {toolkitStacks.map((item) => (
            <div
              key={item.id}
              id={`tk-dock-${item.id}`}
              className="tk-row tk-row--stack"
              role="group"
              aria-label={item.name}
              data-view={item.id}
              data-active={stack === item.id}
              inert={stack !== item.id}
              data-tk-inside
              onPointerMove={onRowPointerMove}
              onPointerLeave={onRowPointerLeave}
            >
              {renderBack("dock", item.id)}
              <span className="tk-divider" aria-hidden="true" />
              <div className="tk-group">{item.children.map((child) => renderTool(child, "dock"))}</div>
            </div>
          ))}
        </div>

        {/* Phones and tablets: the grid, whose panel becomes each stack. It keeps the grid's
            height while the glass shrinks, and only grows for a stack that needs more. */}
        <div ref={panelRef} className="tk-panel">
          <GlassPanel className="tk-glass" radius={32} data-tk-inside data-pill-avoid />
          <div className="tk-view" data-view="main" data-active={!stack} inert={Boolean(stack)} data-tk-inside>
            <div className="tk-grid">{mobileShown.map((item) => renderTool(item, "panel"))}</div>
            <div ref={moreRef} id="tk-more" className="tk-more" data-open={unfolded} inert={!unfolded}>
              <div className="tk-more__clip">
                <div className="tk-grid">{mobileMore.map((item) => renderTool(item, "panel"))}</div>
              </div>
            </div>
            <button
              type="button"
              className="tk-more-button"
              data-tk="panel-more"
              aria-expanded={expanded}
              aria-controls="tk-more"
              onClick={toggleMore}
            >
              {expanded ? "See less" : "See more"}
            </button>
          </div>
          {toolkitStacks.map((item) => {
            const active = stack === item.id;
            return (
              <div key={item.id} id={`tk-panel-${item.id}`} className="tk-view" role="group" aria-label={item.name} data-view={item.id} data-active={active} inert={!active} data-tk-inside>
                {renderBack("panel", item.id)}
                <h3 className="tk-view__title">{item.name}</h3>
                <p className="tk-view__text">{item.intro}</p>
                <div className="tk-view__tools">{item.children.map((child) => renderTool(child, "panel"))}</div>
              </div>
            );
          })}
        </div>

        {/* Shared by both */}
        <div ref={surfaceRef} className="tk-surface" data-open="false" data-side="above" data-kind={leaf ? "detail" : "tip"} data-tk-inside>
          <div className="tk-surface__clip">
            {/* Tooltips only repeat the buttons' own names */}
            {[...toolkitStacks, ...toolkitLeaves].map((item) => (
              <div key={item.id} className="tk-tip" data-layer={`tip-${item.id}`} data-active={tip === item.id} aria-hidden="true">
                {item.name}
                {isStack(item) && <span>{toolCount(item)}</span>}
              </div>
            ))}
            {describedLeaves.map((item) => (
              <div
                key={item.id}
                id={`tk-detail-${item.id}`}
                className="tk-detail"
                role="group"
                aria-labelledby={`tk-detail-${item.id}-name`}
                data-layer={`detail-${item.id}`}
                data-active={leaf === item.id}
              >
                <span className="tk-detail__icon">
                  <ToolIcon id={item.id} name={item.name} src={icons[item.id]} />
                </span>
                <p id={`tk-detail-${item.id}-name`} className="tk-detail__name">
                  {item.name}
                </p>
                <p className="tk-detail__description">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <p className="redesign-sr-only" aria-live="polite">
        {announcement}
      </p>
    </section>
  );
}
