"use client";

import Link from "next/link";
import { Fragment, type MouseEvent, useEffect, useId, useRef, useState } from "react";

/*
 * Figma "Glass" effect on node 757:853
 *   Light -45° / 80% · Refraction 80 · Depth 20 · Dispersion 50 · Frost 4 · Splay 0
 *
 * - Light: a rim + faint inner glow drawn to a canvas, lit by the edge normal (all browsers).
 * - Refraction + dispersion: an SVG displacement filter used as backdrop-filter (Chromium only).
 * - Frost: backdrop blur (everywhere).
 */
const GLASS = {
  lightAngle: 135, // Figma -45° → light from the top-left (math degrees, 90 = up)
  lightIntensity: 0.8,
  depth: 20, // px of bevel from the edge inwards
  refraction: 0.8, // 0–1, scales the maximum displacement
  dispersion: 0.5, // 0–1, spread between the R/G/B displacement
  frost: 2, // Figma frost 4 ≈ CSS blur 2px (Figma blur radius = 2σ)
};

const navigation = [
  { href: "#work", label: "Work" },
  { href: "/#about-me", label: "About" }, // no About section on the redesign yet
  { href: "/resume", label: "Resume" },
] as const;

type NavLabel = (typeof navigation)[number]["label"];

type Maps = { width: number; height: number; light: string; displacement: string | null };

/* Distance to the pill's edge (positive inside) and the outward normal at (px, py). */
function pillGeometry(px: number, py: number, width: number, height: number) {
  const radius = height / 2;
  const dx = px - Math.min(Math.max(px, radius), width - radius);
  const dy = py - radius;
  const distance = Math.hypot(dx, dy) || 1;
  return { edge: radius - distance, nx: dx / distance, ny: dy / distance };
}

function paint(width: number, height: number, scale: number, shade: (px: number, py: number, data: Uint8ClampedArray, index: number) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d");
  if (!context) return null;

  const image = context.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      shade((x + .5) / scale, (y + .5) / scale, image.data, (y * canvas.width + x) * 4);
    }
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

/* R/G encode where to sample the backdrop from: inwards, strongest at the rim. */
function createDisplacementMap(width: number, height: number) {
  return paint(width, height, 1, (px, py, data, index) => {
    const { edge, nx, ny } = pillGeometry(px, py, width, height);
    let strength = 0;
    if (edge >= 0 && edge < GLASS.depth) {
      const t = 1 - edge / GLASS.depth;
      strength = t * t;
    }
    data[index] = Math.round(128 - nx * strength * 127);
    data[index + 1] = Math.round(128 - ny * strength * 127);
    data[index + 2] = 128;
    data[index + 3] = 255;
  });
}

/*
 * Rim light by edge normal, fitted to the Figma render: brightest where the edge
 * faces the light (top-left), a softer echo on the far side (bottom-right) and
 * almost nothing where the edge runs parallel to it (top-right, bottom-left).
 */
function createLightMap(width: number, height: number, scale: number) {
  const light = (GLASS.lightAngle * Math.PI) / 180;
  const lx = Math.cos(light);
  const ly = -Math.sin(light); // screen y points down

  return paint(width, height, scale, (px, py, data, index) => {
    const { edge, nx, ny } = pillGeometry(px, py, width, height);
    const facing = nx * lx + ny * ly; // 1 = faces the light, -1 = far side
    const lit = Math.abs(facing) ** 1.4 * (facing > 0 ? 1 : .68);

    // 1px hairline rim, anti-aliased against the pill's edge
    const rimCoverage = Math.max(0, 1 - Math.abs(edge - .55) / .75);
    const rim = rimCoverage * (.07 + .78 * lit) * GLASS.lightIntensity;

    // Light carried through the glass, pooling just inside the far edge
    const glow = edge > 0 && edge < 10 && facing < 0 ? (1 - edge / 10) ** 2 * -facing * .07 * GLASS.lightIntensity : 0;

    const alpha = Math.min(1, rim + glow);
    data[index] = 255;
    data[index + 1] = 255;
    data[index + 2] = 255;
    data[index + 3] = Math.round(alpha * 255);
  });
}

/* Time-based eased scroll; stops if the visitor scrolls themselves mid-way. */
let cancelScroll: (() => void) | null = null;
function scrollToElement(target: HTMLElement) {
  cancelScroll?.();
  const start = window.scrollY;
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const end = Math.min(Math.max(target.getBoundingClientRect().top + start, 0), maxScroll);
  const distance = end - start;
  if (Math.abs(distance) < 1) return;

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    window.scrollTo({ top: end, behavior: "instant" });
    return;
  }

  const duration = Math.min(1100, 450 + Math.abs(distance) * .5);
  const easeInOutCubic = (t: number) => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const startTime = performance.now();
  let frame = 0;

  const stop = () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("wheel", stop);
    window.removeEventListener("touchstart", stop);
    window.removeEventListener("keydown", stop);
    cancelScroll = null;
  };
  const step = (now: number) => {
    const progress = Math.min((now - startTime) / duration, 1);
    window.scrollTo({ top: start + distance * easeInOutCubic(progress), behavior: "instant" });
    if (progress < 1) frame = requestAnimationFrame(step);
    else stop();
  };

  window.addEventListener("wheel", stop, { passive: true });
  window.addEventListener("touchstart", stop, { passive: true });
  window.addEventListener("keydown", stop);
  cancelScroll = stop;
  frame = requestAnimationFrame(step);
}

