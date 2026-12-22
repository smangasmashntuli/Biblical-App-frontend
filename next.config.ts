import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    proxyTimeout: 260000,
    turbopackPluginRuntimeStrategy: "workerThreads",
  },
  devIndicators: false,
  async rewrites() {
    return [
      {
        source: "/api/messages",
        destination: "http://127.0.0.1:3001/messages",
      },
    ];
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


