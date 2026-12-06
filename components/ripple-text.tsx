import { Fragment } from "react";

/**
 * Text split into letters for the hover width ripple used across the redesign
 * (styles: `.ripple-text` in redesign-canvas.css). Screen readers get the plain
 * text; words never break apart mid-word.
 */
export function RippleText({ text }: { text: string }) {
  return (
    <>
      <span className="redesign-sr-only">{text}</span>
      <span className="ripple-text" aria-hidden="true">
        {text.split(" ").map((word, wordIndex) => (
          <Fragment key={wordIndex}>
            {wordIndex > 0 && " "}
            <span className="ripple-text__word">
              {[...word].map((letter, index) => (
                <span key={index} className="ripple-text__letter">
                  {letter}
                </span>
              ))}
            </span>
          </Fragment>
        ))}
      </span>
    </>
  );
}
