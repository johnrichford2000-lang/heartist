/**
 * File: apps/portal/app/layout.tsx
 * Purpose: Root Next.js App Router layout for the public Member Portal (@heartist/portal).
 *          Loads fonts, injects FOUC-free Dark/Light theme initialization, and mounts
 *          member-only listeners, HamburgerMenu, and GlobalBottomNav (zero admin chrome).
 * Parent / Consumers: Top-level layout wrapping all member routes under apps/portal/app/**.
 */

import type { Metadata } from "next";
import { Geist, Geist_Mono, Outfit } from "next/font/google";
import "./globals.css";

import HamburgerMenu from "@/components/HamburgerMenu";
import GlobalBottomNav from "@/components/GlobalBottomNav";
import NotificationListener from "@/components/NotificationListener";
import SystemSettingsListener from "@/components/SystemSettingsListener";
import BlockEnforcer from "@/components/BlockEnforcer";

// Configure Google Fonts mapped to CSS custom properties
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
  title: "Heartist Ministry Portal",
  description: "Main portal for Heartist Ministry, Fusion Camp, and Joint Fellowships.",
};

// Synchronous pre-paint theme script preventing light/dark flash on initial load
const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("heartistTheme");var m=t==="light"?"light":"dark";document.documentElement.setAttribute("data-theme",m);document.documentElement.style.colorScheme=m;var meta=document.querySelector('meta[name="color-scheme"]');if(meta)meta.content=m;}catch(e){}})();`;

/**
 * RootLayout mounts member-facing global listeners and navigation around page children.
 */
export default function RootLayout({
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
        {/* Member real-time listeners and ban enforcement */}
        <NotificationListener />
        <SystemSettingsListener />
        <BlockEnforcer />

        {/* Member navigation drawer */}
        <HamburgerMenu />

        {/* Active member route content */}
        {children}

        {/* Member bottom navigation bar */}
        <GlobalBottomNav />
      </body>
    </html>
  );
}
