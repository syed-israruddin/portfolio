import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { ArrowIcon } from "./arrow-icon";
import "./slide-button.css";

const icons = {
  /* Traced from the design: an arrow dropping into an open tray */
  download: (
    <svg width="17" height="20" viewBox="0 0 48 56" fill="none" stroke="currentColor" strokeWidth="5.7" aria-hidden="true">
      <path d="M16.3 16.5h-5.8A7.5 7.5 0 0 0 3 24v21.5a7.5 7.5 0 0 0 7.5 7.5h27a7.5 7.5 0 0 0 7.5-7.5V24a7.5 7.5 0 0 0-7.5-7.5h-6.2" />
      <path d="M24 3v33M15 27.8l9 8.2 9-8.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  /* Same tray and stroke, with the arrow leaving through the top right corner */
  external: (
    <svg width="18.5" height="18.5" viewBox="0 0 52 52" fill="none" stroke="currentColor" strokeWidth="5.7" aria-hidden="true">
      <path d="M24 11H10.5A7.5 7.5 0 0 0 3 18.5v23a7.5 7.5 0 0 0 7.5 7.5h23a7.5 7.5 0 0 0 7.5-7.5V28" />
      <path d="M22 30 49 3M33.5 3H49v15.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  back: <ArrowIcon direction="left" />,
};

type SlideButtonProps = Omit<ComponentProps<"a">, "href" | "children" | "className"> & {
  href: string;
  icon: keyof typeof icons;
  children: ReactNode;
};

/**
 * The site's main button: a cream pill with its icon in a red circle on the
 * left. On hover or keyboard focus the circle slides across, bounces off the
 * right edge and settles there, and the pill fills with its red behind it.
 *
 * The label is drawn twice, red underneath and cream inside the red fill, so
 * each letter changes colour exactly where the fill's edge crosses it.
 */
export function SlideButton({ href, icon, children, ...rest }: SlideButtonProps) {
  const content = (
    <>
      <span className="slide-button__label">{children}</span>
      <span className="slide-button__fill" aria-hidden="true">
        <span className="slide-button__label">{children}</span>
      </span>
      <span className="slide-button__track" aria-hidden="true">
        <span className="slide-button__circle">{icons[icon]}</span>
      </span>
    </>
  );

  /* Pages get client-side navigation; files and new tabs are plain links */
  return href.startsWith("/") && !rest.download && !rest.target ? (
    <Link {...rest} className="slide-button" href={href}>
      {content}
    </Link>
  ) : (
    <a {...rest} className="slide-button" href={href}>
      {content}
    </a>
  );
}
