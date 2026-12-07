import Link from "next/link";
import "./hero-header.css";

/** The pinned top bar: name on the left, email on the right, over a soft fading blur */
export function TopBar() {
  return (
    <header className="hero-header__bar">
      <Link className="hero-header__identity" href="/">
        Syed Israruddin • Product Designer
      </Link>
      <a className="hero-header__email" href="mailto:hello@syedisraruddin.com">
        hello@syedisraruddin.com
      </a>
    </header>
  );
}
