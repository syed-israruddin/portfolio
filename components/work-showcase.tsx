"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { getProjectBySlug } from "@/content/projects";
import { RippleText } from "./ripple-text";
import "./work-showcase.css";

type Phone = { src: string; alt: string };
type WorkProject = {
  slug: string;
  name: string;
  subtitle: string;
  body: string;
  /* [front, back] — the front device overlaps the back one */
  phones: [Phone, Phone];
  /* iPad apps show landscape tablet mockups instead of phones */
  device?: "phone" | "tablet";
  /* Shown beside the case study button when the app is live */
  appStore?: { alt: string; href: string };
};

/* Figma node 764:1489. Betterboxd leads, then Digitale. */
const workProjects: WorkProject[] = [
  {
    slug: "betterboxd",
    name: "Betterboxd",
    subtitle: "Rethinking how film lovers remember the movies that move them.",
    body: "While movie apps focus on ratings and reviews, Betterboxd creates a more personal space for film lovers to reflect through guided journaling.",
    phones: [
      { src: "/assets/work-betterboxd-journal.webp", alt: "Betterboxd journal entry for Interstellar with written and voice reflections" },
      { src: "/assets/work-betterboxd-prompt.webp", alt: "Betterboxd guided journaling prompt asking what part of the story stayed with you" },
    ],
  },
  {
    slug: "digitale",
    name: "Digitale",
    subtitle: "Rethinking how families navigate the digital world together.",
    body: "While parental control apps focus on restrictions and monitoring, Digitale helps parents and children build healthier digital habits through guided conversations, shared agreements and regular reflection.",
    device: "tablet",
    phones: [
      { src: "/assets/work-digitale-check-in.png", alt: "Digitale check-in asking how the family’s Mindful Sharing deal has been going" },
      { src: "/assets/work-digitale-story.png", alt: "Digitale illustrated story page about a family sharing a photo" },
    ],
    appStore: { alt: "Download Digitale on the App Store", href: "https://apps.apple.com/us/app/digitale/id6835331964" },
  },
  {
    slug: "omawe",
    name: "Omawe",
    subtitle: "Transforming passive location sharing into active trip awareness.",
    body: "Group travel means constant map checks and “Where are you?” messages. Omawe uses Live Activities to make everyone’s progress and ETA visible at a glance.",
    phones: [
      { src: "/assets/work-omawe-live-map.webp", alt: "Omawe live trip map showing each rider’s route and ETA" },
      { src: "/assets/work-omawe-trip-details.webp", alt: "Omawe trip details with trip stats and participants" },
    ],
    appStore: getProjectBySlug("omawe")?.overview?.appStoreBadge,
  },
  {
    slug: "jared",
    name: "Jared",
    subtitle: "Helping readers pick up exactly where they left off.",
    body: "Returning to a book after time away can feel overwhelming. Inspired by television’s “Previously on...” format, Jared uses AI-generated, spoiler-free recaps to help readers re-engage with their stories.",
    phones: [
      { src: "/assets/work-jared-home.webp", alt: "Jared home screen with the last reading session and active notebooks" },
      { src: "/assets/work-jared-recap.webp", alt: "Jared spoiler-free “Previously…” recap before a reading session" },
    ],
  },
  {
    slug: "pastcast",
    name: "PastCast",
    subtitle: "Reimagining the weather app as a tool for nostalgia, reflection and storytelling.",
    body: "Most weather apps look ahead. PastCast looks back, letting users revisit historical weather and reconnect with meaningful moments through a nostalgic, personal experience.",
    phones: [
      { src: "/assets/work-pastcast-locations.webp", alt: "PastCast saved locations with current weather" },
      { src: "/assets/work-pastcast-history.webp", alt: "PastCast weather for a past date compared across ten years" },
    ],
  },
];

