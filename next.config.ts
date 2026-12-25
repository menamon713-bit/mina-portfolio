import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  productionBrowserSourceMaps: false,
  outputFileTracingIncludes: {
    "/": ["./public/index.html"],
    "/api/[...route]": ["./public/index.html"]
  }
};

export default nextConfig;
