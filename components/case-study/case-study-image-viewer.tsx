"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowIcon } from "@/components/arrow-icon";

type CaseStudyImageViewerProps = {
  alt: string;
  caption?: string;
  className?: string;
  fill?: boolean;
  gallery?: Array<{ alt: string; src: string }>;
  galleryIndex?: number;
  height: number;
  imageClassName?: string;
  preload?: boolean;
  sizes: string;
  src: string;
  width: number;
};

type Phase = "closed" | "open" | "closing";

const ZOOM_IN = { duration: 520, easing: "cubic-bezier(.22, 1, .36, 1)" };
const ZOOM_OUT = { duration: 420, easing: "cubic-bezier(.33, 0, .2, 1)" };

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* The first rounded corner found on the image or the boxes that clip it (a carousel slide rounds the image for it) */
function cornerRadius(image: HTMLElement) {
  for (let element: HTMLElement | null = image, depth = 0; element && depth < 3; element = element.parentElement, depth++) {
    const radius = parseFloat(getComputedStyle(element).borderTopLeftRadius);
    if (radius) return radius;
  }
  return 0;
}

/* Where the enlarged image has to sit, as a transform, to cover the image on the page exactly */
function placeOver(from: DOMRect, to: DOMRect) {
  const scale = from.width / to.width;
  const x = from.left + from.width / 2 - (to.left + to.width / 2);
  const y = from.top + from.height / 2 - (to.top + to.height / 2);
  return { scale, transform: `translate(${x}px, ${y}px) scale(${scale})` };
}

/**
 * An image that zooms out of the page into an enlarged view when tapped, and
 * shrinks back into its place when tapped again (anywhere on the view). While the
 * full-size file loads, the enlarged view shows the copy already on the page.
 */
