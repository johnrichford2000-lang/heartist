/**
 * File: apps/portal/components/PortalSkeletons.tsx
 * Purpose: Centralized, theme-calibrated shimmer skeleton components replacing
 *          circular loading spinners across all 11 Member Portal views:
 *          1. Main, 2. Canvas (Main/Feed/Reactions/Comments), 3. Notifications (5 tabs),
 *          4. Fusion (Home/Exhibit/Blueprint/Playlist), 5. HYN (Details/Compass/Highlights),
 *          6. Prayer (Active/Answered/Praying), 7. Get Involved, 8. About Us,
 *          9. Mission & Vision, 10. Connect, and 11. BurgerMenu.
 * Parent / Consumers: Imported by apps/portal/app/** pages, route loading.tsx files,
 *                     and apps/portal/components/HamburgerMenu.tsx.
 */

"use client";

import React from "react";

interface SkProps {
  w?: string | number;
  h?: string | number;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Base shimmer skeleton primitive supporting exact dimensions and pill/circle variants.
 */
export function Sk({ w = "100%", h = 14, className = "", style }: SkProps) {
  return (
    <span
      className={`sk-shimmer ${className}`}
      aria-hidden="true"
      style={{
        width: typeof w === "number" ? `${w}px` : w,
        height: typeof h === "number" ? `${h}px` : h,
        ...style,
      }}
    />
  );
}

/* =====================================================================
   1. MAIN PORTAL HOME SKELETONS
   ===================================================================== */

export function MainAnnouncementsSkeleton() {
  return (
    <div className="ann-bulletin-list" aria-busy="true" aria-label="Loading announcements">
      {[0, 1, 2].map((i) => (
        <div key={i} className="sk-card" style={{ padding: "14px 16px" }}>
          <div className="sk-row" style={{ justifyContent: "space-between", marginBottom: "10px" }}>
            <Sk w={96} h={12} className="sk-pill" />
            <Sk w={52} h={11} className="sk-pill" />
          </div>
          <Sk w="92%" h={14} style={{ marginBottom: "7px" }} />
          <Sk w="64%" h={13} />
        </div>
      ))}
    </div>
  );
}

export function MainHighlightsSkeleton() {
  return (
    <section className="portal-highlights-section" aria-busy="true" aria-label="Loading highlights">
      <div className="portal-action-header">
        <Sk w={84} h={12} className="sk-pill" />
      </div>
      <div className="sk-card" style={{ padding: "12px", display: "flex", alignItems: "center", gap: "14px" }}>
        <Sk w={74} h={74} style={{ borderRadius: "12px", flexShrink: 0 }} />
        <div className="sk-stack" style={{ gap: "7px", flex: 1 }}>
          <Sk w={58} h={10} className="sk-pill" />
          <Sk w="55%" h={16} />
          <Sk w="40%" h={12} />
        </div>
        <Sk w={64} h={32} className="sk-pill" style={{ flexShrink: 0 }} />
      </div>
      <div className="portal-highlights-grid">
        {[0, 1].map((i) => (
          <div key={i} className="sk-card" style={{ padding: "14px", display: "flex", alignItems: "center", gap: "11px" }}>
            <Sk w={40} h={40} style={{ borderRadius: "11px", flexShrink: 0 }} />
            <div className="sk-stack" style={{ gap: "6px", flex: 1 }}>
              <Sk w="78%" h={13} />
              <Sk w="50%" h={11} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function MainPageSkeleton() {
  return (
    <main className="main-container" style={{ gap: "20px" }} aria-busy="true" aria-label="Loading Home">
      {/* Hero */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px", marginBottom: "8px", width: "100%" }}>
        <Sk w={52} h={52} style={{ borderRadius: "14px" }} />
        <Sk w={240} h={28} />
        <Sk w={210} h={13} />
      </div>
      {/* Daily Devotion Card */}
      <div className="sk-card" style={{ padding: "22px" }}>
        <div className="sk-row" style={{ justifyContent: "space-between", marginBottom: "14px" }}>
          <Sk w={130} h={18} />
          <Sk w={110} h={12} className="sk-pill" />
        </div>
        <Sk w="100%" h={14} style={{ marginBottom: "8px" }} />
        <Sk w="90%" h={14} style={{ marginBottom: "8px" }} />
        <Sk w="42%" h={13} style={{ marginBottom: "18px" }} />
        <div className="sk-row" style={{ justifyContent: "space-between" }}>
          <Sk w="60%" h={13} />
          <Sk w={128} h={36} style={{ borderRadius: "9px", flexShrink: 0 }} />
        </div>
      </div>
      {/* Announcements */}
      <div className="sk-card" style={{ padding: "18px" }}>
        <div className="sk-row" style={{ justifyContent: "space-between", marginBottom: "14px", flexWrap: "wrap" }}>
          <Sk w={150} h={20} />
          <div className="sk-row" style={{ gap: "6px" }}>
            {[0, 1, 2, 3].map((i) => (
              <Sk key={i} w={58} h={28} className="sk-pill" />
            ))}
          </div>
        </div>
        <MainAnnouncementsSkeleton />
      </div>
      <MainHighlightsSkeleton />
      {/* Action List */}
      <div className="sk-stack" style={{ gap: "10px" }}>
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="sk-card" style={{ padding: "14px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
            <div className="sk-row" style={{ flex: 1 }}>
              <Sk w={42} h={42} style={{ borderRadius: "12px", flexShrink: 0 }} />
              <div className="sk-stack" style={{ gap: "6px", flex: 1 }}>
                <Sk w="45%" h={15} />
                <Sk w="75%" h={12} />
              </div>
            </div>
            <Sk w={66} h={30} className="sk-pill" style={{ flexShrink: 0 }} />
          </div>
        ))}
      </div>
    </main>
  );
}

/* =====================================================================
   2. CANVAS (MAIN, FEED, REACTIONS, COMMENTS) SKELETONS
   ===================================================================== */

export function CanvasFeedSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="sk-stack" style={{ gap: "16px" }} aria-busy="true" aria-label="Loading community feed">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="sk-card" style={{ padding: "18px" }}>
          <div className="sk-row" style={{ marginBottom: "14px" }}>
            <Sk w={44} h={44} className="sk-circle" />
            <div className="sk-stack" style={{ gap: "6px", flex: 1 }}>
              <div className="sk-row" style={{ gap: "8px" }}>
                <Sk w={130} h={14} />
                <Sk w={68} h={18} className="sk-pill" />
              </div>
              <Sk w={86} h={11} />
            </div>
          </div>
          <Sk w="100%" h={14} style={{ marginBottom: "8px" }} />
          <Sk w="86%" h={14} style={{ marginBottom: "8px" }} />
          <Sk w="58%" h={14} style={{ marginBottom: idx === 0 ? "14px" : "16px" }} />
          {idx === 0 && <Sk w="100%" h={190} style={{ borderRadius: "12px", marginBottom: "14px" }} />}
          <div className="sk-row" style={{ justifyContent: "space-between", paddingTop: "10px", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
            <div className="sk-row" style={{ gap: "8px" }}>
              <Sk w={74} h={30} className="sk-pill" />
              <Sk w={84} h={30} className="sk-pill" />
            </div>
            <Sk w={52} h={24} className="sk-pill" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CanvasReactionsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="sk-stack" style={{ gap: "10px", padding: "6px 0" }} aria-busy="true" aria-label="Loading reactions">
      <div className="sk-row" style={{ gap: "6px", marginBottom: "4px" }}>
        {[0, 1, 2, 3].map((i) => (
          <Sk key={i} w={54} h={28} className="sk-pill" />
        ))}
      </div>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="sk-row" style={{ justifyContent: "space-between", padding: "6px 4px" }}>
          <div className="sk-row" style={{ flex: 1 }}>
            <Sk w={36} h={36} className="sk-circle" />
            <div className="sk-stack" style={{ gap: "5px", flex: 1 }}>
              <Sk w={120} h={13} />
              <Sk w={72} h={10} />
            </div>
          </div>
          <Sk w={24} h={24} className="sk-circle" />
        </div>
      ))}
    </div>
  );
}

export function CanvasCommentsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="sk-stack" style={{ gap: "10px", padding: "8px 0" }} aria-busy="true" aria-label="Loading comments">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="sk-row" style={{ alignItems: "flex-start", gap: "10px" }}>
          <Sk w={32} h={32} className="sk-circle" />
          <div className="sk-card" style={{ flex: 1, padding: "10px 12px", borderRadius: "12px" }}>
            <Sk w={105} h={12} style={{ marginBottom: "7px" }} />
            <Sk w="94%" h={12} style={{ marginBottom: "5px" }} />
            <Sk w="62%" h={12} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CanvasPageSkeleton() {
  return (
    <main className="main-container" style={{ maxWidth: "740px", gap: "18px" }} aria-busy="true" aria-label="Loading Canvas">
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", width: "100%" }}>
        <Sk w={175} h={28} />
        <Sk w={240} h={13} />
      </div>
      {/* Composer card */}
      <div className="sk-card" style={{ padding: "18px" }}>
        <div className="sk-row" style={{ marginBottom: "12px" }}>
          <Sk w={40} h={40} className="sk-circle" />
          <Sk w="100%" h={42} style={{ borderRadius: "10px" }} />
        </div>
        <div className="sk-row" style={{ justifyContent: "space-between" }}>
          <div className="sk-row" style={{ gap: "8px" }}>
            <Sk w={86} h={30} className="sk-pill" />
            <Sk w={74} h={30} className="sk-pill" />
          </div>
          <Sk w={96} h={36} style={{ borderRadius: "10px" }} />
        </div>
      </div>
      {/* Feed filter bar */}
      <div className="sk-row" style={{ gap: "8px", width: "100%" }}>
        {[0, 1, 2].map((i) => (
          <Sk key={i} w={88} h={32} className="sk-pill" />
        ))}
      </div>
      <CanvasFeedSkeleton count={3} />
    </main>
  );
}

/* =====================================================================
   3. NOTIFICATIONS (ALL, MENTIONS, REACTIONS, COMMENTS, UPDATES)
   ===================================================================== */

export function NotificationListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="sk-stack" style={{ gap: "10px" }} aria-busy="true" aria-label="Loading notifications">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="sk-card" style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "12px" }}>
          <Sk w={42} h={42} className="sk-circle" />
          <div className="sk-stack" style={{ gap: "6px", flex: 1 }}>
            <Sk w="82%" h={14} />
            <Sk w="55%" h={12} />
            <Sk w={68} h={10} className="sk-pill" />
          </div>
          <Sk w={10} h={10} className="sk-circle" />
        </div>
      ))}
    </div>
  );
}

