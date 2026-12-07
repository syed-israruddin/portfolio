export type ProjectOverview = {
  heading: string;
  description: string;
  tags?: string[];
  mockup: { src: string; width: number; height: number; offsetX?: number; offsetY: number; renderWidth?: number };
  hoverColors: [string, string, string];
  hoverTextColor?: string;
  italicText?: string;
  reversed?: boolean;
  caseStudyStatus: string;
  appStoreBadge?: { alt: string; href: string };
};

export type Project = {
  slug: string;
  name: string;
  caseStudy: {
    metaTitle: string;
    metaDescription: string;
    inProgressDetails?: {
      label: string;
      summary: string;
      cta?: { href: string; label: string };
      metadata: Array<{ label: string; value: string }>;
    };
    headerMetadata?: {
      summary: string;
      role: string;
      timeline: string;
      team?: string;
      deliverable?: string;
    };
    heroCarousel?: {
      initialIndex?: number;
      slides: Array<{
        alt: string;
        label: string;
        src?: string;
      }>;
    };
  };
  overview?: ProjectOverview;
};

export type ProjectWithOverview = Project & { overview: ProjectOverview };

/* Case studies moved onto the redesign's canvas (the rest keep the old look for now) */
export const redesignedCaseStudies = new Set(["betterboxd"]);

