import type { ReactNode } from "react";
import { GlassNav, type NavLabel } from "./glass-nav";
import { HeroGlow } from "./hero-glow";
import { RedesignFooter } from "./redesign-footer";
import { TopBar } from "./top-bar";
import "./redesign-canvas.css";

type PageCanvasProps = {
  children: ReactNode;
  /* The pill item this page belongs to, or null if it has none */
  current: NavLabel | null;
};

/** Every page but the home page: the maroon canvas with its glow, top bar, footer and glass pill */
export function PageCanvas({ children, current }: PageCanvasProps) {
  return (
    <div className="redesign-canvas">
      <HeroGlow />
      <TopBar />
      {children}
      <RedesignFooter />
      <GlassNav current={current} />
    </div>
  );
}