export function NotificationsPageSkeleton() {
  return (
    <main className="main-container" style={{ maxWidth: "740px", gap: "18px" }} aria-busy="true" aria-label="Loading notifications">
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", width: "100%" }}>
        <Sk w={195} h={28} />
        <Sk w={230} h={13} />
      </div>
      {/* 5 Filter Tabs: All, Mentions, Reactions, Comments, Updates */}
      <div className="sk-row" style={{ gap: "8px", flexWrap: "wrap", justifyContent: "center", width: "100%" }}>
        {[64, 92, 94, 96, 86].map((w, i) => (
          <Sk key={i} w={w} h={34} className="sk-pill" />
        ))}
      </div>
      <NotificationListSkeleton count={5} />
    </main>
  );
}

/* =====================================================================
   4. FUSION (HOME, EXHIBIT, BLUEPRINT, PLAYLIST) SKELETONS
   ===================================================================== */

export function FusionHomeSkeleton() {
  return (
    <main className="main-container" style={{ maxWidth: "820px", gap: "20px" }} aria-busy="true" aria-label="Loading Fusion Camp">
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px", width: "100%" }}>
        <Sk w={60} h={60} style={{ borderRadius: "16px" }} />
        <Sk w={220} h={30} />
        <Sk w={260} h={13} />
      </div>
      {/* Countdown banner */}
      <div className="sk-card" style={{ padding: "24px", display: "flex", flexDirection: "column", alignItems: "center", gap: "14px" }}>
        <Sk w={160} h={14} className="sk-pill" />
        <div className="sk-row" style={{ justifyContent: "center", gap: "12px", flexWrap: "wrap" }}>
          {[0, 1, 2, 3].map((i) => (
            <Sk key={i} w={68} h={74} style={{ borderRadius: "14px" }} />
          ))}
        </div>
      </div>
      {/* Feature cards */}
      <div className="sk-grid-2-responsive">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="sk-card" style={{ padding: "20px" }}>
            <Sk w={40} h={40} style={{ borderRadius: "11px", marginBottom: "12px" }} />
            <Sk w="62%" h={17} style={{ marginBottom: "8px" }} />
            <Sk w="90%" h={12} style={{ marginBottom: "6px" }} />
            <Sk w="68%" h={12} />
          </div>
        ))}
      </div>
    </main>
  );
}

