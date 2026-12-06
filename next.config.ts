import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  redirects() {
    return [
      // The redesign was previewed at /redesign before it became the home page
      { source: "/redesign", destination: "/", permanent: false },
    ];
  },
};

export default nextConfig;
