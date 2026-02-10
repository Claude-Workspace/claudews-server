import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Enable gzip compression for responses
  compress: true,
  // No static pages in API-only mode
  staticPageGenerationTimeout: 30,
};

export default nextConfig;
