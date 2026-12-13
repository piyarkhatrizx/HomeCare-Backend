import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Loaded by Node at runtime instead of being bundled.
  serverExternalPackages: ["pg"],
  // The CSV store writes to data/; without this, every save hot-reloads open pages in dev.
  webpack: (config, { dev }) => {
    if (dev) config.watchOptions = { ...config.watchOptions, ignored: /[\\/](node_modules|\.git|\.next|data)[\\/]/ };
    return config;
  },
};

export default nextConfig;
