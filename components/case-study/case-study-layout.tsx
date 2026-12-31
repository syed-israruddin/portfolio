import Link from "next/link";
import { AppStoreBadge } from "@/components/app-store-badge";
import { ArrowIcon } from "@/components/arrow-icon";
import { BetterboxdCaseStudyContent } from "@/components/case-study/betterboxd-case-study-content";
import { ImageCarousel } from "@/components/case-study/image-carousel";
import { RippleText } from "@/components/ripple-text";
import type { Project } from "@/content/projects";
import "./case-study.css";

export function CaseStudyLayout({ project }: { project: Project }) {
  const { status, summary, metaDescription, details, heroCarousel } = project.caseStudy;
  /* Nothing below the header yet: it fills the first screen on its own */
  const headerOnly = Boolean(status) && !heroCarousel;

  return (
    <main className="case-study">
      <header className={`case-study-metadata${headerOnly ? " case-study-metadata--alone" : ""}`} data-glow-anchor>
        <div className="case-study-metadata__content">
          {status && (
            <>
              <Link className="case-study-metadata__back" href="/#work">
                <ArrowIcon direction="left" />
                Back to selected works
              </Link>
              <p className="case-study-metadata__status">{status}</p>
            </>
          )}
          <h1>
            <RippleText text={project.name} />
          </h1>
          <p className="case-study-metadata__summary">{summary ?? metaDescription}</p>
          {project.appStore && (
            <div className="case-study-metadata__app-store">
              <AppStoreBadge {...project.appStore} />
            </div>
          )}
          {details && (
            <dl className="case-study-metadata__details">
              {details.map(({ label, value, wide }) => (
                <div key={label} className={wide ? "case-study-metadata__detail--wide" : undefined}>
                  <dt>{label}:</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </header>
      {heroCarousel && <ImageCarousel initialIndex={heroCarousel.initialIndex} projectName={project.name} slides={heroCarousel.slides} />}
      {project.slug === "betterboxd" && <BetterboxdCaseStudyContent />}
    </main>
  );
}