export function FusionExhibitSkeleton() {
  return (
    <main className="main-container" style={{ maxWidth: "960px", gap: "18px" }} aria-busy="true" aria-label="Loading Fusion Exhibit">
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", width: "100%" }}>
        <Sk w={190} h={28} />
        <Sk w={250} h={13} />
      </div>
      <div className="sk-row" style={{ gap: "8px", flexWrap: "wrap", justifyContent: "center" }}>
        {[72, 88, 92, 84].map((w, i) => (
          <Sk key={i} w={w} h={34} className="sk-pill" />
        ))}
      </div>
      <div className="sk-grid-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="sk-card" style={{ padding: "10px" }}>
            <Sk w="100%" h={150} style={{ borderRadius: "11px", marginBottom: "10px" }} />
            <Sk w="72%" h={14} style={{ marginBottom: "6px" }} />
            <Sk w="48%" h={11} />
          </div>
        ))}
      </div>
    </main>
  );
}

export function FusionBlueprintSkeleton() {
  return (
    <main className="main-container" style={{ maxWidth: "820px", gap: "18px" }} aria-busy="true" aria-label="Loading Fusion Blueprint">
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", width: "100%" }}>
        <Sk w={210} h={28} />
        <Sk w={260} h={13} />
      </div>
      {/* Camp Info & Registration Card */}
      {[0, 1, 2].map((i) => (
        <div key={i} className="sk-card" style={{ padding: "20px" }}>
          <div className="sk-row" style={{ justifyContent: "space-between", marginBottom: "14px" }}>
            <Sk w={165} h={18} />
            <Sk w={74} h={24} className="sk-pill" />
          </div>
          <Sk w="100%" h={14} style={{ marginBottom: "8px" }} />
          <Sk w="88%" h={14} style={{ marginBottom: "8px" }} />
          <Sk w="64%" h={14} />
        </div>
      ))}
    </main>
  );
}

