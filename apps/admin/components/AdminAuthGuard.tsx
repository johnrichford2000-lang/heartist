/**
 * File: apps/admin/components/AdminAuthGuard.tsx
 * Purpose: Zero-Trust client-side route boundary wrapping every protected page
 *          in the Admin Portal. Never trusts localStorage flags; instead validates
 *          the active Supabase Auth session token against server route
 *          POST /api/admin/auth/verify before rendering any protected children.
 * Parent / Consumers: Mounted in apps/admin/app/(protected)/layout.tsx.
 */

"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export interface VerifiedAdminContextValue {
  adminId: string;
  adminEmail: string;
  accessToken: string;
}

const AdminSessionContext = createContext<VerifiedAdminContextValue | null>(null);

/**
 * Hook allowing protected Admin Portal pages to read the verified administrator
 * identity and Bearer token for calling server API routes.
 */
export function useVerifiedAdmin(): VerifiedAdminContextValue | null {
  return useContext(AdminSessionContext);
}

/**
 * AdminAuthGuard blocks rendering of all protected administrative UI until the
 * server confirms both a valid Supabase JWT and active admin allowlist membership.
 */
export default function AdminAuthGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<"verifying" | "authorized" | "denied">("verifying");
  const [sessionCtx, setSessionCtx] = useState<VerifiedAdminContextValue | null>(null);

  useEffect(() => {
    let cancelled = false;

    const verifySession = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.access_token) {
          if (!cancelled) {
            localStorage.removeItem("isAdminLoggedIn");
            setStatus("denied");
            router.replace("/login");
          }
          return;
        }

        // Verify token and admin allowlist membership on the server (fail-closed)
        const res = await fetch("/api/admin/auth/verify", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
          cache: "no-store",
        });

        if (!res.ok) {
          // Immediately terminate unauthorized sessions on the Admin Portal
          await supabase.auth.signOut();
          localStorage.removeItem("isAdminLoggedIn");
          localStorage.removeItem("activeUser");
          if (!cancelled) {
            setStatus("denied");
            router.replace("/login?reason=unauthorized");
          }
          return;
        }

        const payload = (await res.json()) as {
          authorized?: boolean;
          admin?: { id: string; email: string };
        };

        if (!payload.authorized || !payload.admin) {
          await supabase.auth.signOut();
          localStorage.removeItem("isAdminLoggedIn");
          if (!cancelled) {
            setStatus("denied");
            router.replace("/login?reason=unauthorized");
          }
          return;
        }

        if (!cancelled) {
          // Populate non-authoritative display cache for legacy sub-components
          localStorage.setItem("isAdminLoggedIn", "true");
          setSessionCtx({
            adminId: payload.admin.id,
            adminEmail: payload.admin.email,
            accessToken: session.access_token,
          });
          setStatus("authorized");
        }
      } catch {
        // Fail closed on network or verification errors
        if (!cancelled) {
          setStatus("denied");
          router.replace("/login");
        }
      }
    };

    verifySession();

    // React to sign-out or token refresh events in real time
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        localStorage.removeItem("isAdminLoggedIn");
        setSessionCtx(null);
        setStatus("denied");
        router.replace("/login");
      } else if (event === "TOKEN_REFRESHED") {
        verifySession();
      }
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [router]);

  if (status !== "authorized") {
    return (
      <main
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "12px",
          padding: "24px",
          fontFamily: "var(--font-outfit)",
          color: "var(--text-muted)",
        }}
      >
        <div
          style={{
            width: "36px",
            height: "36px",
            borderRadius: "50%",
            border: "3px solid rgba(255, 234, 0, 0.25)",
            borderTopColor: "var(--neon-yellow)",
            animation: "spin 0.8s linear infinite",
          }}
        />
        <p style={{ margin: 0, fontSize: "0.95rem" }}>
          Verifying administrator session...
        </p>
      </main>
    );
  }

  return (
    <AdminSessionContext.Provider value={sessionCtx}>
      {children}
    </AdminSessionContext.Provider>
  );
}
