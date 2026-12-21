/**
 * File: apps/admin/next.config.ts
 * Purpose: Next.js 16 configuration for the isolated Admin Portal (@heartist/admin).
 *          Configures monorepo workspace transpilation, Turbopack root resolution,
 *          and strict Admin Portal HTTP security headers (including X-Robots-Tag: noindex).
 * Parent / Consumers: Loaded by Next.js CLI during `dev:admin` and `build:admin`
 *                     (Vercel project: heartist-admin, Root Directory: apps/admin).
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
        headers: buildSecurityHeaders({ app: "admin" }),
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/admin",
        destination: "/",
        permanent: true,
      },
      {
        source: "/admin/:path*",
        destination: "/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
