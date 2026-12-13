import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  eslint: { ignoreDuringBuilds: true },
  devIndicators: false,
  // The function applies migrations/ on first use when the build step had no DATABASE_URL.
  outputFileTracingIncludes: {
    "/api/**": ["./migrations/**/*"],
    "/*": ["./migrations/**/*"],
  },
};

export default nextConfig;
