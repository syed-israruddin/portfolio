import { PageCanvas } from "./page-canvas";
import { RippleText } from "./ripple-text";
import { SlideButton } from "./slide-button";
import "./not-found-message.css";

type NotFoundMessageProps = {
  title: string;
  message: string;
  link: { href: string; label: string };
};

export function NotFoundMessage({ title, message, link }: NotFoundMessageProps) {
  return (
    <PageCanvas current={null}>
      <main className="not-found" data-glow-anchor>
        <h1>
          <RippleText text={title} />
        </h1>
        <p>{message}</p>
        <SlideButton href={link.href} icon="back">
          {link.label}
        </SlideButton>
      </main>
    </PageCanvas>
  );
}
