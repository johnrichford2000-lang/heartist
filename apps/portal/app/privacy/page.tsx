/**
 * File: apps/portal/app/privacy/page.tsx
 * Purpose: Public Privacy Policy and User Data Notice for the Heartist Ministry
 *          Member Portal (@heartist/portal), supporting Google OAuth transparency
 *          and member data-deletion disclosures.
 * Parent / Consumers: Public route `/privacy` linked from OAuth consent screens.
 */

"use client";

import Link from "next/link";
import HeartistLogo from "@/components/HeartistLogo";

export default function PrivacyPolicyPage() {
  return (
    <main className="profile-page-shell">
      <Link href="/login" aria-label="Back to Login" className="auth-back-btn">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <line x1="19" y1="12" x2="5" y2="12" />
          <polyline points="12 19 5 12 12 5" />
        </svg>
      </Link>

      <div className="auth-card" style={{ maxWidth: "640px" }}>
        <div className="auth-brand-header" style={{ marginBottom: "18px" }}>
          <div className="auth-logo-badge">
            <HeartistLogo width={30} height={30} />
          </div>
          <h1 className="auth-brand-title">Privacy Policy</h1>
          <p className="auth-brand-subtitle">Heartist Ministry Portal — Member Data &amp; Safety</p>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <div className="auth-rule-card">
            <span className="auth-rule-num">01</span>
            <div>
              <h2 className="auth-rule-title">Information We Collect</h2>
              <p className="auth-rule-desc">
                When you register or sign in (including via Google Sign-In), we collect your name, email address, birthday (to uphold our ages 6+ eligibility policy), optional contact number, profile photo, and ministry camper badge.
              </p>
            </div>
          </div>

          <div className="auth-rule-card">
            <span className="auth-rule-num">02</span>
            <div>
              <h2 className="auth-rule-title">How We Use Your Information</h2>
              <p className="auth-rule-desc">
                Your data is used solely to operate Heartist youth ministry activities — including daily devotions, prayer requests, Fusion Camp registration, Heart Youth Night updates, and community fellowship. We never sell or share member data with third-party advertisers.
              </p>
            </div>
          </div>

          <div className="auth-rule-card">
            <span className="auth-rule-num">03</span>
            <div>
              <h2 className="auth-rule-title">Google Sign-In Data</h2>
              <p className="auth-rule-desc">
                When you choose &ldquo;Continue with Google,&rdquo; we only request basic profile information (name, email address, and avatar photo) via Supabase Authentication to identify your member account safely.
              </p>
            </div>
          </div>

          <div className="auth-rule-card">
            <span className="auth-rule-num">04</span>
            <div>
              <h2 className="auth-rule-title">Account Control &amp; Data Deletion</h2>
              <p className="auth-rule-desc">
                You may update your profile details or permanently delete your account and associated profile records at any time from the <strong>My Profile</strong> page inside the Heartist Portal.
              </p>
            </div>
          </div>
        </div>

        <div style={{ marginTop: "20px" }}>
          <Link href="/login" className="auth-btn-primary" style={{ textDecoration: "none" }}>
            Back to Sign In
          </Link>
        </div>
      </div>
    </main>
  );
}
