import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Loaded by Node at runtime instead of being bundled.
  serverExternalPackages: ["pg"],
};

export default nextConfig;
