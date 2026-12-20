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

const DEVOTIONS = [
  {
    verse: "Jeremiah 29:11",
    text: '"For I know the plans I have for you,” declares the Lord, “plans to prosper you and not to harm you, plans to give you hope and a future."',
    reflection: "God's timing is perfect. Even when things seem uncertain, trust that He is working behind the scenes for your good."
  },
  {
    verse: "Philippians 4:13",
    text: '"I can do all this through him who gives me strength."',
    reflection: "Whatever challenges you face today, you don't have to face them alone. Draw your strength from Him."
  },
  {
    verse: "Proverbs 3:5-6",
    text: '"Trust in the Lord with all your heart and lean not on your own understanding; in all your ways submit to him, and he will make your paths straight."',
    reflection: "Surrender your worries today. When we stop trying to control everything, God steps in and guides our way."
  },
  {
    verse: "Isaiah 40:31",
    text: '"But those who hope in the Lord will renew their strength. They will soar on wings like eagles; they will run and not grow weary, they will walk and not be faint."',
    reflection: "Are you feeling tired or burned out? Rest in God's presence today and let Him renew your spirit."
  },
  {
    verse: "Romans 8:28",
    text: '"And we know that in all things God works for the good of those who love him, who have been called according to his purpose."',
    reflection: "Every piece of your story has a purpose. Keep loving God, and watch how He weaves everything together for good."
  }
];

