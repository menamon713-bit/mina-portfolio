import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  productionBrowserSourceMaps: false,
  outputFileTracingIncludes: {
    "/api/[...route]": ["./public/index.html"],
  },
};
export default nextConfig;
