import type { Metadata } from "next";
import { AboutLetter } from "@/components/about-letter";
import { HeroGlow } from "@/components/hero-glow";
import { HeroHeader } from "@/components/hero-header";
import { RedesignFooter } from "@/components/redesign-footer";
import { ResumeSection } from "@/components/resume-section";
import { ToolkitSection } from "@/components/toolkit/toolkit-section";
import { TouchGlow } from "@/components/touch-glow";
import { WorkShowcase } from "@/components/work-showcase";
import "@/components/redesign-canvas.css";

export const metadata: Metadata = {
  title: "Syed Israruddin - Product Designer",
};

export default function HomePage() {
  return (
    <main>
      <div className="redesign-canvas">
        <TouchGlow />
        <HeroGlow />
        <HeroHeader />
        <WorkShowcase />
        <AboutLetter />
        <ToolkitSection />
        <ResumeSection />
        <RedesignFooter />
      </div>
    </main>
  );
}
