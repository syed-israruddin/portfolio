export type Project = {
  slug: string;
  name: string;
  /* Live apps: Apple's badge shows on the home page and the case study */
  appStore?: { alt: string; href: string };
  caseStudy: {
    metaTitle: string;
    metaDescription: string;
    /* Shown above the title while the case study is still being written */
    status?: string;
    /* Opening paragraph; falls back to metaDescription */
    summary?: string;
    /* The panel under the summary. `wide` rows take its full width. */
    details?: Array<{ label: string; value: string; wide?: boolean }>;
    heroCarousel?: {
      initialIndex?: number;
      slides: Array<{
        alt: string;
        label: string;
        src?: string;
      }>;
    };
  };
};

export const projects: Project[] = [
  {
    slug: "omawe",
    name: "Omawe",
    appStore: {
      alt: "Download Omawe on the App Store",
      href: "https://apps.apple.com/id/app/omawe-group-trip-tracker/id6788641544?itscg=30200&itsct=apps_box_link&mttnsubad=6788641544",
    },
    caseStudy: {
      metaTitle: "Omawe Case Study — Syed Israruddin",
      metaDescription: "A product design case study for Omawe, a group trip awareness app.",
      status: "Full case study coming soon",
      summary:
        "Omawe is a group travel app that helps people stay aware of a shared journey through Live Activities. Everyone in a trip can see their distance and ETA to a shared destination, right from the Lock Screen and Dynamic Island.",
      details: [
        { label: "Role", value: "Product Designer" },
        { label: "Team", value: "5 Members" },
        { label: "Timeline", value: "3 Weeks", wide: true },
        {
          label: "Technologies",
          value: "SwiftUI, MapKit, Core Location, ActivityKit, CloudKit, UserNotifications",
          wide: true,
        },
      ],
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
  },
  {
    slug: "betterboxd",
    name: "Betterboxd",
    caseStudy: {
      metaTitle: "Betterboxd Case Study — Syed Israruddin",
      metaDescription: "A product design case study for Betterboxd, a reflective journaling space for film lovers.",
      summary:
        "Betterboxd challenges the traditional film-tracking experience by shifting the focus from rating movies to reflecting on them. Through thoughtful prompts and flexible ways to express themselves, users can explore and preserve their personal connection to film.",
      details: [
        { label: "Role", value: "Lead Product Designer" },
        { label: "Timeline", value: "6 weeks" },
        { label: "Team", value: "6 Designers" },
        { label: "Deliverable", value: "End-to-end Interactive High-Fidelity Prototype" },
      ],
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
  },
  {
    slug: "jared",
    name: "Jared",
    caseStudy: {
      metaTitle: "Jared Case Study — Syed Israruddin",
      metaDescription: "A product design case study for Jared, an AI-assisted reading companion.",
      status: "Case study coming soon",
    },
  },
  {
    slug: "pastcast",
    name: "PastCast",
    caseStudy: {
      metaTitle: "PastCast Case Study — Syed Israruddin",
      metaDescription: "A product design case study for PastCast, a nostalgic weather experience.",
      status: "Case study coming soon",
    },
  },
  {
    slug: "digitale",
    name: "Digitale",
    appStore: { alt: "Download Digitale on the App Store", href: "https://apps.apple.com/us/app/digitale/id6835331964" },
    caseStudy: {
      metaTitle: "Digitale Case Study — Syed Israruddin",
      metaDescription: "A product design case study for Digitale, an iPad app that helps families build healthier digital habits together.",
      status: "Case study coming soon",
    },
  },
  {
    slug: "cook-or-cooked",
    name: "Cook or Cooked",
    caseStudy: {
      metaTitle: "Cook or Cooked Case Study — Syed Israruddin",
      metaDescription: "A Cook or Cooked product design case study by Syed Israruddin.",
      status: "Case study coming soon",
    },
  },
];

export const getProjectBySlug = (slug: string) => projects.find((project) => project.slug === slug);
