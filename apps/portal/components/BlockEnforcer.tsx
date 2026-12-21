/**
 * File: apps/portal/components/BlockEnforcer.tsx
 * Purpose: Global Member Portal session integrity guard that enforces canvas bans
 *          and evicts any administrator account session so admins authenticate
 *          exclusively on the dedicated Admin Portal (@heartist/admin).
 * Parent / Consumers: Mounted inside apps/portal/app/layout.tsx.
 */

"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { fetchSystemSetting } from "@/lib/fusionSync";

/**
 * Normalizes the authoritative admin email allowlist from system_settings.
 */
async function loadNormalizedAdminEmails(): Promise<string[]> {
  let raw = await fetchSystemSetting("admin_emails");
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      raw = [];
    }
  }
  const normalized = Array.isArray(raw)
    ? raw
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean)
    : [];
  if (!normalized.includes("heartistrichford@gmail.com")) {
    normalized.push("heartistrichford@gmail.com");
  }
  return normalized;
}

export default function BlockEnforcer() {
  const pathname = usePathname();

  useEffect(() => {
    // Don't enforce redirects on login or banned pages to prevent redirect loops
    if (pathname === "/login" || pathname === "/banned") return;

    let isChecking = false;

    const checkSessionIntegrity = async () => {
      if (isChecking) return;
      isChecking = true;
      try {
        const activeUserStr = localStorage.getItem("activeUser");
        if (!activeUserStr) {
          isChecking = false;
          return;
        }

        const parsedUser = JSON.parse(activeUserStr);
        const uid = parsedUser.id;
        const fname = parsedUser.firstName;
        const cachedEmail = (parsedUser.email || "").trim().toLowerCase();
        const cachedBadge = (parsedUser.badge || "").trim().toLowerCase();

        // 1. Check Portal Role Separation: evict administrator sessions from Member Portal
        const adminEmails = await loadNormalizedAdminEmails();
        let isAdminSession =
          cachedBadge === "admin" ||
          Boolean(cachedEmail && adminEmails.includes(cachedEmail));

        // 2. Check LocalStorage Blocks (fastest)
        const localBlocks = JSON.parse(localStorage.getItem("communityBlockedUsers") || "[]");
        let isBlocked = false;

        if ((uid && localBlocks.includes(uid)) || (fname && localBlocks.includes(fname))) {
          isBlocked = true;
        }

        // 3. Check Supabase profiles (authoritative source for both bans and admin badge)
        if (!isAdminSession && uid) {
          const { data, error } = await supabase
            .from("profiles")
            .select("is_banned, banned_until, badge, email")
            .eq("id", uid)
            .single();

          if (!error && data) {
            const dbBadge = (data.badge || "").trim().toLowerCase();
            const dbEmail = (data.email || "").trim().toLowerCase();
            if (dbBadge === "admin" || (dbEmail && adminEmails.includes(dbEmail))) {
              isAdminSession = true;
            }
            if (data.is_banned) {
              isBlocked = true;
            }
          }
        }

        if (isAdminSession) {
          // Immediately clear any admin session on the Member Portal
          localStorage.removeItem("isHeartistLoggedIn");
          localStorage.removeItem("isAdminLoggedIn");
          localStorage.removeItem("activeUser");
          localStorage.removeItem("heartistRememberMe");
          localStorage.removeItem("heartistRememberMeEmail");
          await supabase.auth.signOut();
          window.location.href = "/login?admin_portal=true";
          return;
        }

        if (isBlocked) {
          // Log out banned member and redirect to login
          localStorage.removeItem("isHeartistLoggedIn");
          localStorage.removeItem("isAdminLoggedIn");
          localStorage.removeItem("activeUser");
          await supabase.auth.signOut();

          // Pass a query parameter so the login page can display the message
          window.location.href = "/login?blocked=true";
        }
      } catch (err) {
        console.error("Error in BlockEnforcer", err);
      } finally {
        isChecking = false;
      }
    };

    // Check immediately on mount/navigation
    checkSessionIntegrity();

    // And then check every 15 seconds
    const interval = setInterval(checkSessionIntegrity, 15000);
    return () => clearInterval(interval);
  }, [pathname]);

  return null;
}
