/**
 * File: apps/admin/components/AdminHamburgerMenu.tsx
 * Purpose: Dedicated slide-out navigation drawer for the isolated Admin Portal.
 *          Displays verified admin avatar (with resilient fallback), inline F1
 *          ThemeToggle, live pending appeals/reports indicator, admin module links
 *          (including Audit Logs), and real Supabase Auth sign-out.
 * Parent / Consumers: Mounted inside apps/admin/app/(protected)/layout.tsx.
 */

"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ThemeToggle from "@/components/ThemeToggle";
import BadgeIcon, { BadgePill, getBadgeDefinition } from "@/components/BadgeIcon";
import { supabase } from "@/lib/supabase";
import { formatCapitalizedName } from "@/utils/formatName";
import { useVerifiedAdmin } from "./AdminAuthGuard";

const DEFAULT_AVATAR =
  "https://zdnmideipijqfehgzmos.supabase.co/storage/v1/object/public/avatars/default_avatar.jpg";

/**
 * Validates that an avatar URL uses an allowed scheme before rendering in <img>.
 */
function isValidAvatarSrc(src: unknown): src is string {
  if (typeof src !== "string") return false;
  const trimmed = src.trim();
  return (
    trimmed.length >= 6 &&
    (trimmed.startsWith("https://") ||
      trimmed.startsWith("http://") ||
      trimmed.startsWith("data:image/") ||
      trimmed.startsWith("/"))
  );
}

/**
 * AdminHamburgerMenu renders the slide-out drawer exclusive to verified admins.
 */