export function FusionPlaylistSkeleton() {
  return (
    <main className="main-container" style={{ maxWidth: "820px", gap: "18px" }} aria-busy="true" aria-label="Loading Fusion Playlist">
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", width: "100%" }}>
        <Sk w={200} h={28} />
        <Sk w={240} h={13} />
      </div>
      {/* Search bar */}
      <Sk w="100%" h={44} style={{ borderRadius: "12px" }} />
      {/* Song / album rows */}
      <div className="sk-stack" style={{ gap: "10px" }}>
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="sk-card" style={{ padding: "13px 15px", display: "flex", alignItems: "center", gap: "13px" }}>
            <Sk w={52} h={52} style={{ borderRadius: "10px", flexShrink: 0 }} />
            <div className="sk-stack" style={{ gap: "6px", flex: 1 }}>
              <Sk w="55%" h={15} />
              <Sk w="35%" h={12} />
            </div>
            <Sk w={34} h={34} className="sk-circle" />
          </div>
        ))}
      </div>
    </main>
  );
}

/* =====================================================================
   5. HYN (EVENT DETAILS, EVENT COMPASS, RECENT HIGHLIGHTS)
   ===================================================================== */

export function HynEventDetailsSkeleton() {
  return (
    <div className="sk-card" style={{ padding: "20px" }} aria-busy="true" aria-label="Loading event details">
      <Sk w={140} h={14} className="sk-pill" style={{ marginBottom: "12px" }} />
      <Sk w="75%" h={22} style={{ marginBottom: "10px" }} />
      <Sk w="100%" h={14} style={{ marginBottom: "7px" }} />
      <Sk w="84%" h={14} style={{ marginBottom: "16px" }} />
      <div className="sk-grid-2">
        <Sk w="100%" h={54} style={{ borderRadius: "11px" }} />
        <Sk w="100%" h={54} style={{ borderRadius: "11px" }} />
      </div>
    </div>
  );
}

