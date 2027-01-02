/**
 * The "What's on my dock?" section: the single source for both the desktop dock
 * and the mobile grid. Order here is the order on the page.
 *
 * Each `id` is also the icon's filename: drop `<id>.svg`, `.webp` or `.png` into
 * public/assets/toolkit/ and it's picked up (see components/toolkit/resolve-icons.ts).
 */
export type ToolkitTool = {
  id: string;
  name: string;
  /* Used in the mobile grid and stacks, where space is tight */
  short?: string;
  /* Defaults to the group's category */
  category?: string;
  description: string;
};

/* A family of tools: opens its children, and shows its intro while open */
export type ToolkitStack = {
  id: string;
  name: string;
  short?: string;
  intro: string;
  children: ToolkitTool[];
};

export type ToolkitItem = ToolkitTool | ToolkitStack;
/* `note` is handwritten beside the group on the desktop dock */
export type ToolkitGroup = { category: string; note: string; items: ToolkitItem[] };

export const isStack = (item: ToolkitItem): item is ToolkitStack => "children" in item;

export const toolkit: ToolkitGroup[] = [
  {
    category: "Design",
    note: "design toolkit",
    items: [
      {
        id: "figma", name: "Figma",
        intro: "I use Figma to work out how a flow should feel, then turn the patterns that work into reusable components.",
        children: [
          { id: "figma-motion", name: "Figma Motion", short: "Motion", category: "Motion", description: "I fine-tune timing and easing right alongside the screens I’m designing." },
          { id: "figma-make", name: "Figma Make", short: "Make", category: "AI & Prototyping", description: "I turn a design into something I can try, especially when a static screen leaves an interaction open to interpretation." },
        ]
      },
      {
        id: "adobe-creative-cloud", name: "Adobe Creative Cloud", short: "Adobe",
        intro: "I use these three tools for the graphic design work that goes into a finished project.",
        children: [
          { id: "indesign", name: "Adobe InDesign", short: "InDesign", description: "I use Data Merge to turn a spreadsheet of student names into individually typeset certificates." },
          { id: "illustrator", name: "Adobe Illustrator", short: "Illustrator", description: "I draw and refine vector artwork, checking that the details hold up at small sizes." },
          { id: "photoshop", name: "Adobe Photoshop", short: "Photoshop", description: "I retouch photos and build compositions for mockups and case studies." },
        ]
      },
      {
        id: "affinity", name: "Affinity",
        intro: "I use the Affinity suite for illustration, photo editing and page layout.",
        children: [
          { id: "affinity-designer", name: "Affinity Designer", short: "Designer", description: "I use precise curves and shapes to build scalable graphics." },
          { id: "affinity-photo", name: "Affinity Photo", short: "Photo", description: "I adjust colour and lighting so photos feel consistent when they sit side by side." },
          { id: "affinity-publisher", name: "Affinity Publisher", short: "Publisher", description: "I use grids and text styles to keep longer documents easy to follow." },
        ]
      },
      { id: "sketch", name: "Sketch", description: "I explore native interface layouts and compare variations of the same screen." },
      { id: "framer", name: "Framer", description: "I experiment with responsive layouts and scroll interactions in the browser." },
    ]
  },
  {
    category: "AI",
    note: "AI stack",
    items: [
      {
        id: "claude", name: "Claude",
        intro: "I use Claude to explore an idea visually and then work through how to build it.",
        children: [
          { id: "claude-code", name: "Claude Code", short: "Code", description: "I used Claude Code to build and launch a private interactive archive of messages and voice notes." },
          { id: "claude-design", name: "Claude Design", short: "Design", description: "I compare different visual directions before committing to a layout." },
        ]
      },
      { id: "chatgpt", name: "ChatGPT", description: "I use ChatGPT to challenge my assumptions and find clearer ways to explain design decisions." },
      { id: "codex", name: "Codex", description: "I use Codex to work through implementation details and check how interactions behave." },
      { id: "recraft", name: "Recraft", description: "I explore illustration styles and develop vector assets that feel like part of the same family." },
    ]
  },
  {
    category: "Motion",
    note: "making\nthings move",
    items: [
      { id: "rive", name: "Rive", description: "I design animations that respond to what someone does, like pressing a button or dragging a control." },
      { id: "lottiefiles", name: "LottieFiles", description: "I preview lightweight animations and check their timing at the size they’ll appear in the interface." },
    ]
  },
  {
    category: "Build & Ship",
    note: "bringing the canvas to life",
    items: [
      { id: "xcode", name: "Xcode", description: "I build and test iOS interfaces, checking how they behave on different devices." },
      { id: "swiftui", name: "SwiftUI", description: "I used SwiftUI to bring screens I designed for Omawe into the shipped app." },
      { id: "github", name: "GitHub", description: "I keep track of changes and review how a design has been translated into code." },
      { id: "vercel", name: "Vercel", description: "I deploy web projects and use previews to try changes on my own devices before publishing." },
      { id: "cloudflare", name: "Cloudflare", description: "I manage DNS records and connect my domains and subdomains to the projects I build." },
    ]
  },
];

/* The phone and tablet grid leads with these, in this order, then the rest in page order.
   The first six show straight away; the others wait behind "See more". */
const mobileFirst = ["figma", "claude", "affinity", "chatgpt", "swiftui", "rive", "vercel"];
const MOBILE_SHOWN = 6;

const mobileRank = (item: ToolkitItem) => (mobileFirst.includes(item.id) ? mobileFirst.indexOf(item.id) : mobileFirst.length);
const mobileItems = toolkit.flatMap((group) => group.items).sort((a, b) => mobileRank(a) - mobileRank(b));
export const mobileShown = mobileItems.slice(0, MOBILE_SHOWN);
export const mobileMore = mobileItems.slice(MOBILE_SHOWN);

export type ToolkitLeaf = ToolkitTool & { category: string; parent: ToolkitStack | null };

/* Every stack, and every tool that opens a description, in page order */
export const toolkitStacks: ToolkitStack[] = toolkit.flatMap((group) => group.items.filter(isStack));
export const toolkitLeaves: ToolkitLeaf[] = toolkit.flatMap((group) =>
  group.items.flatMap((item): ToolkitLeaf[] =>
    isStack(item)
      ? item.children.map((child) => ({ ...child, category: child.category ?? group.category, parent: item }))
      : [{ ...item, category: item.category ?? group.category, parent: null }],
  ),
);
