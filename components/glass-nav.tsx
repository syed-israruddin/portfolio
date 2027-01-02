"use client";

import Link from "next/link";
import { type MouseEvent, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createDisplacementMap, createLightMap, glassPixelRatio, GlassRefraction, supportsSvgBackdropFilter } from "./liquid-glass";

const navigation = [
  { href: "#work", label: "Work" },
  { href: "#about", label: "About" },
  { href: "#resume", label: "Resume" },
] as const;

export type NavLabel = (typeof navigation)[number]["label"];

/*
 * The pill's light and displacement maps are drawn once per height as three
 * slices: two round end caps and a 1px middle column (the straight run is the
 * same all along). The middle stretches, so the pill can change width every
 * frame (when it shrinks to one item) without repainting anything.
 */
type Slices = { left: string; middle: string; right: string };
type Maps = { height: number; cap: number; light: Slices; displacement: Slices | null };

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

/**
 * On the home page the items jump to its sections. On any other page, pass `current`:
 * the items link back to the home page's sections and that item stays highlighted (the
 * small pill shows it while scrolling down). `null` is another page with no item of its
 * own (a 404), where the pill stays open.
 */
export function GlassNav({ current }: { current?: NavLabel | null } = {}) {
  const onHomePage = current === undefined;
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
  const [tucked, setTucked] = useState(false); // something marked data-pill-avoid is where the pill sits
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
    if (!onHomePage) return; // nothing here to track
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
      // The last section to have reached the middle. Parts without a menu item of their
      // own (the toolkit after About, the footer) count as the section above them.
      const reached = sections.filter(({ element }) => element.getBoundingClientRect().top <= middle);
      setActive(reached.at(-1)?.label ?? null);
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
  }, [onHomePage]);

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
    const lightAreas = document.querySelectorAll("[data-pill-tone='light']");
    if (!nav || !lightAreas.length) return;
    let frame: number | null = null;
    const check = () => {
      frame = null;
      const { left, right, width, top, height } = nav.getBoundingClientRect();
      const y = top + height / 2;
      // Looking up what's under a point is slow, so only once a light area is at the pill's height
      const near = [...lightAreas].some((area) => {
        const rect = area.getBoundingClientRect();
        return rect.top <= y && rect.bottom >= y && rect.left < right && rect.right > left;
      });
      if (!near) return setLightBehind(false);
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

  /* Areas marked `data-pill-avoid` (the toolkit dock): the pill slips away while one passes
     behind it, so it never covers the icons. Measured from the pill's pinned position
     (offsets), which its own slide doesn't change. */
  useEffect(() => {
    const nav = navRef.current;
    const areas = document.querySelectorAll<HTMLElement>("[data-pill-avoid]");
    if (!nav || !areas.length) return;
    let frame: number | null = null;
    const check = () => {
      frame = null;
      const top = nav.offsetTop - 8;
      const bottom = nav.offsetTop + nav.offsetHeight + 8;
      setTucked(
        [...areas].some((area) => {
          const rect = area.getBoundingClientRect();
          return rect.height > 0 && rect.top < bottom && rect.bottom > top;
        }),
      );
    };
    const schedule = () => {
      if (frame === null) frame = requestAnimationFrame(check);
    };
    check();
    const observer = new ResizeObserver(schedule);
    areas.forEach((area) => observer.observe(area));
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
    if (!onHomePage) return; // a link back to the home page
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
        const scale = glassPixelRatio();
        const part = (x: number, strip: number) => ({ x, y: 0, width: strip, height });
        const pill = (width: number) => ({ width, height, radius: height / 2 });
        const light = sliceMaps(cap, (x0, strip, width) => createLightMap(part(x0, strip), pill(width), scale));
        if (light) {
          drawnHeight = height;
          const displacement = refracts ? sliceMaps(cap, (x0, strip, width) => createDisplacementMap(part(x0, strip), pill(width))) : null;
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
      className={`glass-nav${maps ? " glass-nav--lit" : ""}${collapsed ? " glass-nav--collapsed" : ""}${lightBehind ? " glass-nav--on-light" : ""}${tucked && !keyboardFocus ? " glass-nav--tucked" : ""}`}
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
            <GlassRefraction />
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
              href={onHomePage ? item.href : `/${item.href}`}
              className={active === item.label ? "glass-nav__link--active" : undefined}
              aria-current={active === item.label ? (onHomePage ? "location" : "true") : undefined}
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
