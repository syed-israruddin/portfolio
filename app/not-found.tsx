import { NotFoundMessage } from "@/components/not-found-message";

export default function NotFound() {
  return <NotFoundMessage title="Page not found." message="404: this page doesn’t exist, or it has moved." link={{ href: "/", label: "Back to home" }} />;
}
