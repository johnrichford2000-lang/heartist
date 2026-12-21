/**
 * File: packages/security/src/headers.ts
 * Purpose: Builds strict, standardized HTTP response security headers shared
 *          by both Next.js applications (Member Portal and Admin Portal).
 * Parent / Consumers: Imported by apps/portal/next.config.ts and
 *                     apps/admin/next.config.ts inside async headers().
 */

export interface SecurityHeaderEntry {
  key: string;
  value: string;
}

export interface BuildSecurityHeadersOptions {
  /** Target application surface ("portal" for members, "admin" for administrators). */
  app: "portal" | "admin";
}

/**
 * Generates strict HTTP security headers tailored to either the Member Portal
 * or the isolated Admin Portal.
 *
 * @param options - Configuration specifying the target portal surface
 * @returns Array of Next.js header key/value pairs
 */
export function buildSecurityHeaders(
  options: BuildSecurityHeadersOptions
): SecurityHeaderEntry[] {
  const isAdmin = options.app === "admin";

  // Allow Supabase API/WebSockets, Google Fonts, Leaflet map tiles, and Bible verse APIs
  const connectSources = isAdmin
    ? "'self' https://*.supabase.co wss://*.supabase.co"
    : "'self' https://*.supabase.co wss://*.supabase.co https://beta.ourmanna.com https://bible-api.com https://*.tile.openstreetmap.org";

  const cspDirectives = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https://*.supabase.co https://*.tile.openstreetmap.org https://unpkg.com https://i.ytimg.com https://img.youtube.com",
    "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://open.spotify.com",
    `connect-src ${connectSources}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];

  const headers: SecurityHeaderEntry[] = [
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=()",
    },
    {
      key: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains; preload",
    },
    {
      key: "Content-Security-Policy",
      value: cspDirectives.join("; "),
    },
  ];

  // Prevent search engine indexing and intermediate caching on the Admin Portal
  if (isAdmin) {
    headers.push({ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" });
  }

  return headers;
}
