import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    proxyTimeout: 260000,
    turbopackPluginRuntimeStrategy: "workerThreads",
  },
  devIndicators: false,
  async rewrites() {
    const port = Number(process.env.BIBLE_API_PORT ?? 3011);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error("Invalid local Bible API port");
    }
    return [
      {
        source: "/api/messages",
        destination: `http://127.0.0.1:${port}/messages`,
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

if (process.env.BIBLE_EXPORT === "1") {
  delete nextConfig.rewrites;
  nextConfig.output = "export";
}
export default nextConfig;
