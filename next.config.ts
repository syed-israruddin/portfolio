import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  redirects() {
    return [
      // The redesign was previewed at /redesign before it became the home page
      { source: "/redesign", destination: "/", permanent: false },
      // The resume used to have its own page; it's now a section of the home page
      { source: "/resume", destination: "/#resume", permanent: false },
    ];
  },
};

export default nextConfig;
