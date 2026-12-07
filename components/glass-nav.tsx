"use client";

import Link from "next/link";
import { Fragment, type MouseEvent, useEffect, useId, useLayoutEffect, useRef, useState } from "react";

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
  { href: "#about", label: "About" },
  { href: "#resume", label: "Resume" },
] as const;

type NavLabel = (typeof navigation)[number]["label"];

/*
 * The pill's light and displacement maps are drawn once per height as three
 * slices: two round end caps and a 1px middle column (the straight run is the
 * same all along). The middle stretches, so the pill can change width every
 * frame (when it shrinks to one item) without repainting anything.
 */
type Slices = { left: string; middle: string; right: string };
type Maps = { height: number; cap: number; light: Slices; displacement: Slices | null };



/* Distance to the pill's edge (positive inside) and the outward normal at (px, py). */
function pillGeometry(px: number, py: number, width: number, height: number) {
  const radius = height / 2;
  const dx = px - Math.min(Math.max(px, radius), width - radius);
  const dy = py - radius;
  const distance = Math.hypot(dx, dy) || 1;
  return { edge: radius - distance, nx: dx / distance, ny: dy / distance };
}

/* Paints the strip [x0, x0 + width] of a pill; `shade` gets coordinates within the whole pill */
function paint(x0: number, width: number, height: number, scale: number, shade: (px: number, py: number, data: Uint8ClampedArray, index: number) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d");
  if (!context) return null;

  const image = context.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      shade(x0 + ((x + .5) / canvas.width) * width, (y + .5) / scale, image.data, (y * canvas.width + x) * 4);
    }
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

