import { NotFoundMessage } from "@/components/not-found-message";

export default function CaseStudyNotFound() {
  return (
    <NotFoundMessage
      title="Case study not found."
      message="404: this case study doesn’t exist, or it has moved."
      link={{ href: "/#work", label: "Back to selected works" }}
    />
  );
}
