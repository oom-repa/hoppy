import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Samostatný server pro Docker (záložní cesta mimo Vercel).
  output: "standalone",
  // Pojistka při prvním demo přihlášení spouští seed.sql a nahrává seed/photos (lib/demo-setup.mjs).
  outputFileTracingIncludes: {
    "/api/auth/*": ["./seed.sql", "./seed/photos/*"],
    // Tlačítko „Přegenerovat demo data“ (server action resetDemoData) spouští seed.sql znovu.
    "/admin": ["./seed.sql"],
    "/o-demu": ["./seed.sql"],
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