/* R/G encode where to sample the backdrop from: inwards, strongest at the rim. */
function createDisplacementMap(x0: number, strip: number, width: number, height: number) {
  return paint(x0, strip, height, 1, (px, py, data, index) => {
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
function createLightMap(x0: number, strip: number, width: number, height: number, scale: number) {
  const light = (GLASS.lightAngle * Math.PI) / 180;
  const lx = Math.cos(light);
  const ly = -Math.sin(light); // screen y points down

  return paint(x0, strip, height, scale, (px, py, data, index) => {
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

/* Left cap, middle column and right cap of a pill `cap` px round at the ends */
function sliceMaps(cap: number, draw: (x0: number, strip: number, width: number) => string | null): Slices | null {
  const width = cap * 2 + 2;
  const left = draw(0, cap, width);
  const middle = draw(cap, 2, width);
  const right = draw(cap + 2, cap, width);
  return left && middle && right ? { left, middle, right } : null;
}

/* Time-based eased scroll; stops if the visitor scrolls themselves mid-way.
   `onEnd` runs once it finishes or is interrupted. */
let cancelScroll: (() => void) | null = null;
function scrollToElement(target: HTMLElement, onEnd: () => void) {
  cancelScroll?.();
  const start = window.scrollY;
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const end = Math.min(Math.max(target.getBoundingClientRect().top + start, 0), maxScroll);
  const distance = end - start;
  if (Math.abs(distance) < 1) return onEnd();

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    window.scrollTo({ top: end, behavior: "instant" });
    return onEnd();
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
    onEnd();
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

/* Fit the refraction map's slices to the pill's current width (runs every frame while it resizes) */
type FilterParts = { filter: SVGFilterElement | null; middle: SVGFEImageElement | null; right: SVGFEImageElement | null };
function fitFilter(nav: HTMLElement | null, { filter, middle, right }: FilterParts, cap: number) {
  if (!nav || !cap || !filter || !middle || !right) return;
  const width = nav.offsetWidth;
  filter.setAttribute("width", String(width));
  middle.setAttribute("x", String(cap - 1));
  middle.setAttribute("width", String(Math.max(0, width - cap * 2 + 2)));
  right.setAttribute("x", String(width - cap));
}

function supportsSvgBackdropFilter() {
  const brands = (navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands;
  return Boolean(brands?.some(({ brand }) => brand === "Chromium"));
}

/**
 * On the home page the items jump to its sections. On another page (a case study),
 * pass `current`: the items link back to the home page's sections and that item stays
 * highlighted (the small pill shows it while scrolling down).
 */
export function GlassNav({ current }: { current?: NavLabel } = {}) {
  const navRef = useRef<HTMLElement>(null);
  const filterId = `glass-${useId().replace(/:/g, "")}`;
  const [maps, setMaps] = useState<Maps | null>(null);
  const [active, setActive] = useState<NavLabel | null>(current ?? null);
  const linkRefs = useRef(new Map<NavLabel, HTMLAnchorElement>());
  /* While a pill click is scrolling the page, the clicked item stays active:
     without this the scroll spy flicks back to the section being scrolled past. */
  const navigatingRef = useRef(0); // id of the pill-driven scroll in progress; 0 = none
  const lastNavigationRef = useRef(0);
  const spyRef = useRef<() => void>(() => {});

  /*
   * Collapsing: on the hero the pill shows every item. Scrolling down shrinks it
   * to just the current section; scrolling up, hovering, keyboard focus or
   * (on touch) tapping the small pill opens it out again.
   */
  const ulRef = useRef<HTMLUListElement>(null);
  const [scrollingUp, setScrollingUp] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [keyboardFocus, setKeyboardFocus] = useState(false);
  const [tapOpen, setTapOpen] = useState(false);
  const [inOpenZone, setInOpenZone] = useState(false); // e.g. the footer, where every item shows
  const [lightBehind, setLightBehind] = useState(false); // over a white area marked data-pill-tone="light"
  const collapsed = active !== null && !scrollingUp && !hovered && !keyboardFocus && !tapOpen && !inOpenZone;
  const [shift, setShift] = useState(0);
  const resizingUntilRef = useRef(0); // end of the current open/shrink animation
  const filterRefs = useRef<FilterParts>({
    filter: null,
    middle: null,
    right: null,
  });

  /* Scroll spy for in-page sections: Work is active while its section fills the view */
  useEffect(() => {
    if (current) return; // another page: nothing here to track
    const sections = navigation
      .filter((item) => item.href.startsWith("#"))
      .map((item) => ({ label: item.label, element: document.querySelector<HTMLElement>(item.href) }))
      .filter((section): section is { label: NavLabel; element: HTMLElement } => Boolean(section.element));
    if (!sections.length) return;

    let frame: number | null = null;
    const update = () => {
      frame = null;
      if (navigatingRef.current !== 0) return;
      const middle = window.innerHeight / 2;
      const current = sections.find(({ element }) => {
        const { top, bottom } = element.getBoundingClientRect();
        return top <= middle && bottom > middle;
      });
      // Below the last section (the footer) still counts as that section
      const last = sections[sections.length - 1];
      const pastLast = last.element.getBoundingClientRect().bottom <= middle;
      setActive(current?.label ?? (pastLast ? last.label : null));
    };
    const schedule = () => {
      if (frame === null) frame = requestAnimationFrame(update);
    };

    update();
    spyRef.current = update;
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [current]);

  /* Areas marked `data-pill-open` (the footer) open the pill fully once they're well into view */
  useEffect(() => {
    const zones = document.querySelectorAll("[data-pill-open]");
    if (!zones.length) return;
    const visible = new Set<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target);
          else visible.delete(entry.target);
        }
        setInOpenZone(visible.size > 0);
      },
      { rootMargin: "0px 0px -25% 0px" }, // its top has passed three quarters of the way up the screen
    );
    zones.forEach((zone) => observer.observe(zone));
    return () => observer.disconnect();
  }, []);

  /* Light surfaces: over a white area (the resume page) the pill switches to dark text on a
     brighter glass, or its cream text would vanish. Decided by what sits under most of
     three points across the pill, checked as the page scrolls and as the pill resizes. */
  useEffect(() => {
    const nav = navRef.current;
    if (!nav || !document.querySelector("[data-pill-tone='light']")) return;
    let frame: number | null = null;
    const check = () => {
      frame = null;
      const { left, width, top, height } = nav.getBoundingClientRect();
      const y = top + height / 2;
      const light = [.2, .5, .8].filter((at) => {
        const under = document.elementsFromPoint(left + width * at, y).find((element) => !nav.contains(element));
        return Boolean(under?.closest("[data-pill-tone='light']"));
      }).length;
      setLightBehind(light >= 2);
    };
    const schedule = () => {
      if (frame === null) frame = requestAnimationFrame(check);
    };
    check();
    const observer = new ResizeObserver(schedule);
    observer.observe(nav);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  /* Arriving from another page with a section in the link (e.g. "/#about" from a case
     study's header): jump straight to that section once the page has laid out. The
     router's own hash scroll runs before the page has its final height and misses. */
  useEffect(() => {
    let frame = 0;
    const jump = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const target = id ? document.getElementById(id) : null;
      if (!target) return;
      frame = requestAnimationFrame(() => target.scrollIntoView({ behavior: "instant", block: "start" }));
    };
    if (document.readyState === "complete") jump();
    else window.addEventListener("load", jump, { once: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("load", jump);
    };
  }, []);

  /* Scroll direction: down collapses the pill, up opens it */
  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - lastY) < 8) return; // ignore tiny jitters and bounces
      const down = y > lastY;
      lastY = y;
      setScrollingUp(!down);
      if (down) setTapOpen(false);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* Pill width and how far the items slide so the active one sits in the small pill,
     with the same padding either side as the full pill. Width and slide share one
     timing, so one label slides out as the next slides in.
     Opening and shrinking ease; when the items themselves change width (a hovered
     word stretching) the pill follows them frame by frame instead, so it never
     lags behind and clips the last word. */
  useLayoutEffect(() => {
    const list = ulRef.current;
    const nav = navRef.current;
    if (!list || !nav) return;
    const update = (ease: boolean) => {
      const link = active ? linkRefs.current.get(active) : undefined;
      const pad = parseFloat(getComputedStyle(list).paddingLeft) || 0;
      const small = collapsed && link;
      const width = `${small ? link.offsetWidth + pad * 2 : list.offsetWidth}px`;
      setShift(small ? pad - link.offsetLeft : 0);
      if (nav.style.width === width) return;
      if (ease) resizingUntilRef.current = performance.now() + 600;
      if (ease || performance.now() < resizingUntilRef.current) {
        nav.style.width = width; // eases (or re-aims a running ease)
      } else {
        nav.style.transition = "none";
        nav.style.width = width;
        void nav.offsetWidth; // apply the width before the transition comes back
        nav.style.transition = "";
      }
    };
    update(true);
    const observer = new ResizeObserver(() => update(false));
    observer.observe(list);
    return () => observer.disconnect();
  }, [active, collapsed]);

  const onNavigate = (event: MouseEvent<HTMLAnchorElement>, item: (typeof navigation)[number]) => {
    // On touch there's no hover: the first tap on the small pill opens it out
    if (collapsed) {
      event.preventDefault();
      setTapOpen(true);
      return;
    }
    if (current) return; // a link back to the home page
    setActive(item.label);
    if (!item.href.startsWith("#")) return;
    const target = document.querySelector<HTMLElement>(item.href);
    if (!target) return;
    // In-page jumps are animated here rather than by the router or native smooth
    // scrolling, which were being interrupted and left the page where it was.
    event.preventDefault();
    const id = ++lastNavigationRef.current;
    navigatingRef.current = id;
    scrollToElement(target, () => {
      // A newer click cancels this scroll on the way; that click keeps its own lock
      if (navigatingRef.current !== id) return;
      navigatingRef.current = 0;
      spyRef.current(); // pick up wherever the page ended up (e.g. if the scroll was interrupted)
    });
  };

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const refracts = supportsSvgBackdropFilter();

    let drawnHeight = 0;
    const update = () => {
      const height = Math.round(nav.offsetHeight);
      if (height && height !== drawnHeight) {
        // Only a new height needs new maps; width changes just stretch the middle
        const cap = Math.ceil(height / 2);
        const scale = Math.min(window.devicePixelRatio || 1, 3);
        const light = sliceMaps(cap, (x0, strip, width) => createLightMap(x0, strip, width, height, scale));
        if (light) {
          drawnHeight = height;
          const displacement = refracts ? sliceMaps(cap, (x0, strip, width) => createDisplacementMap(x0, strip, width, height)) : null;
          setMaps({ height, cap, light, displacement });
        }
      }
      fitFilter(nav, filterRefs.current, Math.ceil(drawnHeight / 2));
    };

    const observer = new ResizeObserver(update);
    observer.observe(nav);
    return () => observer.disconnect();
  }, []);

  /* A freshly drawn filter starts at the pill's current width */
  useLayoutEffect(() => {
    if (maps) fitFilter(navRef.current, filterRefs.current, maps.cap);
  }, [maps]);

  const maxOffset = GLASS.depth * GLASS.refraction * 2; // feDisplacementMap offset = scale × (C − .5)
  const spread = GLASS.dispersion * .16;
  const channels = [
    { key: "r", scale: maxOffset * (1 + spread), matrix: "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" },
    { key: "g", scale: maxOffset, matrix: "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" },
    { key: "b", scale: maxOffset * (1 - spread), matrix: "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" },
  ];

  const style: Record<string, string> = {};
  if (maps) {
    style["--glass-cap"] = `${maps.cap}px`;
    style["--glass-light-left"] = `url(${maps.light.left})`;
    style["--glass-light-middle"] = `url(${maps.light.middle})`;
    style["--glass-light-right"] = `url(${maps.light.right})`;
  }
  if (maps?.displacement) style["--glass-filter"] = `url(#${filterId})`;

  return (
    <nav
      ref={navRef}
      className={`glass-nav${maps ? " glass-nav--lit" : ""}${collapsed ? " glass-nav--collapsed" : ""}${lightBehind ? " glass-nav--on-light" : ""}`}
      aria-label="Primary navigation"
      style={style}
      onPointerEnter={(event) => event.pointerType === "mouse" && setHovered(true)}
      onPointerLeave={(event) => event.pointerType === "mouse" && setHovered(false)}
      onFocus={(event) => event.target.matches(":focus-visible") && setKeyboardFocus(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setKeyboardFocus(false);
      }}
    >
      {maps?.displacement && (
        <svg className="glass-nav__defs" aria-hidden="true" focusable="false">
          {/* Widths and x positions are kept in step with the pill by sizeFilter */}
          <filter
            ref={(element) => {
              filterRefs.current.filter = element;
            }}
            id={filterId}
            x="0"
            y="0"
            height={maps.height}
            filterUnits="userSpaceOnUse"
            colorInterpolationFilters="sRGB"
          >
            <feImage href={maps.displacement.left} x="0" y="0" width={maps.cap} height={maps.height} preserveAspectRatio="none" result="mapLeft" />
            <feImage
              ref={(element) => {
                filterRefs.current.middle = element;
              }}
              href={maps.displacement.middle}
              y="0"
              height={maps.height}
              preserveAspectRatio="none"
              result="mapMiddle"
            />
            <feImage
              ref={(element) => {
                filterRefs.current.right = element;
              }}
              href={maps.displacement.right}
              y="0"
              width={maps.cap}
              height={maps.height}
              preserveAspectRatio="none"
              result="mapRight"
            />
            <feMerge result="map">
              <feMergeNode in="mapMiddle" />
              <feMergeNode in="mapLeft" />
              <feMergeNode in="mapRight" />
            </feMerge>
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
      <ul ref={ulRef} style={shift ? { transform: `translateX(${shift}px)` } : undefined}>
        {navigation.map((item) => (
          <li key={item.label}>
            <Link
              ref={(link) => {
                if (link) linkRefs.current.set(item.label, link);
                else linkRefs.current.delete(item.label);
              }}
              href={current ? `/${item.href}` : item.href}
              className={active === item.label ? "glass-nav__link--active" : undefined}
              aria-current={active === item.label ? (current ? "true" : "location") : undefined}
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
