import { existsSync } from "node:fs";
import path from "node:path";
import { toolkitLeaves, toolkitStacks } from "@/content/toolkit";

/* Best first: supplied vector art, then the lighter raster */
const extensions = ["svg", "webp", "png"];

/**
 * Finds each tool's icon in public/assets/toolkit/ by its id. Runs on the server
 * while the (static) home page is built, so visitors never request a missing
 * file; tools without one get a drawn tile instead (interim-icons.tsx).
 */
export function resolveToolkitIcons(): Record<string, string> {
  const directory = path.join(process.cwd(), "public", "assets", "toolkit");
  const icons: Record<string, string> = {};
  for (const { id } of [...toolkitStacks, ...toolkitLeaves]) {
    const extension = extensions.find((candidate) => existsSync(path.join(directory, `${id}.${candidate}`)));
    if (extension) icons[id] = `/assets/toolkit/${id}.${extension}`;
  }
  return icons;
}
