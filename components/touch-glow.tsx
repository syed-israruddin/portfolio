"use client";

import { useEffect, useRef } from "react";
import "./touch-glow.css";

/*
 * Everything there is to tune about the glow on phones and tablets.
 *
 * `stops` is the path the light takes. Each stop is where its centre sits when that
 * section is in the middle of the screen: `x` and `y` are fractions of the viewport
 * from its top left corner, `size` is relative to the hero's and `intensity` is the
 * light's opacity. To add a section, add a line: the order comes from the page itself,
 * and a stop whose section isn't on the page is skipped.
 */
export const TOUCH_GLOW = {
  stops: [
    { section: ".hero-header", x: .5, y: .85, size: 1, intensity: 1 }, // as HeroGlow rests on desktop
    { section: "#work", x: .8, y: .3, size: .85, intensity: .85 },
    { section: "#about", x: .15, y: .55, size: .85, intensity: .75 }, // the most text, so the dimmest
    { section: ".toolkit", x: .8, y: .75, size: .85, intensity: .85 },
    { section: "#resume", x: .8, y: .5, size: .85, intensity: .8 },
    { section: ".redesign-footer", x: .5, y: .7, size: .95, intensity: .95 }, // higher than the hero's, clear of the fade at the page's end
  ],
  size: .85, // the hero's diameter: this much of the average of the screen's width and 1.84 × its height, as in HeroGlow
  curve: .6, // how much the path bends through each stop: 0 = straight lines, pausing at each; 1 = widest curves
  settle: 650, // ms for the light to catch up once scrolling stops
  drift: { x: 6, y: 5, xDuration: 24, yDuration: 31 }, // % of the viewport either way, and seconds there and back
  breath: { scale: 1.1, duration: 19 }, // largest size, and seconds out and back
  idleRate: 10, // times a second it's moved by those two: steps too small to see, and the screen can rest in between
};

/* Who gets this glow. The first two conditions are repeated in touch-glow.css */
const FOLLOWS_SCROLL = "(hover: none) and (pointer: coarse) and (prefers-reduced-motion: no-preference)";

/* x, y, size and intensity, all around 0–1, so one threshold tells when they have all settled */
type Light = number[];
type Stop = { at: number; light: Light; slope: Light };
const SETTLED = .0004; // under a fifth of a pixel on a phone

/* The scroll position each section is centred at, and how fast the light is changing as it passes */
function measureStops(layer: HTMLElement, path: HTMLElement): Stop[] {
  // Both heights ignore the browser's toolbar sliding away, so the light doesn't jump with it
  const tall = layer.offsetHeight;
  const short = path.offsetHeight;
  const end = Math.max(0, document.documentElement.scrollHeight - tall);

  const stops = TOUCH_GLOW.stops
    .flatMap(({ section, x, y, size, intensity }) => {
      const element = layer.parentElement?.querySelector<HTMLElement>(section);
      if (!element) return [];
      const { top, height } = element.getBoundingClientRect();
      const at = Math.min(Math.max(top + window.scrollY + (height - tall) / 2, 0), end);
      // At the top of the page the toolbar is showing, so that stop is measured on the shorter screen
      return [{ at, light: [x, at === 0 ? (y * short) / tall : y, size, intensity] }];
    })
    .sort((a, b) => a.at - b.at)
    .filter((stop, index, all) => index === all.length - 1 || stop.at < all[index + 1].at);

  return stops.map((stop, index) => {
    const before = stops[index - 1];
    const after = stops[index + 1];
    // Eases away from the first stop and into the last
    const slope = stop.light.map((_, axis) =>
      before && after ? (TOUCH_GLOW.curve * (after.light[axis] - before.light[axis])) / (after.at - before.at) : 0,
    );
    return { ...stop, slope };
  });
}

/* Where the light belongs at a scroll position: a smooth curve (cubic Hermite) through the stops */
function lightAt(stops: Stop[], scroll: number): Light {
  const next = stops.findIndex((stop) => stop.at > scroll);
  if (next === 0) return stops[0].light;
  if (next === -1) return stops[stops.length - 1].light;
  const from = stops[next - 1];
  const to = stops[next];
  const span = to.at - from.at;
  const t = (scroll - from.at) / span;
  const travelled = t * t * (3 - 2 * t);
  return from.light.map(
    (value, axis) =>
      value +
      (to.light[axis] - value) * travelled +
      from.slope[axis] * span * t * (1 - t) ** 2 -
      to.slope[axis] * span * t * t * (1 - t),
  );
}

/* The drift and breathing, which depend only on the time, so they never jump or need keeping in step */
function ambientAt(time: number) {
  const { drift, breath } = TOUCH_GLOW;
  const turn = (duration: number) => ((time / 1000) * 2 * Math.PI) / duration;
  return {
    x: drift.x * Math.sin(turn(drift.xDuration)),
    y: drift.y * Math.sin(turn(drift.yDuration)),
    scale: 1 + ((breath.scale - 1) * (1 - Math.cos(turn(breath.duration)))) / 2,
  };
}

