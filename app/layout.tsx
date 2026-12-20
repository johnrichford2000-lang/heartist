import type { Metadata } from "next";
import { Geist, Geist_Mono, Outfit } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const outfit = Outfit({
  weight: ["400", "700", "900"],
  subsets: ["latin"],
  variable: "--font-outfit",
});

import HamburgerMenu from "@/components/HamburgerMenu";
import ThemeToggle from "@/components/ThemeToggle";
import GlobalBottomNav from "@/components/GlobalBottomNav";
import AdminBottomNav from "@/components/AdminBottomNav";
import NotificationListener from "@/components/NotificationListener";
import SystemSettingsListener from "@/components/SystemSettingsListener";
import BlockEnforcer from "@/components/BlockEnforcer";

export const metadata: Metadata = {
  title: "Heartist Ministry Portal",
  description: "Main portal for Heartist Ministry, Fusion Camp, and Joint Fellowships.",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("heartistTheme");var m=t==="light"?"light":"dark";document.documentElement.setAttribute("data-theme",m);document.documentElement.style.colorScheme=m;var meta=document.querySelector('meta[name="color-scheme"]');if(meta)meta.content=m;}catch(e){}})();`;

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
        {/* Listeners & Enforcers */}
        <NotificationListener />
        <SystemSettingsListener />
        <BlockEnforcer />
        <ThemeToggle />
        <HamburgerMenu />
        {children}
        <GlobalBottomNav />
        <AdminBottomNav />
      </body>
    </html>
  );
}
