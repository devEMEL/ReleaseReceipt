import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@primuslabs/zktls-core-sdk"],
  outputFileTracingIncludes: {
    "/api/**/*": ["./node_modules/@primuslabs/zktls-core-sdk/dist/algorithm/**/*"],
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