/* Moves the light, by itself and with the scroll, until the returned function is called */
function followScroll(layer: HTMLElement, path: HTMLElement, source: HTMLElement) {
  let stops = measureStops(layer, path);
  if (!stops.length) return () => {};

  /*
   * A critically damped spring: it leaves and arrives gently and never bounces. It pulls
   * on the light itself, not on the scroll position, so a fast flick takes a short cut
   * across the path rather than racing around every bend.
   */
  const stiffness = 5.83 / (TOUCH_GLOW.settle / 1000); // within 2% of the target after `settle`
  const light = [...lightAt(stops, window.scrollY)];
  const velocity = light.map(() => 0);
  const began = performance.now();
  let frame: number | null = null;
  let idle: number | undefined;
  let lastTime = 0;

  const render = () => {
    const [x, y, size, intensity] = light;
    const ambient = ambientAt(performance.now() - began);
    path.style.transform = `translate3d(calc(${x * 100}vw + ${ambient.x * size}vw), calc(${y * 100}lvh + ${ambient.y * size}svh), 0) scale(${size * ambient.scale})`;
    source.style.opacity = String(intensity);
  };

  const tick = (time: number) => {
    // Exact for any time step, so it feels the same at 30, 60 or 120Hz
    const seconds = lastTime ? (time - lastTime) / 1000 : 1 / 60;
    const decay = Math.exp(-stiffness * seconds);
    lastTime = time;
    const target = lightAt(stops, window.scrollY);
    let settled = true;
    target.forEach((goal, axis) => {
      const offset = light[axis] - goal;
      const push = velocity[axis] + stiffness * offset;
      light[axis] = goal + (offset + push * seconds) * decay;
      velocity[axis] = (velocity[axis] - stiffness * push * seconds) * decay;
      if (Math.abs(light[axis] - goal) > SETTLED || Math.abs(velocity[axis]) > SETTLED) settled = false;
    });
    render();
    frame = null;
    if (settled) lastTime = 0;
    else start();
  };

  const start = () => {
    if (frame === null && !document.hidden) frame = requestAnimationFrame(tick);
  };

  const pause = () => {
    window.clearInterval(idle);
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    lastTime = 0;
  };

  const onVisibilityChange = () => {
    pause();
    if (document.hidden) return;
    start();
    idle = window.setInterval(() => {
      if (frame === null) render(); // the scroll is already drawing every frame otherwise
    }, 1000 / TOUCH_GLOW.idleRate);
  };

  // Rotation, resizing, images loading, the dock opening: anything that moves the sections
  const resize = new ResizeObserver(() => {
    stops = measureStops(layer, path);
    start();
  });
  [layer, ...(layer.parentElement?.children ?? [])].forEach((element) => resize.observe(element));

  render();
  onVisibilityChange();
  window.addEventListener("scroll", start, { passive: true });
  document.addEventListener("visibilitychange", onVisibilityChange);
  return () => {
    pause();
    resize.disconnect();
    window.removeEventListener("scroll", start);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    // Back to the resting place in the stylesheet
    path.style.transform = source.style.opacity = "";
  };
}

/**
 * The home page's red glow on phones and tablets, where there is no cursor to follow
 * (HeroGlow does that on desktop). One light, fixed behind the whole page, travels
 * around the screen as its sections scroll by, and drifts and breathes very slowly by
 * itself. It moves every frame only while the page scrolls: each move makes the phone
 * redraw and blur the whole screen, so at rest it takes a few small steps a second
 * instead. With reduced motion it stays still, where it rests in the hero.
 */
export function TouchGlow() {
  const layerRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<HTMLDivElement>(null);
  const sourceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const layer = layerRef.current;
    const path = pathRef.current;
    const source = sourceRef.current;
    if (!layer || !path || !source) return;

    const query = window.matchMedia(FOLLOWS_SCROLL);
    let stop: (() => void) | null = null;
    const update = () => {
      stop?.();
      stop = query.matches ? followScroll(layer, path, source) : null;
    };
    update();
    query.addEventListener("change", update);
    return () => {
      query.removeEventListener("change", update);
      stop?.();
    };
  }, []);

  const { stops, size, breath } = TOUCH_GLOW;
  const style: Record<string, string | number> = {
    "--glow-x": `${stops[0].x * 100}%`,
    "--glow-y": `${stops[0].y * 100}%`,
    "--glow-size": size,
    "--glow-breath": breath.scale,
  };

  return (
    <>
      <div ref={layerRef} className="touch-glow" style={style} aria-hidden="true">
        <div ref={pathRef} className="touch-glow__path">
          <div ref={sourceRef} className="touch-glow__source" />
        </div>
      </div>
      <div className="touch-glow-end" aria-hidden="true" />
    </>
  );
}
