/**
 * File: apps/portal/next.config.ts
 * Purpose: Next.js 16 configuration for the public Member Portal (@heartist/portal).
 *          Configures monorepo workspace transpilation, Turbopack root resolution,
 *          strict Member Portal HTTP security headers, and legacy redirects.
 * Parent / Consumers: Loaded by Next.js CLI during `dev:portal` and `build:portal`.
 */

import path from "node:path";
import type { NextConfig } from "next";
import { buildSecurityHeaders } from "../../packages/security/src/headers";

const nextConfig: NextConfig = {
  transpilePackages: ["@heartist/shared", "@heartist/security"],
  turbopack: {
    root: path.join(__dirname, "../.."),
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: buildSecurityHeaders({ app: "portal" }),
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/fusion/inbox",
        destination: "/notifications",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
