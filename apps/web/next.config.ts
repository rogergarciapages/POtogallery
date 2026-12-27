import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@potoalbum/album-schema"],
  webpack: (config, { dev }) => {
    if (dev) {
      // Ensure local workspace packages like @potoalbum/album-schema are never frozen in webpack cache
      config.snapshot = {
        ...config.snapshot,
        managedPaths: [],
      };
    }
    return config;
  },
};

export default nextConfig;
