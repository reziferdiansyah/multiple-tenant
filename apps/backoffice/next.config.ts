import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Backoffice adalah SPA di balik login (semua halaman client component),
  // jadi Cache Components / prerender parsial tidak dipakai.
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
