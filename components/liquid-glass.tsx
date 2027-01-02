"use client";

import { type ComponentProps, Fragment, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import "./liquid-glass.css";

/*
 * The site's glass, from Figma's "Glass" effect on node 757:853
 *   Light -45° / 80% · Refraction 80 · Depth 20 · Dispersion 50 · Frost 4 · Splay 0
 *
 * - Light: a rim + faint inner glow drawn to a canvas, lit by the edge normal (all browsers).
 * - Refraction + dispersion: an SVG displacement filter used as backdrop-filter (Chromium only).
 * - Frost: backdrop blur (everywhere).
 *
 * The navigation pill (glass-nav.tsx) and GlassPanel below share these settings.
 */
export const GLASS = {
  lightAngle: 135, // Figma -45° → light from the top-left (math degrees, 90 = up)
  lightIntensity: 0.8,
  depth: 20, // px of bevel from the edge inwards
  refraction: 0.8, // 0–1, scales the maximum displacement
  dispersion: 0.5, // 0–1, spread between the R/G/B displacement
  frost: 2, // Figma frost 4 ≈ CSS blur 2px (Figma blur radius = 2σ)
};

/* The full shape being lit, and the part of it to draw */
type Shape = { width: number; height: number; radius: number };
type Area = { x: number; y: number; width: number; height: number };

/* Distance to the shape's edge (positive inside) and the outward normal at (px, py) */
function edgeAt(px: number, py: number, { width, height, radius }: Shape) {
  const dx = px - Math.min(Math.max(px, radius), width - radius);
  const dy = py - Math.min(Math.max(py, radius), height - radius);
  const distance = Math.hypot(dx, dy) || 1;
  return { edge: radius - distance, nx: dx / distance, ny: dy / distance };
}

/* Paints `area`; `shade` gets coordinates within the whole shape */
function paint(area: Area, scale: number, shade: (px: number, py: number, data: Uint8ClampedArray, index: number) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(area.width * scale));
  canvas.height = Math.max(1, Math.round(area.height * scale));
  const context = canvas.getContext("2d");
  if (!context) return null;

  const image = context.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      shade(area.x + ((x + .5) / canvas.width) * area.width, area.y + (y + .5) / scale, image.data, (y * canvas.width + x) * 4);
    }
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