function supportsSvgBackdropFilter() {
  const brands = (navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands;
  return Boolean(brands?.some(({ brand }) => brand === "Chromium"));
}

export function GlassNav() {
  const navRef = useRef<HTMLElement>(null);
  const filterId = `glass-${useId().replace(/:/g, "")}`;
  const [maps, setMaps] = useState<Maps | null>(null);
  const [active, setActive] = useState<NavLabel | null>(null);
  const linkRefs = useRef(new Map<NavLabel, HTMLAnchorElement>());
  const [highlight, setHighlight] = useState<{ left: number; width: number; visible: boolean } | null>(null);

  /* Scroll spy for in-page sections: Work is highlighted while its section fills the view */
  useEffect(() => {
    const sections = navigation
      .filter((item) => item.href.startsWith("#"))
      .map((item) => ({ label: item.label, element: document.querySelector<HTMLElement>(item.href) }))
      .filter((section): section is { label: NavLabel; element: HTMLElement } => Boolean(section.element));
    if (!sections.length) return;

    let frame: number | null = null;
    const update = () => {
      frame = null;
      const middle = window.innerHeight / 2;
      const current = sections.find(({ element }) => {
        const { top, bottom } = element.getBoundingClientRect();
        return top <= middle && bottom > middle;
      });
      setActive(current?.label ?? null);
    };
    const schedule = () => {
      if (frame === null) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  /* Slide the dark highlight under the active item. With nothing active it fades
     out in place (resting under the first item at load), so it only ever slides
     between items and never sweeps in from the edge. */
  useEffect(() => {
    const link = (active && linkRefs.current.get(active)) || linkRefs.current.get(navigation[0].label);
    if (!link) return;
    const update = () => setHighlight({ left: link.offsetLeft, width: link.offsetWidth, visible: Boolean(active) });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(link);
    return () => observer.disconnect();
  }, [active]);

  const onNavigate = (event: MouseEvent<HTMLAnchorElement>, item: (typeof navigation)[number]) => {
    setActive(item.label);
    if (!item.href.startsWith("#")) return;
    const target = document.querySelector<HTMLElement>(item.href);
    if (!target) return;
    // In-page jumps are animated here rather than by the router or native smooth
    // scrolling, which were being interrupted and left the page where it was.
    event.preventDefault();
    scrollToElement(target);
  };

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const refracts = supportsSvgBackdropFilter();

    const update = () => {
      const width = Math.round(nav.offsetWidth);
      const height = Math.round(nav.offsetHeight);
      if (!width || !height) return;
      const light = createLightMap(width, height, Math.min(window.devicePixelRatio || 1, 3));
      if (!light) return;
      setMaps({ width, height, light, displacement: refracts ? createDisplacementMap(width, height) : null });
    };

    const observer = new ResizeObserver(update);
    observer.observe(nav);
    return () => observer.disconnect();
  }, []);

  const maxOffset = GLASS.depth * GLASS.refraction * 2; // feDisplacementMap offset = scale × (C − .5)
  const spread = GLASS.dispersion * .16;
  const channels = [
    { key: "r", scale: maxOffset * (1 + spread), matrix: "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" },
    { key: "g", scale: maxOffset, matrix: "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" },
    { key: "b", scale: maxOffset * (1 - spread), matrix: "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" },
  ];

  const style: Record<string, string> = {};
  if (maps) style["--glass-light"] = `url(${maps.light})`;
  if (maps?.displacement) style["--glass-filter"] = `url(#${filterId})`;

  return (
    <nav ref={navRef} className={`glass-nav${maps ? " glass-nav--lit" : ""}`} aria-label="Primary navigation" style={style}>
      {maps?.displacement && (
        <svg className="glass-nav__defs" aria-hidden="true" focusable="false">
          <filter id={filterId} x="0" y="0" width={maps.width} height={maps.height} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feImage href={maps.displacement} x="0" y="0" width={maps.width} height={maps.height} preserveAspectRatio="none" result="map" />
            {channels.map(({ key, scale, matrix }) => (
              <Fragment key={key}>
                <feDisplacementMap in="SourceGraphic" in2="map" scale={scale} xChannelSelector="R" yChannelSelector="G" result={`d${key}`} />
                <feColorMatrix in={`d${key}`} type="matrix" values={matrix} result={key} />
              </Fragment>
            ))}
            <feBlend in="r" in2="g" mode="screen" result="rg" />
            <feBlend in="rg" in2="b" mode="screen" result="rgb" />
            <feGaussianBlur in="rgb" stdDeviation={GLASS.frost} />
          </filter>
        </svg>
      )}
      <ul>
        <li
          className={`glass-nav__highlight${highlight?.visible ? " glass-nav__highlight--visible" : ""}`}
          aria-hidden="true"
          style={highlight ? { transform: `translateX(${highlight.left}px)`, width: highlight.width } : undefined}
        />
        {navigation.map((item) => (
          <li key={item.label}>
            <Link
              ref={(link) => {
                if (link) linkRefs.current.set(item.label, link);
                else linkRefs.current.delete(item.label);
              }}
              href={item.href}
              className={active === item.label ? "glass-nav__link--active" : undefined}
              aria-current={active === item.label ? (item.href.startsWith("#") ? "location" : "page") : undefined}
              onClick={(event) => onNavigate(event, item)}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
