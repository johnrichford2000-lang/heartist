/**
 * File: apps/admin/components/AdminBottomNav.tsx
 * Purpose: Responsive bottom navigation bar for the standalone Admin Portal
 *          (@heartist/admin). Uses root-relative Admin Portal paths (/, /users,
 *          /community, /fusion, /joint, /prayer, /audit-logs, /profile) and hides
 *          automatically on /fusion/* where the emerald Fusion Camp nav renders.
 * Parent / Consumers: Mounted inside apps/admin/app/(protected)/layout.tsx.
 */

"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { useRef, useEffect } from "react";

/**
 * AdminBottomNav provides quick module switching across all Admin Portal pages.
 */
export default function AdminBottomNav() {
  const pathname = usePathname();
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollNav = (direction: "left" | "right") => {
    if (!scrollRef.current) return;
    const container = scrollRef.current;
    const target =
      direction === "left" ? 0 : container.scrollWidth - container.clientWidth;
    container.scrollTo({ left: target, behavior: "smooth" });
  };

  // Keep active navigation tab scrolled into view on mobile/tablet
  useEffect(() => {
    if (!scrollRef.current) return;
    const activeEl = scrollRef.current.querySelector('[data-active="true"]');
    if (activeEl) {
      setTimeout(() => {
        activeEl.scrollIntoView({
          inline: "center",
          behavior: "smooth",
          block: "nearest",
        });
      }, 100);
    }
  }, [pathname]);

  // Hide on login and inside /fusion/* (which has its own green Fusion bottom bar)
  if (!pathname || pathname.startsWith("/login") || pathname.startsWith("/fusion")) {
    return null;
  }

  const isMain = pathname === "/";

  const navItems = [
    {
      href: "/",
      label: "Main",
      active: isMain,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      ),
    },
    {
      href: "/community",
      label: "Canvas",
      active: pathname.startsWith("/community"),
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      ),
    },
    {
      href: "/fusion",
      label: "Fusion",
      active: pathname.startsWith("/fusion"),
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 21 12 4 5 21" />
          <path d="M12 4v17" />
          <path d="M5 21h14" />
        </svg>
      ),
    },
    {
      href: "/joint",
      label: "HYN",
      active: pathname.startsWith("/joint"),
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 3z" />
        </svg>
      ),
    },
    {
      href: "/prayer",
      label: "Prayer",
      active: pathname.startsWith("/prayer"),
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3v18" />
          <path d="M12 3c-1.8 2.2-3.5 5.5-3.5 9.5 0 3.8 1.5 6.5 3.5 8.5" />
          <path d="M12 3c1.8 2.2 3.5 5.5 3.5 9.5 0 3.8-1.5 6.5-3.5 8.5" />
        </svg>
      ),
    },
    {
      href: "/users",
      label: "Users",
      active: pathname.startsWith("/users"),
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      ),
    },
    {
      href: "/audit-logs",
      label: "Audit",
      active: pathname.startsWith("/audit-logs"),
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      ),
    },
    {
      href: "/profile",
      label: "Profile",
      active: pathname.startsWith("/profile"),
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      ),
    },
  ];

  return (
    <div
      style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        width: "100%",
        background: "var(--admin-nav-bg)",
        borderTop: "1px solid var(--admin-nav-border)",
        backdropFilter: "blur(10px)",
        zIndex: 1000,
      }}
    >
      <button
        onClick={() => scrollNav("left")}
        className="nav-scroll-arrow"
        aria-label="Scroll navigation left"
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: "32px",
          background: "transparent",
          border: "none",
          color: "var(--neon-pink, #ff3366)",
          cursor: "pointer",
          zIndex: 5,
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-start",
          paddingLeft: "6px",
        }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="15 18 9 12 15 6" />
        </svg>
      </button>

      <div ref={scrollRef} className="responsive-bottom-nav-container custom-scrollbar">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            data-active={item.active ? "true" : undefined}
            className="responsive-nav-item"
            style={{ textDecoration: "none" }}
          >
            <span
              className="responsive-nav-icon"
              style={{
                color: item.active ? "#ff3366" : "var(--text-muted)",
                filter: item.active
                  ? "drop-shadow(0 0 5px rgba(255, 51, 102, 0.8))"
                  : "none",
                transition: "all 0.3s ease-in-out",
              }}
            >
              {item.icon}
            </span>
            <span
              className="responsive-nav-label"
              style={{
                color: item.active ? "#ff3366" : "var(--text-muted)",
                textShadow: item.active
                  ? "0 0 10px rgba(255, 51, 102, 0.8)"
                  : "none",
                transition: "all 0.3s ease-in-out",
              }}
            >
              {item.label}
            </span>
          </Link>
        ))}
      </div>

      <button
        onClick={() => scrollNav("right")}
        className="nav-scroll-arrow"
        aria-label="Scroll navigation right"
        style={{
          position: "absolute",
          right: 0,
          top: 0,
          bottom: 0,
          width: "32px",
          background: "transparent",
          border: "none",
          color: "var(--neon-pink, #ff3366)",
          cursor: "pointer",
          zIndex: 5,
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-end",
          paddingRight: "6px",
        }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </button>
    </div>
  );
}
