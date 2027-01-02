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
  /* null: an icon and a name, with nothing to open */
  description: string | null;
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

/* Whether clicking it does anything */
export const opens = (item: ToolkitItem) => isStack(item) || item.description !== null;

export const toolkit: ToolkitGroup[] = [
  {
    category: "Design",
    note: "design toolkit",
    items: [
      {
        id: "figma", name: "Figma",
        intro: "Home sweet home. Figma is my first port of call when figuring out how a flow should look and feel.",
        children: [
          { id: "figma-motion", name: "Figma Motion", short: "Motion", description: null },
          { id: "figma-make", name: "Figma Make", short: "Make", description: null },
        ]
      },
      {
        id: "adobe-creative-cloud", name: "Adobe Creative Cloud", short: "Adobe",
        intro: "My original toolkit. Long before I was designing interfaces, I was designing just about everything else in these three. I still use the suite to play around with typography, explore illustration and create little things that bring me joy.",
        children: [
          { id: "indesign", name: "Adobe InDesign", short: "InDesign", description: null },
          { id: "illustrator", name: "Adobe Illustrator", short: "Illustrator", description: null },
          { id: "photoshop", name: "Adobe Photoshop", short: "Photoshop", description: null },
        ]
      },
      {
        id: "affinity", name: "Affinity",
        intro: "Another familiar trio from my graphic design days. Still very much in rotation.",
        children: [
          { id: "affinity-designer", name: "Affinity Designer", short: "Designer", description: null },
          { id: "affinity-photo", name: "Affinity Photo", short: "Photo", description: null },
          { id: "affinity-publisher", name: "Affinity Publisher", short: "Publisher", description: null },
        ]
      },
    ]
  },
  {
    category: "AI",
    note: "AI stack",
    items: [
      {
        id: "claude", name: "Claude",
        intro: "Claude is where my initial design flows are either validated or absolutely torn apart. Both outcomes are always useful.",
        children: [
          { id: "claude-code", name: "Claude Code", short: "Code", description: "I use Claude Code to bring my designs to life and occasionally find out that something was a lot easier to design than it is to build." },
          { id: "claude-design", name: "Claude Design", short: "Design", description: "I compare different visual directions before committing to a layout." },
        ]
      },
      { id: "chatgpt", name: "ChatGPT", description: "My favourite devil’s advocate. Particularly useful when I need a better explanation for a design decision than “it just feels right.” If I still can’t justify it after a bit of back and forth, I rethink the decision." },
      { id: "codex", name: "Codex", description: null },
      { id: "recraft", name: "Recraft", description: "I used Recraft to create illustrated assets for Cook or Cooked, a game I worked on at the Apple Developer Academy." },
    ]
  },
  {
    category: "Motion",
    note: "making\nthings move",
    items: [
      { id: "rive", name: "Rive", description: "Rive helps me bring the little interactions on a screen to life. The ones you might barely notice but would miss if they were gone." },
      { id: "lottiefiles", name: "LottieFiles", description: "My go-to for adding a little personality to onboarding screens and transitions." },
    ]
  },
  {
    category: "Build & Ship",
    note: "bringing the canvas to life",
    items: [
      { id: "xcode", name: "Xcode", description: null },
      { id: "swiftui", name: "SwiftUI", description: null },
      { id: "github", name: "GitHub", description: null },
      { id: "vercel", name: "Vercel", description: null },
      { id: "cloudflare", name: "Cloudflare", description: null },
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

/* Every stack, and every other tool, in page order */
export const toolkitStacks: ToolkitStack[] = toolkit.flatMap((group) => group.items.filter(isStack));
export const toolkitLeaves: ToolkitLeaf[] = toolkit.flatMap((group) =>
  group.items.flatMap((item): ToolkitLeaf[] =>
    isStack(item)
      ? item.children.map((child) => ({ ...child, category: group.category, parent: item }))
      : [{ ...item, category: group.category, parent: null }],
  ),
);
