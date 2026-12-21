/**
 * File: apps/admin/app/login/page.tsx
 * Purpose: Dedicated Administrator Login & Encrypted Single-Use Invite Redemption
 *          page for the isolated Admin Portal (@heartist/admin).
 *          Accepts Email + Password ONLY (no first-name lookup, no open signup)
 *          and verifies administrator role server-side via POST /api/admin/auth/verify.
 * Parent / Consumers: Mounted by apps/admin/app/layout.tsx at route `/login`.
 */

"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import HeartistLogo from "@/components/HeartistLogo";
import ThemeToggle from "@/components/ThemeToggle";
import { supabase } from "@/lib/supabase";
import { validateEmail } from "@heartist/security";
import { validatePasswordStrength } from "@/utils/passwordValidation";

/**
 * AdminLoginPage renders the zero-trust administrator authentication screen.
 */
export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  // Optional encrypted single-use admin invitation redemption state
  const [inviteToken, setInviteToken] = useState<string | null>(null);
  const [inviteVerifiedEmail, setInviteVerifiedEmail] = useState<string | null>(null);
  const [inviteFirstName, setInviteFirstName] = useState("");
  const [inviteLastName, setInviteLastName] = useState("");
  const [inviteConfirmPassword, setInviteConfirmPassword] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);

    if (params.get("reason") === "unauthorized") {
      setError("Access denied. Only verified Heartist administrators may sign in here.");
    }

    const tokenParam = params.get("inviteToken");
    if (tokenParam) {
      setInviteToken(tokenParam);
      fetch("/api/admin/invites/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: tokenParam }),
      })
        .then(async (res) => {
          const data = await res.json();
          if (res.ok && data.valid && data.email) {
            setInviteVerifiedEmail(data.email);
            setEmail(data.email);
            setStatusMessage("Encrypted administrator invitation verified. Set your credentials below.");
          } else {
            setError(data.error || "Administrator invitation link is invalid, expired, or already used.");
            setInviteToken(null);
          }
        })
        .catch(() => {
          setError("Unable to verify administrator invitation at this time.");
          setInviteToken(null);
        });
    }
  }, []);

  /**
   * Authenticates an existing administrator with Email + Password and verifies
   * server-side role membership via POST /api/admin/auth/verify.
   */
  const handleAdminSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError("");
    setStatusMessage("");

    const emailCheck = validateEmail(email);
    if (!emailCheck.ok) {
      setError(emailCheck.error);
      return;
    }
    if (!password) {
      setError("Password is required.");
      return;
    }

    setIsSubmitting(true);
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: emailCheck.data,
        password,
      });

      if (signInError || !data.session?.access_token) {
        setError("Invalid administrator email or password.");
        return;
      }

      // Server-side zero-trust admin role verification + login audit logging
      const verifyRes = await fetch("/api/admin/auth/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${data.session.access_token}`,
        },
        body: JSON.stringify({ recordLogin: true }),
        cache: "no-store",
      });

      if (!verifyRes.ok) {
        await supabase.auth.signOut();
        localStorage.removeItem("isAdminLoggedIn");
        setError("Access denied. This account does not hold administrator privileges.");
        return;
      }

      localStorage.setItem("isAdminLoggedIn", "true");
      router.replace("/");
    } catch {
      setError("Authentication service unavailable. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  /**
   * Completes onboarding for an invited administrator holding a valid encrypted invite token.
   */
  const handleInviteRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !inviteToken || !inviteVerifiedEmail) return;
    setError("");

    const strength = validatePasswordStrength(password);
    if (!strength.isValid) {
      setError(strength.errorMessage);
      return;
    }
    if (password !== inviteConfirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!inviteFirstName.trim() || !inviteLastName.trim()) {
      setError("First name and last name are required.");
      return;
    }

    setIsSubmitting(true);
    try {
      const { error: signUpError } = await supabase.auth.signUp({
        email: inviteVerifiedEmail,
        password,
        options: {
          data: {
            first_name: inviteFirstName.trim(),
            last_name: inviteLastName.trim(),
            badge: "Admin",
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      // Mark invite token as redeemed on the server
      await fetch("/api/admin/invites/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: inviteToken, consume: true }),
      });

      setInviteToken(null);
      setInviteVerifiedEmail(null);
      setPassword("");
      setInviteConfirmPassword("");
      setStatusMessage("Admin account created. Please check your email if verification is required, then sign in below.");
    } catch {
      setError("Failed to redeem administrator invitation.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const isInviteMode = Boolean(inviteToken && inviteVerifiedEmail);

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        fontFamily: "var(--font-outfit)",
      }}
    >
      {/* Top-right compact theme switcher */}
      <div style={{ position: "fixed", top: "18px", right: "18px", zIndex: 20 }}>
        <ThemeToggle inline />
      </div>

      <div
        className="card"
        style={{
          width: "100%",
          maxWidth: "420px",
          padding: "32px 28px",
          borderRadius: "16px",
          border: "1px solid var(--card-border)",
          background: "var(--card-bg)",
          boxShadow: "0 12px 36px rgba(0, 0, 0, 0.25)",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginBottom: "24px" }}>
          <HeartistLogo width={48} height={48} className="animated-glow-text" />
          <h1
            className="glow-text-yellow"
            style={{
              margin: "14px 0 4px 0",
              fontSize: "1.6rem",
              fontWeight: 900,
              letterSpacing: "1px",
              textTransform: "uppercase",
            }}
          >
            Heartist Admin
          </h1>
          <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--text-muted)", textAlign: "center" }}>
            {isInviteMode
              ? "Complete Authorized Administrator Onboarding"
              : "Restricted Ministry Console — Authorized Personnel Only"}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              padding: "12px 14px",
              borderRadius: "10px",
              marginBottom: "16px",
              background: "rgba(239, 68, 68, 0.14)",
              border: "1px solid rgba(239, 68, 68, 0.45)",
              color: "#f87171",
              fontSize: "0.88rem",
            }}
          >
            {error}
          </div>
        )}

        {statusMessage && (
          <div
            style={{
              padding: "12px 14px",
              borderRadius: "10px",
              marginBottom: "16px",
              background: "rgba(34, 197, 94, 0.14)",
              border: "1px solid rgba(34, 197, 94, 0.4)",
              color: "#4ade80",
              fontSize: "0.88rem",
            }}
          >
            {statusMessage}
          </div>
        )}

        <form onSubmit={isInviteMode ? handleInviteRedeem : handleAdminSignIn} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          {isInviteMode && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "6px" }}>
                  First Name
                </label>
                <input
                  type="text"
                  required
                  value={inviteFirstName}
                  onChange={(e) => setInviteFirstName(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "11px 12px",
                    borderRadius: "8px",
                    border: "1px solid var(--border-subtle)",
                    background: "var(--bg-main)",
                    color: "var(--text-main)",
                  }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "6px" }}>
                  Last Name
                </label>
                <input
                  type="text"
                  required
                  value={inviteLastName}
                  onChange={(e) => setInviteLastName(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "11px 12px",
                    borderRadius: "8px",
                    border: "1px solid var(--border-subtle)",
                    background: "var(--bg-main)",
                    color: "var(--text-main)",
                  }}
                />
              </div>
            </div>
          )}

          <div>
            <label style={{ display: "block", fontSize: "0.82rem", color: "var(--text-muted)", marginBottom: "6px" }}>
              Administrator Email
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              readOnly={isInviteMode}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@heartistportal.com"
              style={{
                width: "100%",
                padding: "12px 14px",
                borderRadius: "8px",
                border: "1px solid var(--border-subtle)",
                background: "var(--bg-main)",
                color: "var(--text-main)",
                fontSize: "0.95rem",
              }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "0.82rem", color: "var(--text-muted)", marginBottom: "6px" }}>
              Password
            </label>
            <div style={{ position: "relative" }}>
              <input
                type={showPassword ? "text" : "password"}
                required
                autoComplete={isInviteMode ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                style={{
                  width: "100%",
                  padding: "12px 44px 12px 14px",
                  borderRadius: "8px",
                  border: "1px solid var(--border-subtle)",
                  background: "var(--bg-main)",
                  color: "var(--text-main)",
                  fontSize: "0.95rem",
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                style={{
                  position: "absolute",
                  right: "10px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "transparent",
                  border: "none",
                  color: "var(--text-muted)",
                  cursor: "pointer",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                }}
              >
                {showPassword ? "HIDE" : "SHOW"}
              </button>
            </div>
          </div>

          {isInviteMode && (
            <div>
              <label style={{ display: "block", fontSize: "0.82rem", color: "var(--text-muted)", marginBottom: "6px" }}>
                Confirm Password
              </label>
              <input
                type={showPassword ? "text" : "password"}
                required
                autoComplete="new-password"
                value={inviteConfirmPassword}
                onChange={(e) => setInviteConfirmPassword(e.target.value)}
                placeholder="Confirm password"
                style={{
                  width: "100%",
                  padding: "12px 14px",
                  borderRadius: "8px",
                  border: "1px solid var(--border-subtle)",
                  background: "var(--bg-main)",
                  color: "var(--text-main)",
                  fontSize: "0.95rem",
                }}
              />
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-primary"
            style={{
              marginTop: "6px",
              width: "100%",
              padding: "13px",
              borderRadius: "10px",
              fontWeight: 800,
              fontSize: "0.95rem",
              letterSpacing: "0.8px",
              textTransform: "uppercase",
              cursor: isSubmitting ? "not-allowed" : "pointer",
              opacity: isSubmitting ? 0.65 : 1,
            }}
          >
            {isSubmitting
              ? "Verifying..."
              : isInviteMode
                ? "Create Administrator Account"
                : "Sign In to Admin Console"}
          </button>
        </form>
      </div>
    </main>
  );
}
