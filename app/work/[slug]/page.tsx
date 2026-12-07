import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CaseStudyLayout } from "@/components/case-study/case-study-layout";
import { GlassNav } from "@/components/glass-nav";
import { HeroGlow } from "@/components/hero-glow";
import { RedesignFooter } from "@/components/redesign-footer";
import { SiteFooter } from "@/components/site-footer";
import { TopBar } from "@/components/top-bar";
import { getProjectBySlug, projects, redesignedCaseStudies } from "@/content/projects";
import { googleSansFlex } from "../../fonts";
import "@/components/redesign-canvas.css";
import "@/components/case-study/case-study-redesign.css";

type CaseStudyPageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return projects.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: CaseStudyPageProps): Promise<Metadata> {
  const { slug } = await params;
  const project = getProjectBySlug(slug);

  if (!project) return {};

  return {
    title: project.caseStudy.metaTitle,
    description: project.caseStudy.metaDescription,
  };
}

export default async function CaseStudyPage({ params }: CaseStudyPageProps) {
  const { slug } = await params;
  const project = getProjectBySlug(slug);

  if (!project) notFound();

  /* Redesigned case studies sit on the home page's maroon canvas, with its top bar, glass pill and footer */
  if (redesignedCaseStudies.has(project.slug)) {
    return (
      <div className={`redesign case-study-redesign ${googleSansFlex.variable}`}>
        <div className="redesign-canvas">
          <HeroGlow />
          <TopBar />
          <CaseStudyLayout project={project} />
          <RedesignFooter />
          <GlassNav current="Work" />
        </div>
      </div>
    );
  }

  return (
    <>
      <CaseStudyLayout project={project} />
      <SiteFooter />
    </>
  );
}