export function HynEventCompassSkeleton() {
  return (
    <div className="sk-card" style={{ padding: "20px" }} aria-busy="true" aria-label="Loading event compass">
      <div className="sk-row" style={{ justifyContent: "space-between", marginBottom: "12px" }}>
        <Sk w={145} h={17} />
        <Sk w={86} h={26} className="sk-pill" />
      </div>
      <Sk w="100%" h={210} style={{ borderRadius: "13px", marginBottom: "12px" }} />
      <Sk w="68%" h={13} />
    </div>
  );
}

export function HynHighlightsSkeleton() {
  return (
    <div className="sk-card" style={{ padding: "20px" }} aria-busy="true" aria-label="Loading recent highlights">
      <Sk w={160} h={17} style={{ marginBottom: "14px" }} />
      <div className="sk-grid-3">
        {[0, 1, 2].map((i) => (
          <Sk key={i} w="100%" h={135} style={{ borderRadius: "12px" }} />
        ))}
      </div>
    </div>
  );
}

export function HynPageSkeleton() {
  return (
    <main className="main-container" style={{ maxWidth: "820px", gap: "18px" }} aria-busy="true" aria-label="Loading Heart Youth Night">
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", width: "100%" }}>
        <Sk w={240} h={28} />
        <Sk w={260} h={13} />
      </div>
      <HynEventDetailsSkeleton />
      <HynEventCompassSkeleton />
      <HynHighlightsSkeleton />
    </main>
  );
}

/* =====================================================================
   6. PRAYER (ACTIVE PRAYER, ANSWERED, PRAYING)
   ===================================================================== */

export function PrayerListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="sk-stack" style={{ gap: "14px" }} aria-busy="true" aria-label="Loading prayers">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="sk-card" style={{ padding: "18px" }}>
          <div className="sk-row" style={{ justifyContent: "space-between", marginBottom: "12px" }}>
            <div className="sk-row">
              <Sk w={38} h={38} className="sk-circle" />
              <div className="sk-stack" style={{ gap: "5px" }}>
                <Sk w={118} h={14} />
                <Sk w={74} h={10} />
              </div>
            </div>
            <Sk w={74} h={22} className="sk-pill" />
          </div>
          <Sk w="100%" h={14} style={{ marginBottom: "7px" }} />
          <Sk w="88%" h={14} style={{ marginBottom: "14px" }} />
          <div className="sk-row" style={{ justifyContent: "space-between" }}>
            <Sk w={110} h={34} className="sk-pill" />
            <Sk w={76} h={28} className="sk-pill" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PrayerPageSkeleton() {
  return (
    <main className="main-container" style={{ maxWidth: "780px", gap: "18px" }} aria-busy="true" aria-label="Loading Prayer Room">
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", width: "100%" }}>
        <Sk w={195} h={28} />
        <Sk w={260} h={13} />
      </div>
      {/* Prayer composer */}
      <div className="sk-card" style={{ padding: "18px" }}>
        <Sk w="100%" h={74} style={{ borderRadius: "10px", marginBottom: "12px" }} />
        <div className="sk-row" style={{ justifyContent: "space-between" }}>
          <Sk w={120} h={24} className="sk-pill" />
          <Sk w={128} h={38} style={{ borderRadius: "10px" }} />
        </div>
      </div>
      {/* Tabs: Active Prayer, Answered, Praying */}
      <div className="sk-row" style={{ gap: "8px", justifyContent: "center" }}>
        <Sk w={108} h={34} className="sk-pill" />
        <Sk w={96} h={34} className="sk-pill" />
        <Sk w={92} h={34} className="sk-pill" />
      </div>
      <PrayerListSkeleton count={3} />
    </main>
  );
}