export default function Home() {
  const router = useRouter();
  const [dailyDevotion, setDailyDevotion] = useState(DEVOTIONS[0]);
  const [currentDate, setCurrentDate] = useState("");
  const [fusionTheme, setFusionTheme] = useState("CYBER GLOW");
  const [exhibitPhotos, setExhibitPhotos] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [activeUser, setActiveUser] = useState<any>(null);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [activeAnnId, setActiveAnnId] = useState<number | null>(null);
  const [hasUnread, setHasUnread] = useState(false);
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
    const isAdminLoggedIn = localStorage.getItem("isAdminLoggedIn") === "true";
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
          const isAdminLoggedIn = localStorage.getItem("isAdminLoggedIn") === "true";
          const currentUsername = isAdminLoggedIn ? "admin" : (userStr ? JSON.parse(userStr).firstName : "guest");
          const readId = Number(localStorage.getItem(`lastReadAnnouncementId_${currentUsername}`) || localStorage.getItem(`lastSeenAnnouncementId_${currentUsername}`) || 0);
          isAnnUnread = Number(lastId) > readId;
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
            const isAdminLoggedIn = localStorage.getItem("isAdminLoggedIn") === "true";
            const currentUsername = isAdminLoggedIn ? "admin" : (userStr ? JSON.parse(userStr).firstName : "guest");
            const lastReadRegStamp = localStorage.getItem(`lastReadRegistrationOpen_${currentUsername}`);
            if (parsedBlueprint.timestamp && parsedBlueprint.timestamp !== lastReadRegStamp) {
              isRegUnread = true;
            }
          }
        } catch (e) {
          console.error("Failed to parse blueprint data", e);
        }
      } else {
        setIsRegOpen(false);
        setIsPackingAnnounced(false);
        setIsItineraryAnnounced(false);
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

    // Update devotion based on day of year (consistent Word of the Day)
    const start = new Date(today.getFullYear(), 0, 0);
    const diff = Number(today) - Number(start);
    const oneDay = 1000 * 60 * 60 * 24;
    const dayOfYear = Math.floor(diff / oneDay);
    setDailyDevotion(DEVOTIONS[dayOfYear % DEVOTIONS.length]);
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
                if (!localStorage.getItem("isHeartistLoggedIn") && !localStorage.getItem("isAdminLoggedIn")) {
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

        const handleCardClick = (ann: any) => {
          if (!localStorage.getItem("isHeartistLoggedIn") && !localStorage.getItem("isAdminLoggedIn")) {
            window.location.href = "/login";
            return;
          }
          markAnnouncementsRead();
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
            onClick={() => {
              if (hasUnread) markAnnouncementsRead();
            }}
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
                {hasUnread && (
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

              {/* Filter Pill Tabs */}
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
                      markAnnouncementsRead();
                    }}
                  >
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
                        onClick={() => {
                          if (isClickable) {
                            handleCardClick(ann);
                          }
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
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
            if (!localStorage.getItem("isHeartistLoggedIn") && !localStorage.getItem("isAdminLoggedIn")) {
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
            if (!localStorage.getItem("isHeartistLoggedIn") && !localStorage.getItem("isAdminLoggedIn")) {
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
            if (!localStorage.getItem("isHeartistLoggedIn") && !localStorage.getItem("isAdminLoggedIn")) {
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

      <div className="cards-grid">
        <Link 
          href="/community" 
          onClick={(e) => {
            if (!localStorage.getItem("isHeartistLoggedIn") && !localStorage.getItem("isAdminLoggedIn")) {
              e.preventDefault();
              window.location.href = "/login";
              return;
            }
          }}
          className="card card-full" 
          style={{ borderLeft: "4px solid var(--neon-white)" }}
        >
          <h2 className="glow-text-white" style={{ fontFamily: "var(--font-outfit)", fontWeight: 700, fontSize: "2rem", marginBottom: "8px", color: "var(--neon-white)" }}>COMMUNITY HUB</h2>
          <p style={{ color: "var(--text-muted)", fontFamily: "var(--font-outfit)" }}>Connect, share, and grow together in one central place.</p>
        </Link>

        <Link 
          href="/fusion" 
          onClick={(e) => {
            if (!localStorage.getItem("isHeartistLoggedIn") && !localStorage.getItem("isAdminLoggedIn")) {
              e.preventDefault();
              window.location.href = "/login";
              return;
            }
          }}
          className="card card-full"
        >
          <h2 className="glow-text-yellow" style={{ fontFamily: "var(--font-outfit)", fontWeight: 700, fontSize: "2rem", marginBottom: "8px", color: "var(--sunflower-yellow)" }}>FUSION CAMP</h2>
          <p style={{ color: "var(--canary-yellow)", fontFamily: "var(--font-outfit)" }}>Ignite our passion and creativity all for God&apos;s glory.</p>
        </Link>

        <Link 
          href="/joint" 
          onClick={(e) => {
            if (!localStorage.getItem("isHeartistLoggedIn") && !localStorage.getItem("isAdminLoggedIn")) {
              e.preventDefault();
              window.location.href = "/login";
              return;
            }
          }}
          className="card"
        >
          <h2 className="glow-text-white" style={{ fontFamily: "var(--font-outfit)", fontWeight: 700, fontSize: "1.6rem", marginBottom: "8px", color: "var(--neon-white)" }}>HEART YOUTH NIGHT</h2>
          <p style={{ color: "var(--canary-yellow)", fontSize: "0.95rem", fontFamily: "var(--font-outfit)" }}>Gathering the community as one family.</p>
        </Link>

        <Link 
          href="/prayer" 
          onClick={(e) => {
            if (!localStorage.getItem("isHeartistLoggedIn") && !localStorage.getItem("isAdminLoggedIn")) {
              e.preventDefault();
              window.location.href = "/login";
              return;
            }
          }}
          className="card"
        >
          <h2 className="glow-text-white" style={{ fontFamily: "var(--font-outfit)", fontWeight: 700, fontSize: "1.6rem", marginBottom: "8px", color: "var(--neon-white)" }}>PRAYER ROOM</h2>
          <p style={{ color: "var(--canary-yellow)", fontSize: "0.95rem", fontFamily: "var(--font-outfit)" }}>Share your petitions and stand with us in faith.</p>
        </Link>

        <Link 
          href="/get-involved" 
          onClick={(e) => {
            if (!localStorage.getItem("isHeartistLoggedIn") && !localStorage.getItem("isAdminLoggedIn")) {
              e.preventDefault();
              window.location.href = "/login";
              return;
            }
          }}
          className="card" 
          style={{ borderLeft: "3px solid var(--amber-yellow)" }}
        >
          <h2 className="glow-text-yellow" style={{ fontFamily: "var(--font-outfit)", fontWeight: 700, fontSize: "1.6rem", marginBottom: "8px", color: "var(--sunflower-yellow)" }}>GET INVOLVED</h2>
          <p style={{ color: "var(--canary-yellow)", fontSize: "0.95rem", fontFamily: "var(--font-outfit)" }}>Partner with us in fueling the next generation. Your prayers, time, and resources make this ministry possible.</p>
        </Link>
      </div>
    </main>
    </>
  );
}
