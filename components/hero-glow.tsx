"use client";

import { useEffect, useRef } from "react";

/* Resting position of the glow centre, as a fraction of the anchor section (the hero) */
const REST = { x: .5, y: .85 };
/*
 * The glow is a circle. Its diameter starts from the average of the old
 * ellipse's two axes (the canvas width and 1.84 × the hero height), scaled
 * down by SIZE.
 */
const SIZE = .85;
const diameterFor = (width: number, anchorHeight: number) => ((width + anchorHeight * 1.84) / 2) * SIZE;
/* Fraction of the remaining distance covered per 60fps frame — lower is lazier */
const EASE = .08;

/**
 * The lighter red glow behind the redesign canvas (hero + work). It eases
 * towards the cursor anywhere on the canvas and drifts back to its resting spot
 * near the bottom of the hero (the `[data-glow-anchor]` element) when the cursor
 * leaves. The glow is a GPU-composited layer moved with transform, so following
 * the cursor never repaints the gradient.
 */
export function HeroGlow() {
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const glow = glowRef.current;
    const area = glow?.parentElement;
    if (!glow || !area) return;
    const anchor = area.querySelector<HTMLElement>("[data-glow-anchor]") ?? area;

    const rest = () => ({ x: REST.x * area.clientWidth, y: anchor.offsetTop + REST.y * anchor.offsetHeight });
    let target = rest();
    let current = { ...target };
    let radius = 0;
    let pointer: { x: number; y: number } | null = null;
    let frame: number | null = null;
    let lastTime = 0;

    const render = () => {
      // The glow box is centred on its own midpoint
      glow.style.transform = `translate3d(${current.x - radius}px, ${current.y - radius}px, 0)`;
    };

    const layout = () => {
      const diameter = diameterFor(area.clientWidth, anchor.offsetHeight);
      glow.style.width = glow.style.height = `${diameter}px`;
      radius = glow.offsetWidth / 2;
      if (!pointer) target = current = rest();
      render();
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const resize = new ResizeObserver(layout);
      resize.observe(area);
      return () => resize.disconnect();
    }

    const tick = (time: number) => {
      // Frame-rate independent easing: same feel at 60Hz, 120Hz or when throttled
      const frames = lastTime ? Math.min((time - lastTime) / (1000 / 60), 30) : 1;
      lastTime = time;
      const step = 1 - (1 - EASE) ** frames;
      current.x += (target.x - current.x) * step;
      current.y += (target.y - current.y) * step;
      render();
      const settled = Math.abs(target.x - current.x) < .5 && Math.abs(target.y - current.y) < .5;
      if (settled) lastTime = 0;
      frame = settled ? null : requestAnimationFrame(tick);
    };

    const start = () => {
      if (frame === null) frame = requestAnimationFrame(tick);
    };

    const follow = () => {
      if (!pointer) return;
      const { left, top } = area.getBoundingClientRect();
      target = { x: pointer.x - left, y: pointer.y - top };
      start();
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointer = { x: event.clientX, y: event.clientY };
      follow();
    };

    const onPointerLeave = () => {
      pointer = null;
      target = rest();
      start();
    };

    const resize = new ResizeObserver(layout);
    resize.observe(area);
    area.addEventListener("pointermove", onPointerMove);
    area.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("scroll", follow, { passive: true }); // content moves under a still cursor
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      resize.disconnect();
      area.removeEventListener("pointermove", onPointerMove);
      area.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("scroll", follow);
    };
  }, []);

  return <div ref={glowRef} className="redesign-canvas__glow" aria-hidden="true" />;
}
