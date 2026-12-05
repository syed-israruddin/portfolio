import type { Metadata } from "next";
import { HeroGlow } from "@/components/hero-glow";
import { HeroHeader } from "@/components/hero-header";
import { WorkShowcase } from "@/components/work-showcase";
import "@/components/redesign-canvas.css";
import { googleSansFlex } from "../fonts";

export const metadata: Metadata = {
  title: "Syed Israruddin - Product Designer",
};

export default function RedesignPage() {
  return (
    <main className={`redesign ${googleSansFlex.variable}`}>
      <div className="redesign-canvas">
        <HeroGlow />
        <HeroHeader />
        <WorkShowcase />
      </div>
    </main>
  );
}
