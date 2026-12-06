import { DesignersEye } from "./designers-eye";
import "./redesign-footer.css";

const links = [
  { label: "Email", href: "mailto:hello@syedisraruddin.com" }, // opens the visitor's mail app, addressed to me
  { label: "LinkedIn", href: "https://www.linkedin.com/in/syed-israruddin" },
  { label: "WhatsApp", href: "https://wa.me/61451634229" },
  { label: "Instagram", href: "https://www.instagram.com/syed1srar" },
];

/**
 * Footer: a soft divider, the Designer's Eye game on the left and contact links
 * (under "Let's connect!") on the right. `data-pill-open` tells the glass pill to open out fully here.
 */
export function RedesignFooter() {
  return (
    <footer className="redesign-footer" data-pill-open>
      <div className="redesign-footer__inner">
        <DesignersEye />
        <nav className="redesign-footer__links" aria-labelledby="footer-links-title">
          <h2 id="footer-links-title" className="redesign-footer__title">
            Let’s connect!
          </h2>
          {links.map((link) =>
            link.href.startsWith("mailto:") ? (
              <a key={link.label} href={link.href}>
                {link.label}
              </a>
            ) : (
              <a key={link.label} href={link.href} target="_blank" rel="noreferrer">
                {link.label}
              </a>
            ),
          )}
        </nav>
      </div>
    </footer>
  );
}