/* =====================================================================
   7. GET INVOLVED, 8. ABOUT US, 9. MISSION & VISION, 10. CONNECT
   ===================================================================== */

export function GetInvolvedSkeleton() {
  return (
    <main className="main-container" style={{ maxWidth: "820px", gap: "18px" }} aria-busy="true" aria-label="Loading Get Involved">
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", width: "100%" }}>
        <Sk w={210} h={28} />
        <Sk w={280} h={13} />
      </div>
      <div className="sk-grid-2-responsive">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="sk-card" style={{ padding: "20px" }}>
            <Sk w={44} h={44} style={{ borderRadius: "12px", marginBottom: "12px" }} />
            <Sk w="64%" h={17} style={{ marginBottom: "8px" }} />
            <Sk w="100%" h={12} style={{ marginBottom: "6px" }} />
            <Sk w="80%" h={12} style={{ marginBottom: "16px" }} />
            <Sk w="100%" h={38} style={{ borderRadius: "10px" }} />
          </div>
        ))}
      </div>
    </main>
  );
}

export function AboutUsSkeleton() {
  return (
    <main className="main-container" style={{ maxWidth: "820px", gap: "18px" }} aria-busy="true" aria-label="Loading About Us">
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px", width: "100%" }}>
        <Sk w={54} h={54} style={{ borderRadius: "14px" }} />
        <Sk w={180} h={28} />
        <Sk w={260} h={13} />
      </div>
      {[0, 1].map((i) => (
        <div key={i} className="sk-card" style={{ padding: "22px" }}>
          <Sk w={155} h={18} style={{ marginBottom: "12px" }} />
          <Sk w="100%" h={13} style={{ marginBottom: "8px" }} />
          <Sk w="94%" h={13} style={{ marginBottom: "8px" }} />
          <Sk w="76%" h={13} />
        </div>
      ))}
    </main>
  );
}

export function MissionVisionSkeleton() {
  return (
    <main className="main-container" style={{ maxWidth: "820px", gap: "18px" }} aria-busy="true" aria-label="Loading Vision and Mission">
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px", width: "100%" }}>
        <Sk w={54} h={54} style={{ borderRadius: "14px" }} />
        <Sk w={240} h={28} />
        <Sk w={260} h={13} />
      </div>
      <div className="sk-grid-2-responsive">
        {[0, 1].map((i) => (
          <div key={i} className="sk-card" style={{ padding: "22px" }}>
            <Sk w={42} h={42} style={{ borderRadius: "12px", marginBottom: "12px" }} />
            <Sk w="52%" h={20} style={{ marginBottom: "10px" }} />
            <Sk w="100%" h={13} style={{ marginBottom: "7px" }} />
            <Sk w="92%" h={13} style={{ marginBottom: "7px" }} />
            <Sk w="72%" h={13} />
          </div>
        ))}
      </div>
    </main>
  );
}

