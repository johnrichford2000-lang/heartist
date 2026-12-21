/**
 * File: apps/portal/app/page.tsx
 * Purpose: Member Portal Home page displaying the Heartist hero, live Daily Bible
 *          Verse card (OurManna + Bible-API), Tab Bulletin Announcements (All, Camp,
 *          Pinned, Updates), and featured community posts.
 * Parent / Consumers: Mounted inside apps/portal/app/layout.tsx at route `/`.
 */

"use client";

import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { useState, useEffect } from "react";
import HeartistLogo from "@/components/HeartistLogo";
import GlobalBottomNav from "@/components/GlobalBottomNav";
import { fetchAnnouncements, fetchSystemSetting } from "@/lib/fusionSync";
import { formatTimeAgo } from "@/lib/timeAgo";
import {
  DailyDevotionData,
  fetchDailyDevotion,
  getInitialDailyDevotion
} from "@/lib/dailyVerse";

export default function Home() {
  const router = useRouter();
  const [dailyDevotion, setDailyDevotion] = useState<DailyDevotionData>(() => getInitialDailyDevotion());
  const [currentDate, setCurrentDate] = useState("");
  const [fusionTheme, setFusionTheme] = useState("CYBER GLOW");
  const [exhibitPhotos, setExhibitPhotos] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [activeUser, setActiveUser] = useState<any>(null);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [activeAnnId, setActiveAnnId] = useState<number | null>(null);
  const [hasUnread, setHasUnread] = useState(false);
  const [lastReadAnnId, setLastReadAnnId] = useState<number>(0);
  const [hasUnreadCampBlueprint, setHasUnreadCampBlueprint] = useState(false);
  const [readDuringVisitIds, setReadDuringVisitIds] = useState<Array<string | number>>([]);
  const [fusionCountdownDays, setFusionCountdownDays] = useState<number | null>(null);
  const [isRegOpen, setIsRegOpen] = useState(false);
  const [isPackingAnnounced, setIsPackingAnnounced] = useState(false);
  const [isItineraryAnnounced, setIsItineraryAnnounced] = useState(false);
  const [annFilterTab, setAnnFilterTab] = useState<"All" | "Camp" | "Pinned" | "Updates">("All");
  const [showAllAnns, setShowAllAnns] = useState(false);
  const [expandedAnnIds, setExpandedAnnIds] = useState<(string | number)[]>([]);

  const markAnnouncementsRead = () => {
    if (!hasUnread) return;
    const userStr = localStorage.getItem("activeUser");
    const isAdminLoggedIn = false;
    const currentUsername = isAdminLoggedIn ? "admin" : (userStr ? JSON.parse(userStr).firstName : "guest");

    if (announcements.length > 0) {
      const latestId = announcements[announcements.length - 1].id.toString();
      localStorage.setItem(`lastReadAnnouncementId_${currentUsername}`, latestId);
      localStorage.setItem(`lastSeenAnnouncementId_${currentUsername}`, latestId);
    }

    const savedBlueprint = localStorage.getItem("fusionBlueprintData");
    if (savedBlueprint) {
      try {
        const parsedBlueprint = JSON.parse(savedBlueprint);
        if (parsedBlueprint.timestamp) {
          localStorage.setItem(`lastReadRegistrationOpen_${currentUsername}`, parsedBlueprint.timestamp);
          localStorage.setItem(`lastSeenRegistrationOpen_${currentUsername}`, parsedBlueprint.timestamp);
        }
      } catch (e) {}
    }

    setHasUnread(false);
    setHasUnreadCampBlueprint(false);
    if (announcements.length > 0) {
      const latestNum = Number(announcements[announcements.length - 1].id) || 0;
      setLastReadAnnId(latestNum);
    }
    window.dispatchEvent(new CustomEvent("announcements_updated"));
    window.dispatchEvent(new Event("storage"));
  };

  useEffect(() => {
    const loadData = async () => {
      const { performGlobalCleanup } = await import("@/lib/cleanup");
      performGlobalCleanup();

      const userStr = localStorage.getItem("activeUser");
      if (userStr) setActiveUser(JSON.parse(userStr));
      
      let isAnnUnread = false;
      
      // Fetch from Supabase
      let parsedAnns = await fetchAnnouncements();


      setAnnouncements(parsedAnns || []);
        if (parsedAnns && parsedAnns.length > 0) {
          const lastId = String(parsedAnns[parsedAnns.length - 1].id);
          const isAdminLoggedIn = false;
          const currentUsername = isAdminLoggedIn ? "admin" : (userStr ? JSON.parse(userStr).firstName : "guest");
          const readId = Number(localStorage.getItem(`lastReadAnnouncementId_${currentUsername}`) || localStorage.getItem(`lastSeenAnnouncementId_${currentUsername}`) || 0);
          setLastReadAnnId(readId);
          isAnnUnread = Number(lastId) > readId;
        } else {
          setLastReadAnnId(0);
        }

      const parsedCountdown = await fetchSystemSetting("fusionCountdownData");
      if (parsedCountdown) {
        try {
          if (parsedCountdown.targetDate) {
            const target = new Date(parsedCountdown.targetDate);
            const now = new Date();
            const diffTime = target.getTime() - now.getTime();
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            if (diffDays >= -5 && diffDays <= 7) {
              setFusionCountdownDays(diffDays);
            } else {
              setFusionCountdownDays(null);
            }
          }
        } catch (e) {
          console.error("Failed to parse countdown data", e);
        }
      }

      let isRegUnread = false;
      let parsedBlueprint = await fetchSystemSetting("fusionBlueprintData");

      if (parsedBlueprint) {
        localStorage.setItem("fusionBlueprintData", JSON.stringify(parsedBlueprint));
        try {
          const regOpen = parsedBlueprint.isRegistrationOpen ?? false;
          setIsRegOpen(regOpen);
          setIsPackingAnnounced(parsedBlueprint.isPackingAnnounced ?? false);
          setIsItineraryAnnounced(parsedBlueprint.isItineraryAnnounced ?? false);
          
          if (regOpen || parsedBlueprint.isPackingAnnounced || parsedBlueprint.isItineraryAnnounced) {
            const isAdminLoggedIn = false;
            const currentUsername = isAdminLoggedIn ? "admin" : (userStr ? JSON.parse(userStr).firstName : "guest");
            const lastReadRegStamp = localStorage.getItem(`lastReadRegistrationOpen_${currentUsername}`);
            if (parsedBlueprint.timestamp && parsedBlueprint.timestamp !== lastReadRegStamp) {
              isRegUnread = true;
            }
          }
          setHasUnreadCampBlueprint(isRegUnread);
        } catch (e) {
          console.error("Failed to parse blueprint data", e);
        }
      } else {
        setIsRegOpen(false);
        setIsPackingAnnounced(false);
        setIsItineraryAnnounced(false);
        setHasUnreadCampBlueprint(false);
      }
      
      const photos = await fetchSystemSetting("fusionExhibitPhotos");
      if (photos) {
        setExhibitPhotos(photos);
      }

      setHasUnread(isAnnUnread || isRegUnread);
    };
    
    const channelId = `page_announcements_${Math.random().toString(36).substring(2, 9)}`;
    const channel = supabase.channel(channelId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'announcements' }, () => {
        loadData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'system_settings' }, () => {
        loadData();
      })
      .on('broadcast', { event: 'announcement_updated' }, () => {
        loadData();
      })
      .subscribe();

    loadData();
    window.addEventListener("storage", loadData);
    window.addEventListener("announcements_updated", loadData);
    return () => { 
      window.removeEventListener("storage", loadData); 
      window.removeEventListener("announcements_updated", loadData);
      supabase.removeChannel(channel); 
    };
  }, []);

  useEffect(() => {
    const today = new Date();
    const formattedDate = today.toLocaleDateString('en-US', {
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric'
    });
    setCurrentDate(formattedDate);

    // Load live Daily Verse (OurManna + Bible-API 200-verse yearly rotation)
    let cancelled = false;
    fetchDailyDevotion().then((devotion) => {
      if (!cancelled) {
        setDailyDevotion(devotion);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar {
          scroll-behavior: smooth;
        }
        .custom-scrollbar::-webkit-scrollbar {
          height: 6px;
          display: block !important;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(255, 255, 255, 0.05);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255, 234, 0, 0.4);
          border-radius: 10px;
        }
        .nav-item:hover .nav-icon {
          color: var(--neon-yellow) !important;
          filter: drop-shadow(0 0 5px var(--neon-yellow-glow)) !important;
        }
        .nav-item:hover .nav-label {
          color: var(--neon-yellow) !important;
          text-shadow: 0 0 5px var(--neon-yellow-glow) !important;
        }
      `}} />
      <main className="main-container" style={{ paddingBottom: "100px" }}>
      <header style={{ marginBottom: "30px", textAlign: "center" }}>
        <HeartistLogo className="animated-glow-text" width={50} height={50} />
        <h1 
          className="header-title glow-text-yellow" 
          style={{ fontFamily: "var(--font-outfit)", fontSize: "3rem", marginTop: "15px", color: "var(--sunflower-yellow)" }}
        >
          HEARTIST PORTAL
        </h1>
        <h2 style={{ color: "var(--neon-white)", fontSize: "1.2rem", marginTop: "10px", fontFamily: "var(--font-outfit)" }}>
          Your central hub for all youth ministry modules.
        </h2>
      </header>

      {/* Daily Devotion Widget */}
      <div style={{ maxWidth: "800px", margin: "0 auto", padding: "25px", background: "rgba(255, 234, 0, 0.05)", border: "1px solid var(--neon-yellow)", borderRadius: "15px", marginBottom: "40px", boxShadow: "0 0 15px rgba(255, 234, 0, 0.1)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "15px", flexWrap: "wrap", gap: "10px" }}>
          <h2 className="glow-text-yellow" style={{ fontFamily: "var(--font-outfit)", margin: 0, fontSize: "1.5rem", color: "var(--sunflower-yellow)" }}>Daily Devotion</h2>
          <span style={{ color: "var(--canary-yellow)", fontSize: "0.9rem", fontFamily: "var(--font-outfit)", fontStyle: "italic" }}>
            {currentDate}
          </span>
        </div>
        <p style={{ color: "var(--neon-white)", fontSize: "1.15rem", fontStyle: "italic", marginBottom: "10px", lineHeight: "1.5" }}>
          {dailyDevotion.text}
        </p>
        <p style={{ color: "var(--lemon-yellow)", fontSize: "1rem", fontWeight: "bold", marginBottom: "20px", fontFamily: "var(--font-outfit)" }}>
          - {dailyDevotion.verse}
        </p>
        <div style={{ borderTop: "1px solid rgba(255,255,255,0.1)", paddingTop: "15px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "15px" }}>
          <p style={{ color: "var(--neon-white)", fontSize: "0.95rem", lineHeight: "1.6", fontFamily: "var(--font-outfit)", flex: 1, minWidth: "200px" }}>
            <strong style={{ color: "var(--amber-yellow)" }}>Reflection:</strong> {dailyDevotion.reflection}
          </p>
            <Link 
              href="/devotion" 
              onClick={(e) => {
                if (!localStorage.getItem("isHeartistLoggedIn")) {
                  e.preventDefault();
                  window.location.href = "/login";
                  return;
                }
              }}
              style={{ padding: "8px 20px", background: "var(--neon-yellow)", color: "black", borderRadius: "8px", textDecoration: "none", fontWeight: "bold", fontFamily: "var(--font-outfit)", transition: "all 0.3s" }}
            >
              Write Reflection
            </Link>
          </div>
        </div>

      {/* Modern Tab Bulletin Announcements */}
      {(() => {
        const allAnns: any[] = [];

        if (isRegOpen) {
          allAnns.push({
            id: 999998,
            content: "FUSION CAMP REGISTRATION IS NOW OPEN!",
            timestamp: new Date().toISOString(),
            isFeatured: false,
            isRegistrationAnnouncement: true,
            bulletinCategory: "Camp" as const,
            badgeLabel: "Registration Open",
            variant: "green" as const,
            timeLabel: "Active",
          });
        }
        if (fusionCountdownDays !== null) {
          const contentText =
            fusionCountdownDays <= 0
              ? "IT'S THE DAY OF FUSION CAMP! GET READY!"
              : `${fusionCountdownDays} DAY${fusionCountdownDays > 1 ? "S" : ""} TO GO BEFORE FUSION CAMP!`;
          allAnns.push({
            id: 999999,
            content: contentText,
            timestamp: new Date().toISOString(),
            isFeatured: false,
            isFusionCountdown: true,
            bulletinCategory: "Camp" as const,
            badgeLabel: "Fusion Countdown",
            variant: "yellow" as const,
            timeLabel: "Today",
          });
        }
        if (isPackingAnnounced) {
          allAnns.push({
            id: 999997,
            content: "CHECK YOUR PACKING LIST (PABAON)",
            timestamp: new Date().toISOString(),
            isFeatured: false,
            isPackingListAnnouncement: true,
            bulletinCategory: "Camp" as const,
            badgeLabel: "Camp Checklist",
            variant: "yellow" as const,
            timeLabel: "Active",
          });
        }
        if (isItineraryAnnounced) {
          allAnns.push({
            id: 999996,
            content: "VIEW CAMP ITINERARY",
            timestamp: new Date().toISOString(),
            isFeatured: false,
            isItineraryAnnouncement: true,
            bulletinCategory: "Camp" as const,
            badgeLabel: "Camp Schedule",
            variant: "yellow" as const,
            timeLabel: "Active",
          });
        }

        [...announcements].reverse().forEach((ann) => {
          const contentLower = typeof ann.content === "string" ? ann.content.toLowerCase() : "";
          const isCampText = contentLower.includes("fusion") || contentLower.includes("camp");
          const cat: "Camp" | "Pinned" | "Updates" = ann.isFeatured
            ? "Pinned"
            : isCampText
              ? "Camp"
              : "Updates";

          allAnns.push({
            ...ann,
            bulletinCategory: cat,
            badgeLabel: ann.isFeatured
              ? "Pinned"
              : isCampText
                ? "Camp Update"
                : contentLower.includes("hyn")
                  ? "HYN Event"
                  : "Update",
            variant: ann.isFeatured ? "pink" : isCampText ? "yellow" : "update",
            timeLabel: ann.timestamp ? formatTimeAgo(ann.timestamp) : "Recent",
          });
        });

        // Determine which individual announcement boxes are newly posted and unread
        const isAnnouncementUnread = (ann: any): boolean => {
          if (readDuringVisitIds.includes(ann.id)) return false;
          if (ann.isRegistrationAnnouncement || ann.isPackingListAnnouncement || ann.isItineraryAnnouncement) {
            return hasUnreadCampBlueprint;
          }
          if (ann.isFusionCountdown) return false;
          const numericId = Number(ann.id);
          return Number.isFinite(numericId) && numericId > lastReadAnnId;
        };

        const unreadByTab = {
          All: allAnns.some((a) => isAnnouncementUnread(a)),
          Camp: allAnns.some((a) => a.bulletinCategory === "Camp" && isAnnouncementUnread(a)),
          Pinned: allAnns.some((a) => a.bulletinCategory === "Pinned" && isAnnouncementUnread(a)),
          Updates: allAnns.some((a) => a.bulletinCategory === "Updates" && isAnnouncementUnread(a)),
        };

        const tabCounts = {
          All: allAnns.length,
          Camp: allAnns.filter((a) => a.bulletinCategory === "Camp").length,
          Pinned: allAnns.filter((a) => a.bulletinCategory === "Pinned").length,
          Updates: allAnns.filter((a) => a.bulletinCategory === "Updates").length,
        };

        const filteredAnns =
          annFilterTab === "All"
            ? allAnns
            : allAnns.filter((a) => a.bulletinCategory === annFilterTab);

        const visibleAnns = showAllAnns ? filteredAnns : filteredAnns.slice(0, 4);

        const markSingleAnnouncementRead = (ann: any) => {
          if (!isAnnouncementUnread(ann)) return;
          const nextDismissed = [...readDuringVisitIds, ann.id];
          setReadDuringVisitIds(nextDismissed);
          // If no unread announcements remain, persist full read state to localStorage
          const anyStillUnread = allAnns.some((item) => {
            if (nextDismissed.includes(item.id)) return false;
            if (item.isRegistrationAnnouncement || item.isPackingListAnnouncement || item.isItineraryAnnouncement) {
              return hasUnreadCampBlueprint;
            }
            if (item.isFusionCountdown) return false;
            const nId = Number(item.id);
            return Number.isFinite(nId) && nId > lastReadAnnId;
          });
          if (!anyStillUnread) {
            markAnnouncementsRead();
          }
        };

        const handleCardClick = (ann: any) => {
          markSingleAnnouncementRead(ann);
          if (!localStorage.getItem("isHeartistLoggedIn")) {
            window.location.href = "/login";
            return;
          }
          if (ann.postId) {
            router.push(`/community?scrollTo=${ann.postId}`);
          } else if (
            ann.content &&
            typeof ann.content === "string" &&
            (ann.content.includes("HYN Registration is now OPEN") ||
              ann.content.toLowerCase().includes("hyn registration"))
          ) {
            router.push("/joint?scrollTo=register");
          } else if (ann.isRegistrationAnnouncement) {
            router.push("/fusion/info?scrollTo=bulletin");
          } else if (ann.isPackingListAnnouncement) {
            router.push("/fusion/info?scrollTo=packingList");
          } else if (ann.isItineraryAnnouncement) {
            router.push("/fusion/info?scrollTo=itinerary");
          } else if (ann.isFusionCountdown) {
            router.push("/fusion");
          }
        };

        return (
          <section
            aria-label="Announcements"
            className="ann-bulletin-shell"
          >
            {/* Header + Filter Tabs */}
            <div className="ann-bulletin-header">
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="var(--neon-yellow)"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ flexShrink: 0 }}
                >
                  <path d="m3 11 18-5v12L3 14v-3z" />
                  <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
                </svg>
                <h2
                  style={{
                    fontFamily: "var(--font-outfit)",
                    margin: 0,
                    fontSize: "clamp(1.25rem, 3.8vw, 1.55rem)",
                    fontWeight: 800,
                    color: "var(--neon-white)",
                    letterSpacing: "0.3px",
                  }}
                >
                  Announcements
                </h2>
                {(hasUnread || unreadByTab.All) && (
                  <span
                    style={{
                      padding: "2px 8px",
                      borderRadius: "999px",
                      background: "#ef4444",
                      color: "#ffffff",
                      fontSize: "0.7rem",
                      fontWeight: 800,
                      letterSpacing: "0.6px",
                      fontFamily: "var(--font-outfit)",
                    }}
                  >
                    NEW
                  </span>
                )}
              </div>

              {/* Filter Pill Tabs with per-category unread red dots */}
              <div className="ann-tab-bar" role="tablist" aria-label="Filter announcements">
                {(["All", "Camp", "Pinned", "Updates"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={annFilterTab === tab}
                    data-active={annFilterTab === tab ? "true" : "false"}
                    className="ann-tab-pill"
                    onClick={(e) => {
                      e.stopPropagation();
                      setAnnFilterTab(tab);
                      setShowAllAnns(false);
                    }}
                  >
                    {unreadByTab[tab] && <span className="ann-inline-unread-dot" aria-label="New announcements" />}
                    <span>{tab}</span>
                    <span className="ann-tab-count">{tabCounts[tab]}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Bulletin List */}
            {filteredAnns.length === 0 ? (
              <div
                style={{
                  padding: "28px 16px",
                  textAlign: "center",
                  color: "var(--text-muted)",
                  fontStyle: "italic",
                  fontSize: "0.95rem",
                  fontFamily: "var(--font-outfit)",
                }}
              >
                {annFilterTab === "All"
                  ? "No announcement yet."
                  : `No ${annFilterTab.toLowerCase()} announcements right now.`}
              </div>
            ) : (
              <>
                <div className="ann-bulletin-list">
                  {visibleAnns.map((ann) => {
                    const isItemUnread = isAnnouncementUnread(ann);
                    const isSystemCamp =
                      ann.isFusionCountdown ||
                      ann.isRegistrationAnnouncement ||
                      ann.isPackingListAnnouncement ||
                      ann.isItineraryAnnouncement;
                    const isClickable = Boolean(
                      isSystemCamp ||
                        ann.postId ||
                        (ann.content &&
                          typeof ann.content === "string" &&
                          ann.content.toLowerCase().includes("hyn registration"))
                    );
                    const isLong = !isSystemCamp && typeof ann.content === "string" && ann.content.length > 110;
                    const isExpanded = expandedAnnIds.includes(ann.id);
                    const displayText =
                      isLong && !isExpanded ? ann.content.substring(0, 110).trim() + "..." : ann.content;
                    const tagClass =
                      ann.variant === "green"
                        ? "ann-tag-green"
                        : ann.variant === "yellow"
                          ? "ann-tag-yellow"
                          : ann.variant === "pink"
                            ? "ann-tag-pink"
                            : "ann-tag-update";

                    return (
                      <div
                        key={ann.id}
                        className="ann-bulletin-card"
                        data-variant={ann.variant}
                        data-clickable={isClickable ? "true" : "false"}
                        data-unread={isItemUnread ? "true" : undefined}
                        style={{ position: "relative" }}
                        onClick={() => {
                          if (isClickable) {
                            handleCardClick(ann);
                          } else if (isItemUnread) {
                            markSingleAnnouncementRead(ann);
                          }
                        }}
                      >
                        {/* Red unread dot indicator directly on newly posted announcement boxes */}
                        {isItemUnread && (
                          <span
                            className="ann-card-unread-dot"
                            title="New announcement"
                            aria-label="New announcement"
                          />
                        )}
                        <div style={{ flex: 1, minWidth: 0, paddingRight: isItemUnread ? "12px" : 0 }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: "8px",
                              marginBottom: "4px",
                            }}
                          >
                            <span
                              className={tagClass}
                              style={{
                                fontFamily: "var(--font-outfit)",
                                fontSize: "0.72rem",
                                fontWeight: 800,
                                textTransform: "uppercase",
                                letterSpacing: "0.8px",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "5px",
                              }}
                            >
                              {ann.isFeatured && (
                                <svg
                                  width="12"
                                  height="12"
                                  viewBox="0 0 24 24"
                                  fill="currentColor"
                                  stroke="currentColor"
                                  strokeWidth="1.8"
                                >
                                  <line x1="12" y1="17" x2="12" y2="22" />
                                  <path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z" />
                                </svg>
                              )}
                              {ann.badgeLabel}
                            </span>
                            <span
                              style={{
                                fontSize: "0.74rem",
                                color: "var(--text-muted)",
                                whiteSpace: "nowrap",
                                fontFamily: "var(--font-outfit)",
                              }}
                            >
                              {ann.timeLabel}
                            </span>
                          </div>

                          <p
                            style={{
                              margin: 0,
                              color: "var(--neon-white)",
                              fontSize: isSystemCamp ? "0.98rem" : "0.94rem",
                              fontWeight: isSystemCamp ? 800 : 500,
                              fontFamily: "var(--font-outfit)",
                              lineHeight: 1.45,
                              whiteSpace: "pre-wrap",
                              wordBreak: "break-word",
                            }}
                          >
                            {displayText}
                            {isLong && !ann.postId && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setExpandedAnnIds((prev) =>
                                    prev.includes(ann.id)
                                      ? prev.filter((id) => id !== ann.id)
                                      : [...prev, ann.id]
                                  );
                                }}
                                style={{
                                  marginLeft: "6px",
                                  background: "none",
                                  border: "none",
                                  padding: 0,
                                  color: "var(--neon-yellow)",
                                  fontWeight: 700,
                                  fontSize: "0.85rem",
                                  cursor: "pointer",
                                }}
                              >
                                {isExpanded ? "Show less" : "See more"}
                              </button>
                            )}
                            {isLong && ann.postId && (
                              <span
                                style={{
                                  marginLeft: "6px",
                                  color: "var(--neon-yellow)",
                                  fontWeight: 700,
                                  fontSize: "0.85rem",
                                }}
                              >
                                Read post
                              </span>
                            )}
                          </p>
                        </div>

                        {/* Right Action Chevron & Admin Remove Menu */}
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
                          {activeUser && activeUser.role === "Admin" && !isSystemCamp && (
                            <div style={{ position: "relative" }}>
                              <button
                                type="button"
                                aria-label="Announcement options"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenMenuId(openMenuId === ann.id ? null : ann.id);
                                }}
                                style={{
                                  background: "transparent",
                                  border: "none",
                                  color: "var(--text-muted)",
                                  fontWeight: "bold",
                                  fontSize: "1.1rem",
                                  cursor: "pointer",
                                  padding: "2px 6px",
                                  lineHeight: 1,
                                }}
                              >
                                ...
                              </button>
                              {openMenuId === ann.id && (
                                <div
                                  style={{
                                    position: "absolute",
                                    top: "100%",
                                    right: 0,
                                    marginTop: "4px",
                                    background: "var(--bg-main)",
                                    border: "1px solid var(--border-subtle)",
                                    borderRadius: "8px",
                                    zIndex: 30,
                                    boxShadow: "0 6px 18px rgba(0, 0, 0, 0.25)",
                                    overflow: "hidden",
                                  }}
                                >
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const newAnns = announcements.filter((a) => a.id !== ann.id);
                                      setAnnouncements(newAnns);
                                      localStorage.setItem("communityAnnouncements", JSON.stringify(newAnns));
                                      setOpenMenuId(null);
                                      window.dispatchEvent(new Event("storage"));
                                    }}
                                    style={{
                                      padding: "8px 14px",
                                      background: "transparent",
                                      border: "none",
                                      color: "#FF4444",
                                      cursor: "pointer",
                                      fontSize: "0.85rem",
                                      fontWeight: 600,
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    Remove
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

                          {isClickable && (
                            <svg
                              width="17"
                              height="17"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="var(--text-muted)"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <polyline points="9 18 15 12 9 6" />
                            </svg>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {filteredAnns.length > 4 && (
                  <button
                    type="button"
                    className="ann-expand-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowAllAnns((prev) => !prev);
                    }}
                  >
                    {showAllAnns
                      ? "Show fewer announcements"
                      : `Show all ${filteredAnns.length} announcements`}
                  </button>
                )}
              </>
            )}
          </section>
        );
      })()}

      {/* iOS Style Highlight Widgets */}
      <div className="ios-widget-grid">
        {/* Gallery Widget (2x2) */}
        <Link 
          href={exhibitPhotos.length > 0 ? `/fusion/memories?camp=${encodeURIComponent(exhibitPhotos[0].camp)}&day=${encodeURIComponent(exhibitPhotos[0].day)}&category=${encodeURIComponent(exhibitPhotos[0].category)}` : "/fusion/memories"}
          onClick={(e) => {
            if (!localStorage.getItem("isHeartistLoggedIn")) {
              e.preventDefault();
              window.location.href = "/login";
              return;
            }
          }}
          className="ios-widget" 
          style={{ 
            gridColumn: "span 2", 
            padding: 0,
            overflow: "hidden",
            position: "relative",
            textDecoration: "none",
            display: "flex",
            flexDirection: "column",
            border: "none",
            background: "transparent",
            boxShadow: "0 10px 30px rgba(0,0,0,0.5)"
          }}
        >
          <img 
            src={exhibitPhotos.length > 0 ? exhibitPhotos[0].url : "https://images.unsplash.com/photo-1523580494863-6f3031224c94?q=80&w=500&auto=format&fit=crop"} 
            alt="The Exhibit" 
            style={{ width: "100%", height: "auto", display: "block", borderRadius: "22px" }}
          />
          <div style={{
            position: "absolute",
            bottom: 0, left: 0, width: "100%",
            background: "linear-gradient(to top, rgba(0,0,0,0.9), rgba(0,0,0,0.4) 70%, transparent)",
            padding: "20px",
            borderBottomLeftRadius: "22px",
            borderBottomRightRadius: "22px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end"
          }}>
            <h3 style={{ margin: 0, fontSize: "1.4rem", fontFamily: "var(--font-outfit)", color: "white", textShadow: "0 2px 4px rgba(0,0,0,0.8)" }}>The Exhibit</h3>
            <p style={{ margin: "5px 0 0 0", fontSize: "0.9rem", color: "var(--canary-yellow)", textShadow: "0 2px 4px rgba(0,0,0,0.8)" }}>{exhibitPhotos.length} moments captured</p>
          </div>
        </Link>

        {/* Video Widget (2x1) */}
        <div className="ios-widget" style={{ gridColumn: "span 2", gridRow: "span 1", background: "linear-gradient(45deg, #1a1a1a, #333)", minHeight: "100px", display: "flex", flexDirection: "row", alignItems: "center", gap: "15px", opacity: 0.8 }}>
          <div style={{ width: "45px", height: "45px", borderRadius: "50%", background: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center", color: "white", flexShrink: 0 }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="none">
              <path d="M8 5v14l11-7z"></path>
            </svg>
          </div>
          <div>
            <span style={{ fontSize: "0.7rem", fontWeight: "bold", color: "var(--text-muted)", letterSpacing: "1px" }}>FUSION VIDEOS</span>
            <h3 style={{ margin: "2px 0 0 0", fontSize: "1.1rem", fontFamily: "var(--font-outfit)", color: "white" }}>Coming Soon</h3>
          </div>
        </div>

        {/* HYN Highlights Widget (1x1) */}
        <Link 
          href="/joint" 
          onClick={(e) => {
            if (!localStorage.getItem("isHeartistLoggedIn")) {
              e.preventDefault();
              window.location.href = "/login";
              return;
            }
          }}
          className="ios-widget" 
          style={{ gridColumn: "span 1", gridRow: "span 1", background: "rgba(255, 255, 255, 0.05)", minHeight: "100px", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center" }}
        >
          <svg 
            width="32" 
            height="32" 
            viewBox="0 0 24 24" 
            fill="rgba(255, 87, 34, 0.25)" 
            stroke="url(#flameGradient)" 
            strokeWidth="2" 
            strokeLinecap="round" 
            strokeLinejoin="round" 
            style={{ marginBottom: "6px", filter: "drop-shadow(0 0 8px rgba(255, 69, 0, 0.75))" }}
          >
            <defs>
              <linearGradient id="flameGradient" x1="0%" y1="100%" x2="0%" y2="0%">
                <stop offset="0%" stopColor="#FF3D00" />
                <stop offset="100%" stopColor="#FF9100" />
              </linearGradient>
            </defs>
            <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
          </svg>
          <h3 style={{ margin: 0, fontSize: "1rem", fontFamily: "var(--font-outfit)", color: "white", lineHeight: "1.2" }}>HYN<br/>Highlights</h3>
        </Link>

        {/* Answered Prayers Widget (1x1) */}
        <Link 
          href="/prayer" 
          onClick={(e) => {
            if (!localStorage.getItem("isHeartistLoggedIn")) {
              e.preventDefault();
              window.location.href = "/login";
              return;
            }
          }}
          className="ios-widget" 
          style={{ gridColumn: "span 1", gridRow: "span 1", background: "rgba(255, 234, 0, 0.1)", minHeight: "100px", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center", border: "1px solid rgba(255,234,0,0.3)" }}
        >
          <div style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
            <svg 
              width="28" 
              height="28" 
              viewBox="0 0 24 24" 
              fill="rgba(255, 234, 0, 0.25)" 
              stroke="var(--neon-yellow)" 
              strokeWidth="2" 
              strokeLinecap="round" 
              strokeLinejoin="round" 
              style={{ filter: "drop-shadow(0 0 8px rgba(255, 234, 0, 0.85))" }}
            >
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
            <svg 
              width="14" 
              height="14" 
              viewBox="0 0 24 24" 
              fill="var(--neon-yellow)" 
              stroke="var(--neon-yellow)" 
              strokeWidth="1.5" 
              strokeLinecap="round" 
              strokeLinejoin="round" 
              style={{ 
                position: "absolute", 
                top: "-4px", 
                right: "-7px", 
                filter: "drop-shadow(0 0 6px var(--neon-yellow-glow))" 
              }}
            >
              <path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z" />
            </svg>
          </div>
          <h3 style={{ margin: "5px 0 0 0", fontSize: "1.3rem", fontFamily: "var(--font-outfit)", color: "var(--sunflower-yellow)" }}>12</h3>
          <p style={{ margin: 0, fontSize: "0.7rem", color: "var(--canary-yellow)", textTransform: "uppercase" }}>Answered</p>
        </Link>
      </div>

      {/* Interactive Action List for primary ministry modules (Option 2, icons synced with GlobalBottomNav) */}
      <section className="portal-action-section" aria-label="Explore Ministry Modules">
        <div className="portal-action-header">
          <h2 className="portal-action-heading">Explore Ministry</h2>
        </div>

        {/* Community Hub row using the Canvas speech-bubble icon from GlobalBottomNav */}
        <Link
          href="/community"
          onClick={(e) => {
            if (!localStorage.getItem("isHeartistLoggedIn")) {
              e.preventDefault();
              window.location.href = "/login";
              return;
            }
          }}
          className="portal-action-row"
        >
          <div className="portal-action-left">
            <span className="portal-action-icon" data-accent="blue" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </span>
            <div className="portal-action-meta">
              <h3 className="portal-action-title">Community Hub</h3>
              <p className="portal-action-desc">Connect, share, and grow together in one central place.</p>
            </div>
          </div>
          <span className="portal-action-pill">
            Open
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </span>
        </Link>

        {/* Fusion Camp row using the Fusion tent/peak icon from GlobalBottomNav */}
        <Link
          href="/fusion"
          onClick={(e) => {
            if (!localStorage.getItem("isHeartistLoggedIn")) {
              e.preventDefault();
              window.location.href = "/login";
              return;
            }
          }}
          className="portal-action-row"
        >
          <div className="portal-action-left">
            <span className="portal-action-icon" data-accent="green" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 21 12 4 5 21" />
                <path d="M12 4v17" />
                <path d="m2 21 3-6" />
                <path d="m22 21-3-6" />
                <path d="M5 21h14" />
              </svg>
            </span>
            <div className="portal-action-meta">
              <h3 className="portal-action-title">Fusion Camp</h3>
              <p className="portal-action-desc">Ignite our passion and creativity all for God&apos;s glory.</p>
            </div>
          </div>
          <span className="portal-action-pill">
            Open
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </span>
        </Link>

        {/* Heart Youth Night row using the HYN flame icon from GlobalBottomNav */}
        <Link
          href="/joint"
          onClick={(e) => {
            if (!localStorage.getItem("isHeartistLoggedIn")) {
              e.preventDefault();
              window.location.href = "/login";
              return;
            }
          }}
          className="portal-action-row"
        >
          <div className="portal-action-left">
            <span className="portal-action-icon" data-accent="flame" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 3z" />
              </svg>
            </span>
            <div className="portal-action-meta">
              <h3 className="portal-action-title">Heart Youth Night</h3>
              <p className="portal-action-desc">Gathering the community as one family.</p>
            </div>
          </div>
          <span className="portal-action-pill">
            Open
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </span>
        </Link>

        {/* Prayer Room row using the Prayer emblem icon from GlobalBottomNav */}
        <Link
          href="/prayer"
          onClick={(e) => {
            if (!localStorage.getItem("isHeartistLoggedIn")) {
              e.preventDefault();
              window.location.href = "/login";
              return;
            }
          }}
          className="portal-action-row"
        >
          <div className="portal-action-left">
            <span className="portal-action-icon" data-accent="pink" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3v18" />
                <path d="M12 3c-1.8 2.2-3.5 5.5-3.5 9.5 0 3.8 1.5 6.5 3.5 8.5" />
                <path d="M12 3c1.8 2.2 3.5 5.5 3.5 9.5 0 3.8-1.5 6.5-3.5 8.5" />
                <path d="M8.5 9.5C7 11.5 5.5 14 5.5 16.5c0 2 1 3.5 2.5 4.5" />
                <path d="M15.5 9.5c1.5 2 3 4.5 3 7 0 2-1 3.5-2.5 4.5" />
              </svg>
            </span>
            <div className="portal-action-meta">
              <h3 className="portal-action-title">Prayer Room</h3>
              <p className="portal-action-desc">Share your petitions and stand with us in faith.</p>
            </div>
          </div>
          <span className="portal-action-pill">
            Open
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </span>
        </Link>

        {/* Get Involved featured row with heart icon and plain "Serve" pill (no arrow) */}
        <Link
          href="/get-involved"
          onClick={(e) => {
            if (!localStorage.getItem("isHeartistLoggedIn")) {
              e.preventDefault();
              window.location.href = "/login";
              return;
            }
          }}
          className="portal-action-row"
          data-featured="true"
        >
          <div className="portal-action-left">
            <span className="portal-action-icon" data-accent="yellow" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
              </svg>
            </span>
            <div className="portal-action-meta">
              <h3 className="portal-action-title">Get Involved</h3>
              <p className="portal-action-desc">Partner with us in fueling the next generation. Your prayers, time, and resources make this ministry possible.</p>
            </div>
          </div>
          <span className="portal-action-serve-pill">Serve</span>
        </Link>
      </section>
    </main>
    </>
  );
}