export function CaseStudyImageViewer({
  alt,
  caption,
  className = "",
  fill = false,
  gallery,
  galleryIndex = 0,
  height,
  imageClassName,
  preload = false,
  sizes,
  src,
  width,
}: CaseStudyImageViewerProps) {
  const [phase, setPhase] = useState<Phase>("closed");
  const [activeGalleryIndex, setActiveGalleryIndex] = useState(galleryIndex);
  const [placeholder, setPlaceholder] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<HTMLDivElement>(null);
  const activeImage = gallery?.[activeGalleryIndex] ?? { alt, src };
  const showingOpener = !gallery || activeGalleryIndex === galleryIndex;
  const isOpen = phase !== "closed";

  const pageImage = () => openerRef.current?.querySelector("img") ?? null;

  const open = () => {
    if (isOpen) return;
    setActiveGalleryIndex(galleryIndex);
    setPlaceholder(pageImage()?.currentSrc || null);
    setPhase("open");
  };

  const close = () => {
    if (phase !== "open") return;
    setPhase("closing");
  };

  /* Lock the page while the view is up, and give focus back to the image afterwards */
  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    const opener = openerRef.current;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      opener?.focus({ preventScroll: true });
    };
  }, [isOpen]);

  useEffect(() => {
    if (phase !== "open") return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPhase("closing");
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [phase]);

  /* Zoom in: start the enlarged image exactly over the one on the page and let it grow into place */
  useLayoutEffect(() => {
    if (phase !== "open") return;
    const image = pageImage();
    const zoom = zoomRef.current;
    const dialog = dialogRef.current;
    if (!image || !zoom || !dialog) return;
    image.style.visibility = "hidden"; // the page's copy is "lifted" out while enlarged
    if (reducedMotion()) return;

    const { scale, transform } = placeOver(image.getBoundingClientRect(), zoom.getBoundingClientRect());
    const radius = parseFloat(getComputedStyle(zoom).borderTopLeftRadius) || 0;
    zoom.animate(
      [
        { transform, borderRadius: `${cornerRadius(image) / scale}px` },
        { transform: "none", borderRadius: `${radius}px` },
      ],
      ZOOM_IN,
    );
    dialog.animate([{ backgroundColor: "transparent" }, { backgroundColor: getComputedStyle(dialog).backgroundColor }], ZOOM_IN);
    // Only on opening: paging through a gallery while open doesn't re-run this
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase === "open"]);

  /* Zoom out: shrink back over the image on the page, then hand back to it */
  useEffect(() => {
    if (phase !== "closing") return;
    const image = pageImage();
    const zoom = zoomRef.current;
    const dialog = dialogRef.current;
    const finish = () => {
      if (image) image.style.visibility = "";
      setPhase("closed");
      setLoadedSrc(null);
    };
    if (!image || !zoom || !dialog || reducedMotion()) {
      finish();
      return;
    }

    const radius = parseFloat(getComputedStyle(zoom).borderTopLeftRadius) || 0;
    const background = getComputedStyle(dialog).backgroundColor;
    let animation: Animation;
    if (showingOpener) {
      // Measure without the hover lift, so it lands where the image will rest
      image.style.transition = "none";
      image.style.transform = "none";
      const { scale, transform } = placeOver(image.getBoundingClientRect(), zoom.getBoundingClientRect());
      const imageRadius = cornerRadius(image);
      image.style.transform = "";
      image.style.transition = "";
      animation = zoom.animate(
        [
          { transform: "none", borderRadius: `${radius}px` },
          { transform, borderRadius: `${imageRadius / scale}px` },
        ],
        { ...ZOOM_OUT, fill: "forwards" },
      );
    } else {
      // Paged to a different image: it has no place on the page to return to, so it fades away
      animation = zoom.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.94)" }], { ...ZOOM_OUT, fill: "forwards" });
    }
    dialog.animate([{ backgroundColor: background }, { backgroundColor: "transparent" }], { ...ZOOM_OUT, fill: "forwards" });
    animation.onfinish = finish;
    return () => {
      animation.onfinish = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const image = fill ? (
    <Image alt={alt} className={imageClassName} fill preload={preload} sizes={sizes} src={src} />
  ) : (
    <Image alt={alt} className={imageClassName} height={height} preload={preload} sizes={sizes} src={src} width={width} />
  );

  return (
    <>
      <button
        aria-label={`Open enlarged view of ${alt}`}
        className={`case-study-image-viewer__trigger ${className}`.trim()}
        onClick={open}
        ref={openerRef}
        type="button"
      >
        {image}
      </button>

      {isOpen && (
        <div
          aria-label={`Image viewer: ${activeImage.alt}`}
          aria-modal="true"
          className={`case-study-image-viewer${phase === "closing" ? " case-study-image-viewer--closing" : ""}`}
          data-state={phase}
          onClick={close}
          ref={dialogRef}
          role="dialog"
          style={{ ["--viewer-aspect" as string]: width / height }}
          tabIndex={-1}
        >
          {gallery && gallery.length > 1 && (
            <>
              <button
                aria-label="Show previous image"
                className="case-study-image-viewer__navigation case-study-image-viewer__navigation--previous"
                disabled={activeGalleryIndex === 0}
                onClick={(event) => {
                  event.stopPropagation();
                  setActiveGalleryIndex((index) => index - 1);
                }}
                type="button"
              >
                <ArrowIcon direction="left" />
              </button>
              <button
                aria-label="Show next image"
                className="case-study-image-viewer__navigation case-study-image-viewer__navigation--next"
                disabled={activeGalleryIndex === gallery.length - 1}
                onClick={(event) => {
                  event.stopPropagation();
                  setActiveGalleryIndex((index) => index + 1);
                }}
                type="button"
              >
                <ArrowIcon />
              </button>
            </>
          )}
          <div className="case-study-image-viewer__viewport">
            <figure className="case-study-image-viewer__figure">
              <div className="case-study-image-viewer__zoom" ref={zoomRef}>
                {/* The copy already on the page, shown at once while the full-size file loads */}
                {showingOpener && placeholder && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img alt="" aria-hidden="true" className="case-study-image-viewer__placeholder" src={placeholder} />
                )}
                <Image
                  alt={activeImage.alt}
                  className={`case-study-image-viewer__image${loadedSrc === activeImage.src ? " case-study-image-viewer__image--loaded" : ""}`}
                  fill
                  key={activeImage.src}
                  onLoad={() => setLoadedSrc(activeImage.src)}
                  sizes="100vw"
                  src={activeImage.src}
                />
              </div>
              {caption && <figcaption>{caption}</figcaption>}
            </figure>
          </div>
        </div>
      )}
    </>
  );
}