export function ConnectPageSkeleton() {
  return (
    <main className="main-container" style={{ maxWidth: "760px", gap: "18px" }} aria-busy="true" aria-label="Loading Connect">
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", width: "100%" }}>
        <Sk w={180} h={28} />
        <Sk w={250} h={13} />
      </div>
      <div className="sk-grid-2-responsive">
        {[0, 1].map((i) => (
          <div key={i} className="sk-card" style={{ padding: "18px" }}>
            <Sk w={38} h={38} style={{ borderRadius: "10px", marginBottom: "10px" }} />
            <Sk w="55%" h={15} style={{ marginBottom: "7px" }} />
            <Sk w="85%" h={12} />
          </div>
        ))}
      </div>
      <div className="sk-card" style={{ padding: "22px" }}>
        <Sk w={160} h={17} style={{ marginBottom: "14px" }} />
        <Sk w="100%" h={42} style={{ borderRadius: "10px", marginBottom: "12px" }} />
        <Sk w="100%" h={42} style={{ borderRadius: "10px", marginBottom: "12px" }} />
        <Sk w="100%" h={96} style={{ borderRadius: "10px", marginBottom: "14px" }} />
        <Sk w="100%" h={44} style={{ borderRadius: "11px" }} />
      </div>
    </main>
  );
}

/* =====================================================================
   11. BURGER MENU PROFILE SKELETON
   ===================================================================== */

export function BurgerMenuProfileSkeleton() {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "10px",
        borderBottom: "1px solid rgba(255,255,255,0.1)",
        paddingBottom: "20px",
        marginBottom: "20px",
      }}
      aria-busy="true"
      aria-label="Loading profile menu"
    >
      <Sk w={80} h={80} className="sk-circle" />
      <Sk w={116} h={18} />
      <Sk w={92} h={22} className="sk-pill" />
      <Sk w={74} h={12} />
    </div>
  );
}

/* =====================================================================
   12. HEARTIST BIBLE READER SKELETONS
   ===================================================================== */

export function BibleChapterSkeleton() {
  return (
    <div className="sk-card" style={{ padding: "20px" }} aria-busy="true" aria-label="Loading Bible chapter">
      <div className="sk-stack" style={{ gap: "14px" }}>
        {[94, 82, 96, 70, 90, 86, 62, 92, 78].map((w, idx) => (
          <div key={idx} className="sk-row" style={{ alignItems: "flex-start", gap: "10px" }}>
            <Sk w={20} h={14} className="sk-pill" style={{ marginTop: "2px", flexShrink: 0 }} />
            <div className="sk-stack" style={{ gap: "6px", flex: 1 }}>
              <Sk w={`${w}%`} h={14} />
              {idx % 2 === 0 && <Sk w={`${Math.max(48, w - 26)}%`} h={14} />}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BiblePageSkeleton() {
  return (
    <main className="main-container" style={{ maxWidth: "820px", gap: "18px" }} aria-busy="true" aria-label="Loading Bible">
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", width: "100%" }}>
        <Sk w={44} h={44} style={{ borderRadius: "12px" }} />
        <Sk w={170} h={28} />
        <Sk w={240} h={13} />
      </div>
      <div className="sk-row" style={{ gap: "8px", justifyContent: "center" }}>
        <Sk w={120} h={34} className="sk-pill" />
        <Sk w={140} h={34} className="sk-pill" />
      </div>
      <div className="sk-card" style={{ padding: "14px", display: "flex", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
        <div className="sk-row" style={{ gap: "8px" }}>
          <Sk w={128} h={36} style={{ borderRadius: "10px" }} />
          <Sk w={118} h={36} style={{ borderRadius: "10px" }} />
        </div>
        <div className="sk-row" style={{ gap: "6px" }}>
          <Sk w={38} h={36} style={{ borderRadius: "9px" }} />
          <Sk w={38} h={36} style={{ borderRadius: "9px" }} />
        </div>
      </div>
      <BibleChapterSkeleton />
    </main>
  );
}
