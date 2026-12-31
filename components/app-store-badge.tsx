import Image from "next/image";
import "./app-store-badge.css";

/** Apple's "Download on the App Store" badge, linking to a live app */
export function AppStoreBadge({ alt, href }: { alt: string; href: string }) {
  return (
    <a className="app-store-badge" href={href} target="_blank" rel="noreferrer" aria-label={alt}>
      <Image src="/assets/app-store-badge.svg" alt="" width={120} height={40} />
    </a>
  );
}
