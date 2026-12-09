import type { NextConfig } from "next";

// Every page here is per-person, live operational data, so the app renders on each request.
// shortcut: Cache Components and partial prefetching are off; revisit if navigation needs to feel instant at scale.
const nextConfig: NextConfig = {
  // The floating dev badge covers product text in demos and screenshots.
  devIndicators: false,
  // The people import accepts a CSV file up to 1 MB; the default action body limit is also 1 MB, which
  // would reject such a file before the import can explain why.
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
  // Browsers and crawlers still ask for /favicon.ico; the mark lives at /icon.svg.
  async redirects() {
    return [{ source: "/favicon.ico", destination: "/icon.svg", permanent: true }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
