/**
 * File: apps/admin/app/layout.tsx
 * Purpose: Root Next.js App Router layout for the isolated Admin Portal (@heartist/admin).
 *          Configures typography, pre-paint Dark/Light theme initialization, and
 *          shared system settings synchronization. Protected routes enforce auth
 *          inside apps/admin/app/(protected)/layout.tsx.
 * Parent / Consumers: Top-level layout wrapping /login and /(protected)/** in apps/admin.
 */

import type { Metadata } from "next";
import { Geist, Geist_Mono, Outfit } from "next/font/google";
import "./globals.css";
import SystemSettingsListener from "@/components/SystemSettingsListener";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const outfit = Outfit({
  weight: ["400", "700", "900"],
  subsets: ["latin"],
  variable: "--font-outfit",
});

export const metadata: Metadata = {
  title: "Heartist Admin Portal",
  description: "Dedicated administrative console for Heartist Ministry Portal.",
  robots: {
    index: false,
    follow: false,
  },
};

// Pre-paint theme initialization preventing white flash on load
const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("heartistTheme");var m=t==="light"?"light":"dark";document.documentElement.setAttribute("data-theme",m);document.documentElement.style.colorScheme=m;var meta=document.querySelector('meta[name="color-scheme"]');if(meta)meta.content=m;}catch(e){}})();`;

/**
 * AdminRootLayout renders the HTML document shell for the standalone Admin Portal.
 */
export default function AdminRootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="dark"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${outfit.variable}`}
    >
      <head>
        <meta name="color-scheme" content="dark" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <SystemSettingsListener />
        {children}
      </body>
    </html>
  );
}
