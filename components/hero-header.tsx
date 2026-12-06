import Link from "next/link";
import { Fragment } from "react";
import { GlassNav } from "./glass-nav";
import { TypedPhrase } from "./typed-phrase";
import "./hero-header.css";

const titleLines = ["Nothing is designed", "without a reason."];

const introPhrases = [
  "build better products",
  "find the reason behind every pixel",
  "make complex things simple",
  "design with purpose",
];

/* Lines → words → letters, each letter numbered in reading order for the intro stagger */
let letterCount = 0;
const titleWords = titleLines.map((line) =>
  line.split(" ").map((word) => [...word].map((letter) => ({ letter, index: letterCount++ }))),
);

export function HeroHeader() {
  return (
    <section
      className="hero-header"
      data-glow-anchor
      aria-labelledby="hero-header-title"
      style={{ ["--hh-letters" as string]: letterCount }}
    >
      <header className="hero-header__bar">
        <Link className="hero-header__identity" href="/">
          Syed Israruddin • Product Designer
        </Link>
        <a className="hero-header__email" href="mailto:hello@syedisraruddin.com">
          hello@syedisraruddin.com
        </a>
      </header>

      <div className="hero-header__content">
        <h1 id="hero-header-title" className="hero-header__title">
          <span className="hero-header__sr-only">{titleLines.join(" ")}</span>
          <span aria-hidden="true">
            {titleWords.map((words, lineIndex) => (
              <Fragment key={lineIndex}>
                {lineIndex > 0 && <br />}
                {words.map((letters, wordIndex) => (
                  <Fragment key={wordIndex}>
                    {wordIndex > 0 && " "}
                    <span className="hero-header__word">
                      {letters.map(({ letter, index }) => (
                        <span key={index} className="hero-header__letter" style={{ ["--i" as string]: index }}>
                          {letter}
                        </span>
                      ))}
                    </span>
                  </Fragment>
                ))}
              </Fragment>
            ))}
          </span>
        </h1>
        <p className="hero-header__intro">
          I’m <strong>Syed</strong>, a UX/UI designer who asks the right questions to{" "}
          <TypedPhrase phrases={introPhrases} />.
        </p>
      </div>

      <GlassNav />
    </section>
  );
}
