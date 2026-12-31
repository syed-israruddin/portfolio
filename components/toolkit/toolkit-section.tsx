import { resolveToolkitIcons } from "./resolve-icons";
import { ToolkitDock } from "./toolkit-dock";

/** "What's on my dock?" — finds the icon files on the server, then hands over to the interactive dock */
export function ToolkitSection() {
  return <ToolkitDock icons={resolveToolkitIcons()} />;
}