export const projects: Project[] = [
  {
    slug: "omawe",
    name: "Omawe",
    caseStudy: {
      metaTitle: "Omawe Case Study — Syed Israruddin",
      metaDescription: "A product design case study for Omawe, a group trip awareness app.",
      inProgressDetails: {
        label: "Full case study coming soon",
        summary:
          "Omawe is a group travel app that helps people stay aware of a shared journey through Live Activities. Everyone in a trip can see their distance and ETA to a shared destination, right from the Lock Screen and Dynamic Island.",
        cta: {
          label: "Download on the App Store",
          href: "https://apps.apple.com/id/app/omawe-group-trip-tracker/id6788641544?itscg=30200&itsct=apps_box_link&mttnsubad=6788641544",
        },
        metadata: [
          { label: "Role", value: "Product Designer" },
          { label: "Team", value: "5 Members" },
          { label: "Timeline", value: "3 Weeks" },
          {
            label: "Technologies",
            value: "SwiftUI, MapKit, Core Location, ActivityKit, CloudKit, UserNotifications",
          },
        ],
      },
      heroCarousel: {
        initialIndex: 1,
        slides: [
          {
            label: "Omawe team",
            src: "/assets/omawe-team-image.jpg",
            alt: "The Omawe team with their app prototypes and design work",
          },
          {
            label: "Omawe on the App Store",
            src: "/assets/omawe-app-store-image.jpg",
            alt: "Omawe available on the Apple App Store",
          },
          {
            label: "Omawe group travel experience",
            src: "/assets/omawe-case-study-hero-image.png",
            alt: "Omawe group travel app interface",
          },
        ],
      },
    },
    overview: {
      heading: "Transforming passive location sharing into active trip awareness.",
      description: "Group travel means constant map checks and “Where are you?” messages. Omawe uses Live Activities to make everyone’s progress and ETA visible at a glance.",
      tags: ["Real-time experiences", "Interaction design"],
      mockup: { src: "/assets/omawe-hifi-mockups.png", width: 823, height: 1408, offsetY: -36 },
      hoverColors: ["#cccccc", "#7FD4CB", "#085149"],
      italicText: "Omawe",
      caseStudyStatus: "Case study in progress",
      appStoreBadge: {
        alt: "Download Omawe on the App Store",
        href: "https://apps.apple.com/id/app/omawe-group-trip-tracker/id6788641544?itscg=30200&itsct=apps_box_link&mttnsubad=6788641544",
      },
    },
  },
  {
    slug: "betterboxd",
    name: "Betterboxd",
    caseStudy: {
      metaTitle: "Betterboxd Case Study — Syed Israruddin",
      metaDescription: "A product design case study for Betterboxd, a reflective journaling space for film lovers.",
      headerMetadata: {
        summary:
          "Betterboxd challenges the traditional film-tracking experience by shifting the focus from rating movies to reflecting on them. Through thoughtful prompts and flexible ways to express themselves, users can explore and preserve their personal connection to film.",
        role: "Lead Product Designer",
        timeline: "6 weeks",
        team: "6 Designers",
        deliverable: "End-to-end Interactive High-Fidelity Prototype",
      },
      heroCarousel: {
        initialIndex: 0,
        slides: [
          {
            label: "Betterboxd journalling experience",
            alt: "Betterboxd journalling experience on mobile",
            src: "/assets/betterboxd-hero-graphic.jpg",
          },
          {
            label: "Betterboxd design team",
            alt: "The Betterboxd design team",
            src: "/assets/betterboxd-hero-team.jpg",
          },
        ],
      },
    },
    overview: {
      heading: "Rethinking how film lovers remember the movies that move them (or don’t).",
      description: "While movie apps focus on ratings and reviews, Betterboxd creates a more personal space for film lovers to reflect through guided journaling.",
      tags: ["User Research", "Problem Framing", "Interaction Design"],
      mockup: { src: "/assets/betterboxd-hifi-mockups.png", width: 1718, height: 2545, offsetY: -49 },
      hoverColors: ["#525b70", "#141A27", "#AC8361"],
      hoverTextColor: "#ffffff",
      italicText: "Betterboxd",
      caseStudyStatus: "View Case Study",
      reversed: true,
    },
  },
  {
    slug: "jared",
    name: "Jared",
    caseStudy: {
      metaTitle: "Jared Case Study — Syed Israruddin",
      metaDescription: "A product design case study for Jared, an AI-assisted reading companion.",
    },
    overview: {
      heading: "Helping readers pick up exactly where they left off.",
      description: "Returning to a book after time away can feel overwhelming. Inspired by television’s “Previously on...” format, Jared uses AI-generated, spoiler-free recaps to help readers re-engage with their stories.",
      tags: ["AI Product Design", "Design Engineering"],
      mockup: { src: "/assets/jared-hifi-mockups.png", width: 1129, height: 1564, offsetX: -4, offsetY: 11, renderWidth: 306 },
      hoverColors: ["#791821", "#40291b", "#3d0e13"],
      hoverTextColor: "#ffffff",
      italicText: "Jared",
      caseStudyStatus: "Case study coming soon",
    },
  },
  {
    slug: "pastcast",
    name: "PastCast",
    caseStudy: {
      metaTitle: "PastCast Case Study — Syed Israruddin",
      metaDescription: "A product design case study for PastCast, a nostalgic weather experience.",
    },
    overview: {
      heading: "Reimagining the weather app as a tool for nostalgia, reflection and storytelling.",
      description: "Most weather apps look ahead. PastCast looks back, letting users revisit historical weather and reconnect with meaningful moments through a nostalgic, personal experience.",
      tags: ["Experience Design", "Data Storytelling", "iOS Design Principles"],
      mockup: { src: "/assets/pastcast-hifi-mockup.png", width: 1591, height: 2161, offsetY: -38 },
      hoverColors: ["#5496ff", "#83b0f8", "#f5f5f5"],
      hoverTextColor: "#2a2a2a",
      italicText: "PastCast",
      caseStudyStatus: "Case study coming soon",
      reversed: true,
    },
  },
  {
    slug: "digitale",
    name: "Digitale",
    caseStudy: {
      metaTitle: "Digitale Case Study — Syed Israruddin",
      metaDescription: "A product design case study for Digitale, an iPad app that helps families build healthier digital habits together.",
    },
  },
  {
    slug: "cook-or-cooked",
    name: "Cook or Cooked",
    caseStudy: {
      metaTitle: "Cook or Cooked Case Study — Syed Israruddin",
      metaDescription: "A Cook or Cooked product design case study by Syed Israruddin.",
    },
  },
];

const overviewProjectOrder = ["betterboxd", "omawe", "jared", "pastcast"];

export const overviewProjects: ProjectWithOverview[] = projects
  .filter((project): project is ProjectWithOverview => project.overview !== undefined)
  .sort(
    (first, second) =>
      overviewProjectOrder.indexOf(first.slug) - overviewProjectOrder.indexOf(second.slug),
  );

export const getProjectBySlug = (slug: string) => projects.find((project) => project.slug === slug);