export default function AdminHamburgerMenu() {
  const pathname = usePathname();
  const verifiedAdmin = useVerifiedAdmin();
  const [isOpen, setIsOpen] = useState(false);
  const [displayName, setDisplayName] = useState("Admin");
  const [avatarUrl, setAvatarUrl] = useState<string>(DEFAULT_AVATAR);
  const [avatarStage, setAvatarStage] = useState<"primary" | "default" | "fallback">("primary");
  const [pendingAppeals, setPendingAppeals] = useState(0);
  const [pendingReports, setPendingReports] = useState(0);

  // Reset avatar fallback state whenever profile URL updates
  useEffect(() => {
    setAvatarStage("primary");
  }, [avatarUrl]);

  // Load verified admin profile metadata and live moderation queue counts
  useEffect(() => {
    if (!verifiedAdmin?.adminId) return;

    const loadAdminMeta = async () => {
      try {
        const [{ data: profile }, { count: appeals }, { count: reports }] =
          await Promise.all([
            supabase
              .from("profiles")
              .select("first_name, last_name, avatar_url")
              .eq("id", verifiedAdmin.adminId)
              .maybeSingle(),
            supabase
              .from("appeals")
              .select("*", { count: "exact", head: true })
              .eq("status", "pending"),
            supabase
              .from("reports")
              .select("*", { count: "exact", head: true })
              .eq("status", "pending"),
          ]);

        if (profile?.first_name) {
          setDisplayName(formatCapitalizedName(profile.first_name));
        }
        if (profile?.avatar_url && isValidAvatarSrc(profile.avatar_url)) {
          setAvatarUrl(profile.avatar_url);
        }
        setPendingAppeals(appeals || 0);
        setPendingReports(reports || 0);
      } catch (err) {
        console.error("Failed to load admin menu state:", err);
      }
    };

    loadAdminMeta();

    const channel = supabase
      .channel(`admin_menu_${verifiedAdmin.adminId.slice(0, 8)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "appeals" }, loadAdminMeta)
      .on("postgres_changes", { event: "*", schema: "public", table: "reports" }, loadAdminMeta)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [verifiedAdmin?.adminId]);

  // Lock background scrolling while drawer is open
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.body.style.overflow = isOpen ? "hidden" : "";
    document.documentElement.style.overflow = isOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    };
  }, [isOpen]);

  const badgeDef = getBadgeDefinition("Admin");
  const hasPendingModeration = pendingAppeals > 0 || pendingReports > 0;

  const handleLogout = async () => {
    setIsOpen(false);
    // Record append-only admin.logout audit entry before terminating session
    if (verifiedAdmin?.accessToken) {
      try {
        await fetch("/api/admin/auth/logout", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${verifiedAdmin.accessToken}`,
          },
          cache: "no-store",
        });
      } catch {
        // Proceed with sign-out even if audit request fails
      }
    }
    await supabase.auth.signOut();
    localStorage.removeItem("isAdminLoggedIn");
    localStorage.removeItem("isHeartistLoggedIn");
    localStorage.removeItem("activeUser");
    localStorage.removeItem("activeAdmin");
    window.location.href = "/login";
  };

  return (
    <>
      {/* Hamburger Toggle Button */}
      <button
        className={`hamburger-btn ${isOpen ? "open" : ""}`}
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Toggle Admin Menu"
        style={{ outline: "none", WebkitTapHighlightColor: "transparent" }}
      >
        <span></span>
        <span></span>
        <span></span>
        {hasPendingModeration && (
          <div
            style={{
              position: "absolute",
              top: "-4px",
              right: "-6px",
              width: "12px",
              height: "12px",
              background: "#FF4444",
              borderRadius: "50%",
              zIndex: 10,
            }}
          />
        )}
      </button>

      {/* Drawer Backdrop */}
      <div
        className={`sidebar-backdrop ${isOpen ? "show" : ""}`}
        onClick={() => setIsOpen(false)}
      />

      {/* Admin Navigation Sidebar */}
      <div className={`sidebar ${isOpen ? "open" : ""}`}>
        <div
          style={{
            display: "block",
            borderBottom: "1px solid var(--border-subtle)",
            paddingBottom: "20px",
            marginBottom: "20px",
          }}
        >
          <Link
            href="/profile"
            onClick={() => setIsOpen(false)}
            style={{ textDecoration: "none", color: "inherit" }}
          >
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
              <div style={{ position: "relative" }}>
                <div
                  style={{
                    width: "80px",
                    height: "80px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "rgba(255,234,0,0.08)",
                    borderRadius: "50%",
                    border: "2px solid var(--neon-yellow)",
                    overflow: "hidden",
                  }}
                >
                  {avatarStage !== "fallback" ? (
                    <img
                      src={avatarStage === "primary" ? avatarUrl : DEFAULT_AVATAR}
                      alt=""
                      onError={() => {
                        if (avatarStage === "primary" && avatarUrl !== DEFAULT_AVATAR) {
                          setAvatarStage("default");
                        } else {
                          setAvatarStage("fallback");
                        }
                      }}
                      style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                    />
                  ) : (
                    <svg
                      width="36"
                      height="36"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="var(--text-muted)"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                  )}
                </div>
                <div
                  style={{
                    position: "absolute",
                    bottom: "-2px",
                    right: "-2px",
                    width: "26px",
                    height: "26px",
                    borderRadius: "50%",
                    background: "#111115",
                    border: `2px solid ${badgeDef.color}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                  title="Verified Administrator"
                >
                  <BadgeIcon badge="Admin" size={14} color={badgeDef.color} />
                </div>
              </div>

              <h2
                className="glow-text-yellow"
                style={{
                  fontFamily: "var(--font-outfit)",
                  fontWeight: 900,
                  fontSize: "1.25rem",
                  textAlign: "center",
                  margin: 0,
                }}
              >
                {displayName}
              </h2>

              <BadgePill badge="Admin" size={14} />

              <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                {verifiedAdmin?.adminEmail}
              </span>
            </div>
          </Link>
        </div>

        <nav className="sidebar-nav">
          {/* Theme Section */}
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "2px" }}>
            <div style={{ flex: 1, height: "1px", background: "var(--border-subtle)" }} />
            <div style={{ fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "1px", color: "var(--text-muted)" }}>
              Theme
            </div>
            <div style={{ flex: 1, height: "1px", background: "var(--border-subtle)" }} />
          </div>
          <div style={{ padding: "2px 0 8px 0" }}>
            <ThemeToggle inline showLabel />
          </div>

          {/* Admin Console Links */}
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "4px", marginBottom: "4px" }}>
            <div style={{ flex: 1, height: "1px", background: "var(--border-subtle)" }} />
            <div style={{ fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "1px", color: "var(--text-muted)" }}>
              Admin Console
            </div>
            <div style={{ flex: 1, height: "1px", background: "var(--border-subtle)" }} />
          </div>

          <Link href="/" onClick={() => setIsOpen(false)} style={{ color: pathname === "/" ? "var(--neon-yellow)" : undefined }}>
            Admin Dashboard
          </Link>
          <Link href="/users" onClick={() => setIsOpen(false)} style={{ color: pathname.startsWith("/users") ? "var(--neon-yellow)" : undefined }}>
            Manage Users
          </Link>
          <Link
            href="/community"
            onClick={() => setIsOpen(false)}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              color: pathname.startsWith("/community") ? "var(--neon-yellow)" : undefined,
            }}
          >
            <span>Community Hub</span>
            {hasPendingModeration && (
              <span style={{ width: "10px", height: "10px", background: "#FF4444", borderRadius: "50%" }} />
            )}
          </Link>
          <Link href="/fusion" onClick={() => setIsOpen(false)} style={{ color: pathname.startsWith("/fusion") ? "var(--neon-yellow)" : undefined }}>
            Manage Fusion
          </Link>
          <Link href="/joint" onClick={() => setIsOpen(false)} style={{ color: pathname.startsWith("/joint") ? "var(--neon-yellow)" : undefined }}>
            Manage HYN
          </Link>
          <Link href="/prayer" onClick={() => setIsOpen(false)} style={{ color: pathname.startsWith("/prayer") ? "var(--neon-yellow)" : undefined }}>
            Manage Prayer Room
          </Link>
          <Link href="/audit-logs" onClick={() => setIsOpen(false)} style={{ color: pathname.startsWith("/audit-logs") ? "var(--neon-yellow)" : undefined }}>
            Security Audit Logs
          </Link>
          <Link href="/profile" onClick={() => setIsOpen(false)} style={{ color: pathname.startsWith("/profile") ? "var(--neon-yellow)" : undefined }}>
            Admin Profile
          </Link>

          {/* Sign Out Button */}
          <button
            onClick={handleLogout}
            style={{
              background: "transparent",
              border: "none",
              borderTop: "1px solid var(--border-subtle)",
              borderBottom: "1px solid var(--border-subtle)",
              paddingTop: "15px",
              paddingBottom: "15px",
              marginTop: "8px",
              color: "var(--neon-yellow)",
              textAlign: "center",
              textTransform: "uppercase",
              fontFamily: "var(--font-outfit)",
              fontSize: "1.05rem",
              fontWeight: "bold",
              cursor: "pointer",
              display: "block",
              width: "100%",
              letterSpacing: "2px",
            }}
          >
            LOGOUT
          </button>
        </nav>
      </div>
    </>
  );
}
