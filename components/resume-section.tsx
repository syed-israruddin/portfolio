"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { RippleText } from "./ripple-text";
import { SlideButton } from "./slide-button";
import "./resume-section.css";

const resumePdf = "/assets/syed-israruddin-product-cv.pdf";

/**
 * Resume — a heading, download / open buttons and a tilted preview of the CV.
 * The preview is a PNG of the PDF's single page; clicking it opens the PDF.
 */
export function ResumeSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const [revealed, setRevealed] = useState(false);

  /* Fades in the first time it scrolls into view, like the About section */
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setRevealed(true);
        observer.disconnect();
      },
      { rootMargin: "0px 0px -15% 0px" },
    );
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

  return (
    <section ref={sectionRef} id="resume" className={`resume${revealed ? " resume--revealed" : ""}`} aria-labelledby="resume-title">
      <h2 id="resume-title" className="resume__title">
        <RippleText text="In case you need the paperwork." />
      </h2>

      <div className="resume__actions">
        <SlideButton href={resumePdf} icon="download" download="Syed Israruddin Product CV.pdf">
          Download My Resume
        </SlideButton>
        <SlideButton href={resumePdf} icon="external" target="_blank" rel="noreferrer">
          Open in new tab
        </SlideButton>
      </div>

      <a className="resume__preview" href={resumePdf} target="_blank" rel="noreferrer" aria-label="Open my resume (PDF) in a new tab">
        <Image
          src="/assets/resume-preview.png"
          alt="Preview of Syed Israruddin’s resume: experience at the Apple Developer Academy, NZMA and GlobalInfo, education at RMIT, and skills"
          width={1190}
          height={1684}
          sizes="(max-width: 700px) 90vw, 600px"
        />
        {/* The white page (below the CV's dark header band): the glass pill turns light while over it */}
        <span className="resume__page-area" data-pill-tone="light" aria-hidden="true" />
      </a>
    </section>
  );
}
