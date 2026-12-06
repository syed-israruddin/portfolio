"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { RippleText } from "./ripple-text";
import "./about-letter.css";

const paragraphs = [
  "I’ve been drawn to design for as long as I can remember. When I was seven, I got my first computer and opened Microsoft Word, not to write anything in particular, but to try every font I could find. I was fascinated by how much a few words could change simply through their presentation.",
  "Today, I’m a product designer with a background in graphic design and Software Engineering. I care deeply about understanding the people I’m designing for, then creating experiences that feel intuitive, considered, and, where appropriate, a little unexpected. My technical background helps me understand how products are built and design with real constraints, while my visual background has taught me how to push typography, composition, hierarchy, and the small details that make an experience feel more human.",
  "I’m still early in my career, but that’s part of what makes it exciting. I’m constantly exploring new technologies, interactions, animations, and ways of making digital experiences more expressive. I love getting completely absorbed in a prototype and watching an idea in my head slowly become something real. And seeing people actually use something I’ve designed is still the best part.",
];

/**
 * About — written like a short letter: a tilted photo on the left; the heading
 * and three paragraphs on the right.
 */
export function AboutLetter() {
  const sectionRef = useRef<HTMLElement>(null);
  const [revealed, setRevealed] = useState(false);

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
    // Watch only once the page has loaded, so a momentarily unstyled layout can't reveal it early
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
    <section ref={sectionRef} id="about" className={`about${revealed ? " about--revealed" : ""}`} aria-labelledby="about-title">
      <div className="about__inner">
        <figure className="about__photo">
          <Image src="/assets/portfolio-headshot.png" alt="Syed Israruddin at the coast" width={1017} height={738} sizes="(max-width: 900px) 90vw, 420px" />
        </figure>

        <div className="about__copy">
          <h2 id="about-title" className="about__title">
            <RippleText text="A little about myself" />
          </h2>
          <div className="about__body">
            {paragraphs.map((paragraph) => (
              <p key={paragraph.slice(0, 24)}>{paragraph}</p>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