/* R/G encode where to sample the backdrop from: inwards, strongest at the rim. */
export function createDisplacementMap(area: Area, shape: Shape) {
  return paint(area, 1, (px, py, data, index) => {
    const { edge, nx, ny } = edgeAt(px, py, shape);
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
export function createLightMap(area: Area, shape: Shape, scale: number) {
  const light = (GLASS.lightAngle * Math.PI) / 180;
  const lx = Math.cos(light);
  const ly = -Math.sin(light); // screen y points down

  return paint(area, scale, (px, py, data, index) => {
    const { edge, nx, ny } = edgeAt(px, py, shape);
    const facing = nx * lx + ny * ly; // 1 = faces the light, -1 = far side
    const lit = Math.abs(facing) ** 1.4 * (facing > 0 ? 1 : .68);

    // 1px hairline rim, anti-aliased against the edge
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

export const glassPixelRatio = () => Math.min(window.devicePixelRatio || 1, 3);

/* Not on phones and tablets: there it can take most of a frame, and Safari on the iPhone can't
   do it anyway, so they all get the same frosted glass */
export function supportsSvgBackdropFilter() {
  if (window.matchMedia("(hover: none) and (pointer: coarse)").matches) return false;
  const brands = (navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands;
  return Boolean(brands?.some(({ brand }) => brand === "Chromium"));
}

const maxOffset = GLASS.depth * GLASS.refraction * 2; // feDisplacementMap offset = scale × (C − .5)
const spread = GLASS.dispersion * .16;
const channels = [
  { key: "r", scale: maxOffset * (1 + spread), matrix: "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" },
  { key: "g", scale: maxOffset, matrix: "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" },
  { key: "b", scale: maxOffset * (1 - spread), matrix: "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" },
];

/* Bends the backdrop by the "map" result (a little differently per colour), then frosts it */
export function GlassRefraction() {
  return (
    <>
      {channels.map(({ key, scale, matrix }) => (
        <Fragment key={key}>
          <feDisplacementMap in="SourceGraphic" in2="map" scale={scale} xChannelSelector="R" yChannelSelector="G" result={`d${key}`} />
          <feColorMatrix in={`d${key}`} type="matrix" values={matrix} result={key} />
        </Fragment>
      ))}
      <feBlend in="r" in2="g" mode="screen" result="rg" />
      <feBlend in="rg" in2="b" mode="screen" result="rgb" />
      <feGaussianBlur in="rgb" stdDeviation={GLASS.frost} />
    </>
  );
}

/* Edges first, so the corners sit on top where they overlap */
const pieces = ["top", "bottom", "left", "right", "topLeft", "topRight", "bottomLeft", "bottomRight"] as const;
type Piece = (typeof pieces)[number];
type PanelMaps = { light: string; displacement: Record<Piece, string> | null };

/**
 * A rounded pane of the site's glass that can change size every frame. Its maps are
 * drawn once, as corners and stretchable edges, so resizing never repaints them.
 * Sits behind its siblings; size and place it with CSS.
 */
export function GlassPanel({ radius, className, ...rest }: { radius: number } & ComponentProps<"div">) {
  const paneRef = useRef<HTMLDivElement>(null);
  const filterRef = useRef<SVGFilterElement>(null);
  const filterId = `glass-${useId().replace(/:/g, "")}`;
  const [maps, setMaps] = useState<PanelMaps | null>(null);

  useEffect(() => {
    const c = radius; // corner size
    const shape: Shape = { width: c * 2 + 2, height: c * 2 + 2, radius };
    const light = createLightMap({ x: 0, y: 0, width: shape.width, height: shape.height }, shape, glassPixelRatio());
    if (!light) return;
    const far = c + 2;
    const areas: Record<Piece, Area> = {
      top: { x: c, y: 0, width: 2, height: c },
      bottom: { x: c, y: far, width: 2, height: c },
      left: { x: 0, y: c, width: c, height: 2 },
      right: { x: far, y: c, width: c, height: 2 },
      topLeft: { x: 0, y: 0, width: c, height: c },
      topRight: { x: far, y: 0, width: c, height: c },
      bottomLeft: { x: 0, y: far, width: c, height: c },
      bottomRight: { x: far, y: far, width: c, height: c },
    };
    const drawn = supportsSvgBackdropFilter() ? pieces.map((piece) => [piece, createDisplacementMap(areas[piece], shape)] as const) : null;
    const displacement = drawn?.every(([, url]) => url) ? (Object.fromEntries(drawn) as Record<Piece, string>) : null;
    const frame = requestAnimationFrame(() => setMaps({ light, displacement }));
    return () => cancelAnimationFrame(frame);
  }, [radius]);

  /* Keep the refraction's pieces on the pane's edges as it resizes */
  useLayoutEffect(() => {
    const pane = paneRef.current;
    const filter = filterRef.current;
    if (!pane || !filter) return;
    const fit = () => {
      const width = pane.offsetWidth;
      const height = pane.offsetHeight;
      const c = radius;
      const right = width - c;
      const bottom = height - c;
      const across = Math.max(0, right - c + 2);
      const down = Math.max(0, bottom - c + 2);
      const boxes: Record<Piece, [number, number, number, number]> = {
        top: [c - 1, 0, across, c],
        bottom: [c - 1, bottom, across, c],
        left: [0, c - 1, c, down],
        right: [right, c - 1, c, down],
        topLeft: [0, 0, c, c],
        topRight: [right, 0, c, c],
        bottomLeft: [0, bottom, c, c],
        bottomRight: [right, bottom, c, c],
      };
      filter.setAttribute("width", String(width));
      filter.setAttribute("height", String(height));
      filter.querySelectorAll<SVGFEImageElement>("feImage").forEach((image, index) => {
        ["x", "y", "width", "height"].forEach((name, at) => image.setAttribute(name, String(boxes[pieces[index]][at])));
      });
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(pane);
    return () => observer.disconnect();
  }, [maps, radius]);

  const style: Record<string, string> = { "--glass-radius": `${radius}px` };
  if (maps) {
    style["--glass-light"] = `url(${maps.light})`;
    style["--glass-slice"] = String(100 * (radius / (radius * 2 + 2))) + "%";
  }
  if (maps?.displacement) style["--glass-filter"] = `url(#${filterId})`;

  return (
    <div ref={paneRef} {...rest} className={`glass-panel${maps ? " glass-panel--lit" : ""}${className ? ` ${className}` : ""}`} style={style}>
      {maps?.displacement && (
        <svg className="glass-panel__defs" aria-hidden="true" focusable="false">
          <filter ref={filterRef} id={filterId} x="0" y="0" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feFlood floodColor="rgb(128, 128, 128)" result="flat" />
            {pieces.map((piece) => (
              <feImage key={piece} href={maps.displacement?.[piece]} preserveAspectRatio="none" result={piece} />
            ))}
            <feMerge result="map">
              <feMergeNode in="flat" />
              {pieces.map((piece) => (
                <feMergeNode key={piece} in={piece} />
              ))}
            </feMerge>
            <GlassRefraction />
          </filter>
        </svg>
      )}
    </div>
  );
}