function Arrow({ direction }: { direction: "left" | "right" }) {
  return (
    <svg width="18" height="17" viewBox="0 0 13 12" fill="none" aria-hidden="true" style={direction === "left" ? { transform: "scaleX(-1)" } : undefined}>
      <path d="M1 6h10.5M7 1.5 11.5 6 7 10.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function WorkShowcase() {
  const sectionRef = useRef<HTMLElement>(null);
  /* `previous` stays on screen while it slides out; `direction` picks the side and order */
  const [{ active, previous, direction }, setView] = useState<{
    active: number;
    previous: number | null;
    direction: "next" | "prev" | null;
  }>({ active: 0, previous: null, direction: null });
  /* The section fades in the first time it scrolls into view */
  const [revealed, setRevealed] = useState(false);
  const count = workProjects.length;
  const go = (index: number, swap: "next" | "prev") => {
    const target = (index + count) % count;
    if (target === active) return;
    setView({ active: target, previous: active, direction: swap });
  };
  /* One project forward or back; safe to call from event listeners (always uses the latest state) */
  const step = useCallback(
    (delta: 1 | -1) =>
      setView((view) => ({
        active: (view.active + delta + count) % count,
        previous: view.active,
        direction: delta > 0 ? "next" : "prev",
      })),
    [count],
  );

  /* Keyboard ← / → switch projects while the section fills most of the screen */
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return;
      const target = event.target;
      if (target instanceof Element && target.closest("input, textarea, select, [contenteditable='true']")) return;
      const section = sectionRef.current;
      if (!section) return;
      const { top, bottom } = section.getBoundingClientRect();
      const visible = Math.min(bottom, window.innerHeight) - Math.max(top, 0);
      if (visible < Math.min(section.offsetHeight, window.innerHeight) * .6) return;
      event.preventDefault();
      step(event.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [step]);

  /* Swipe (touch) and horizontal trackpad swipes over the projects */
  const layoutRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const layout = layoutRef.current;
    if (!layout) return;
    let touch: { x: number; y: number } | null = null;
    let wheelX = 0;
    let wheelLockedUntil = 0;
    let wheelReset = 0;

    const onTouchStart = (event: TouchEvent) => {
      const point = event.touches[0];
      touch = event.touches.length === 1 ? { x: point.clientX, y: point.clientY } : null;
    };
    const onTouchEnd = (event: TouchEvent) => {
      if (!touch) return;
      const point = event.changedTouches[0];
      const dx = point.clientX - touch.x;
      const dy = point.clientY - touch.y;
      touch = null;
      // A deliberate sideways swipe: far enough, and clearly more horizontal than vertical
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
    };
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      const now = performance.now();
      if (now < wheelLockedUntil) return; // one project per gesture
      wheelX += event.deltaX;
      window.clearTimeout(wheelReset);
      wheelReset = window.setTimeout(() => (wheelX = 0), 200);
      if (Math.abs(wheelX) < 60) return;
      step(wheelX > 0 ? 1 : -1);
      wheelX = 0;
      wheelLockedUntil = now + 900;
    };

    layout.addEventListener("touchstart", onTouchStart, { passive: true });
    layout.addEventListener("touchend", onTouchEnd, { passive: true });
    layout.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      window.clearTimeout(wheelReset);
      layout.removeEventListener("touchstart", onTouchStart);
      layout.removeEventListener("touchend", onTouchEnd);
      layout.removeEventListener("wheel", onWheel);
    };
  }, [step]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setRevealed(true);
        observer.disconnect();
      },
      { rootMargin: "0px 0px -15% 0px" }, // once the section is a little way into the viewport
    );
    // Start watching only once the page has fully loaded and laid out, so a
    // momentarily unstyled layout during load can't trigger the reveal early.
    let frame = 0;
    const start = () => {
      frame = requestAnimationFrame(() => observer.observe(section));
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("load", start);
      observer.disconnect();
    };
  }, []);

  const shown = (index: number) => revealed && index === active;

  return (
    <section
      ref={sectionRef}
      id="work"
      className={`work${revealed ? " work--revealed" : ""}${direction ? "" : " work--intro"}`}
      aria-labelledby="work-title"
    >
      <h2 id="work-title" className="redesign-sr-only">
        Selected work
      </h2>

      <div className="work__inner">
        {/* Arrows flank the progress pill in one row, above the text (as in Figma) */}
        <div className="work__pager">
          <button type="button" className="work__arrow work__arrow--prev" onClick={() => step(-1)} aria-label="Previous project">
            <Arrow direction="left" />
          </button>
          <div className="work__indicators">
            {workProjects.map((project, index) => (
              <button
                key={project.slug}
                type="button"
                className={`work__indicator${index === active ? " work__indicator--active" : ""}`}
                onClick={() => go(index, index > active ? "next" : "prev")}
                aria-label={`Show ${project.name}`}
                aria-current={index === active ? "true" : undefined}
              />
            ))}
          </div>
          <button type="button" className="work__arrow work__arrow--next" onClick={() => step(1)} aria-label="Next project">
            <Arrow direction="right" />
          </button>
        </div>

        <div ref={layoutRef} className="work__layout" data-direction={direction ?? undefined}>
          <div className="work__projects">
            {workProjects.map((project, index) => {
              const isActive = index === active;
              return (
                <article
                  key={project.slug}
                  className={`work__project${shown(index) ? " work__project--active" : ""}${index === previous ? " work__project--leaving" : ""}`}
                  aria-hidden={!isActive}
                  inert={!isActive}
                  aria-labelledby={`work-${project.slug}-title`}
                >
                  <div className="work__copy">
                    <h3 id={`work-${project.slug}-title`} className="work__name">
                      <RippleText text={project.name} />
                    </h3>
                    <p className="work__subtitle">{project.subtitle}</p>
                    <p className="work__body">{project.body}</p>
                    <div className="work__actions">
                      <Link className="work__cta" href={`/work/${project.slug}`}>
                        View Case Study
                      </Link>
                      {project.appStore && (
                        <a className="work__app-store" href={project.appStore.href} target="_blank" rel="noreferrer" aria-label={project.appStore.alt}>
                          <Image src="/assets/app-store-badge.svg" alt="" width={120} height={40} />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Every project's phones share one stage so outgoing and incoming phones can pass each other */}
          <div className="work__stage">
            <div className="work__phones">
              {workProjects.flatMap((project, index) => {
                const state = shown(index) ? " is-active" : index === previous ? " is-leaving" : "";
                const [front, back] = project.phones;
                const tablet = project.device === "tablet";
                return [
                  { slot: "back", phone: back },
                  { slot: "front", phone: front },
                ].map(({ slot, phone }) => (
                  // Clicking a phone opens the case study, like the button (which stays the keyboard route)
                  <Link
                    key={`${project.slug}-${slot}`}
                    href={`/work/${project.slug}`}
                    className={`work__phone work__phone--${slot}${tablet ? " work__phone--tablet" : ""}${state}`}
                    aria-hidden="true"
                    tabIndex={-1}
                    draggable={false}
                  >
                    <Image
                      src={phone.src}
                      alt={phone.alt}
                      width={tablet ? 1056 : 491}
                      height={tablet ? 766 : 1013}
                      sizes={tablet ? "440px" : "220px"}
                      priority={index === 0}
                      draggable={false}
                    />
                  </Link>
                ));
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
