/**
 * File: apps/admin/app/(protected)/page.tsx
 * Purpose: Primary Admin Dashboard for Heartist Admin Portal (@heartist/admin).
 *          Manages ministry announcements (via idempotent, audited /api/admin/announcements),
 *          encrypted single-use admin invitations (/api/admin/invites), contact messages,
 *          and admin allowlist settings. Protected by AdminAuthGuard in parent layout.
 * Parent / Consumers: Mounted inside apps/admin/app/(protected)/layout.tsx at route `/`.
 */

"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import HeartistLogo from "@/components/HeartistLogo";
import { useRouter } from "next/navigation";
import { useVerifiedAdmin } from "@/components/AdminAuthGuard";
import { fetchAnnouncements, fetchSystemSetting, saveSystemSetting, submitAnnouncement, deleteAnnouncement } from "@/lib/fusionSync";
import { supabase } from "@/lib/supabase";

export default function AdminDashboardPage() {
  const router = useRouter();
  const verifiedAdmin = useVerifiedAdmin();


  const [connectMessages, setConnectMessages] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [newAnnouncement, setNewAnnouncement] = useState("");
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [adminEmails, setAdminEmails] = useState<string[]>([]);
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [isSavingAdmin, setIsSavingAdmin] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);
  const [generatedInviteUrl, setGeneratedInviteUrl] = useState<string>("");
  const [windowOrigin, setWindowOrigin] = useState("");
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [activeAnnId, setActiveAnnId] = useState<number | null>(null);
  const [hasUnread, setHasUnread] = useState(false);
  const [fusionCountdownDays, setFusionCountdownDays] = useState<number | null>(null);
  const [isRegOpen, setIsRegOpen] = useState(false);
  const [isPackingAnnounced, setIsPackingAnnounced] = useState(false);
  const [isItineraryAnnounced, setIsItineraryAnnounced] = useState(false);
  
  const [annFilterTab, setAnnFilterTab] = useState<"All" | "Camp" | "Pinned" | "Updates">("All");
  const [showAllAnns, setShowAllAnns] = useState(false);
  const [expandedAnnIds, setExpandedAnnIds] = useState<(number | string)[]>([]);

  const loadAnnouncements = async () => {
    let isAnnUnread = false;
    
    // Fetch from Supabase
    let parsedAnns = await fetchAnnouncements();
    if (parsedAnns) {
      setAnnouncements(parsedAnns);
      if (parsedAnns.length > 0) {
        const lastId = String(parsedAnns[parsedAnns.length - 1].id);
        const readId = Number(localStorage.getItem(`lastReadAnnouncementId_admin`) || localStorage.getItem(`lastSeenAnnouncementId_admin`) || 0);
        isAnnUnread = Number(lastId) > readId;
      }
    }
    
    let parsedCountdown = await fetchSystemSetting("fusionCountdownData");
    if (!parsedCountdown) {
      const savedCountdownStr = localStorage.getItem("fusionCountdownData");
      if (savedCountdownStr) {
        try { parsedCountdown = JSON.parse(savedCountdownStr); } catch (e) {}
      }
    }
    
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
    if (!parsedBlueprint) {
      const savedBlueprint = localStorage.getItem("fusionBlueprintData");
      if (savedBlueprint) parsedBlueprint = JSON.parse(savedBlueprint);
    }
    
    if (parsedBlueprint) {
      try {
        if (typeof parsedBlueprint === "string") {
          try { parsedBlueprint = JSON.parse(parsedBlueprint); } catch(e) {}
        }
        const regOpen = parsedBlueprint.isRegistrationOpen ?? false;
        setIsRegOpen(regOpen);
        setIsPackingAnnounced(parsedBlueprint.isPackingAnnounced ?? false);
        setIsItineraryAnnounced(parsedBlueprint.isItineraryAnnounced ?? false);
        
        if (regOpen || parsedBlueprint.isPackingAnnounced || parsedBlueprint.isItineraryAnnounced) {
          const lastReadRegStamp = localStorage.getItem(`lastReadRegistrationOpen_admin`);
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
    
    setHasUnread(isAnnUnread || isRegUnread);
  };

  useEffect(() => {
    const checkAdminAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        window.location.href = "/login";
        return;
      }
      
      let fetchedAdminEmails = await fetchSystemSetting("admin_emails");
      if (typeof fetchedAdminEmails === "string") {
        try { fetchedAdminEmails = JSON.parse(fetchedAdminEmails); } catch(e) {}
      }
      if (!Array.isArray(fetchedAdminEmails)) fetchedAdminEmails = ["heartistrichford@gmail.com"];
      
      setAdminEmails(fetchedAdminEmails);

      if (!fetchedAdminEmails.includes(session.user.email)) {
        window.location.href = "/login";
        return;
      }
      
      setIsLoggedIn(true);
    };

    const loadConnectMessages = async () => {
      try {
        const { data, error } = await supabase
          .from("forms")
          .select("*")
          .eq("type", "CONTACT_US")
          .order("created_at", { ascending: false });

        if (!error && data) {
          const mapped = data.map((row: any) => ({
            id: row.id,
            date: row.data?.date || new Date(row.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
            name: row.data?.name || "Anonymous",
            email: row.data?.email || "-",
            message: row.data?.message || "",
            status: row.status
          }));
          setConnectMessages(mapped);
        }
      } catch (err) {
        console.error("Error loading connect messages from Supabase:", err);
      }
    };

    // Migrate any legacy local messages if found
    if (typeof window !== "undefined") {
      const localMsg = localStorage.getItem("connectMessages");
      if (localMsg) {
        try {
          const parsed = JSON.parse(localMsg);
          if (Array.isArray(parsed) && parsed.length > 0) {
            for (const m of parsed) {
              supabase.from("forms").insert([{
                type: "CONTACT_US",
                data: m,
                status: "Pending"
              }]).then(() => {});
            }
          }
        } catch {}
        localStorage.removeItem("connectMessages");
      }
    }

    loadConnectMessages();
    checkAdminAuth();

    const formsChannel = supabase.channel('admin_forms')
      .on('broadcast', { event: 'new_contact_message' }, () => {
        loadConnectMessages();
      })
      .subscribe();

    const channelId = `admin_announcements_${Math.random().toString(36).substring(2, 9)}`;
    const channel = supabase.channel(channelId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'announcements' }, () => {
        loadAnnouncements();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'system_settings' }, () => {
        loadAnnouncements();
      })
      .on('broadcast', { event: 'announcement_updated' }, () => {
        loadAnnouncements();
      })
      .subscribe();

    if (typeof window !== "undefined") {
      setWindowOrigin(window.location.origin);
    }

    loadAnnouncements();
    window.addEventListener("storage", loadAnnouncements);
    window.addEventListener("announcements_updated", loadAnnouncements);
    return () => { 
      window.removeEventListener("storage", loadAnnouncements); 
      window.removeEventListener("announcements_updated", loadAnnouncements);
      supabase.removeChannel(channel); 
      supabase.removeChannel(formsChannel);
    };
  }, []);

  const handleCopyInviteLink = async (targetEmail?: string) => {
    if (typeof window === "undefined") return;
    const emailToInvite = (targetEmail || newAdminEmail).trim().toLowerCase();

    // Generate a cryptographically protected, single-use encrypted invite token via server API
    if (emailToInvite && emailToInvite.includes("@") && verifiedAdmin?.accessToken) {
      try {
        const res = await fetch("/api/admin/invites", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${verifiedAdmin.accessToken}`,
            "Idempotency-Key": crypto.randomUUID(),
          },
          body: JSON.stringify({ email: emailToInvite, expiresInHours: 48 }),
        });
        const data = await res.json();
        if (res.ok && data.ok && data.inviteUrl) {
          setGeneratedInviteUrl(data.inviteUrl);
          await navigator.clipboard.writeText(data.inviteUrl);
          if (targetEmail) {
            setCopiedEmail(targetEmail);
            setTimeout(() => setCopiedEmail(null), 2500);
          } else {
            setCopyFeedback("Encrypted single-use invite copied!");
            setTimeout(() => setCopyFeedback(null), 3000);
          }
          return;
        }
      } catch (err) {
        console.error("Encrypted invite API fallback:", err);
      }
    }

    setCopyFeedback("Enter an email first to generate an encrypted invite link.");
    setTimeout(() => setCopyFeedback(null), 3000);
  };

  const handlePostAnnouncement = async () => {
    if (!newAnnouncement.trim()) return;

    let savedAnn: any = null;

    // Prefer hardened, idempotent, audit-logged server endpoint when access token is active
    if (verifiedAdmin?.accessToken) {
      try {
        const res = await fetch("/api/admin/announcements", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${verifiedAdmin.accessToken}`,
            "Idempotency-Key": crypto.randomUUID(),
          },
          body: JSON.stringify({ content: newAnnouncement.trim() }),
        });
        const data = await res.json();
        if (res.ok && data.ok && data.announcement) {
          savedAnn = data.announcement;
        }
      } catch (err) {
        console.error("Admin announcement API fallback:", err);
      }
    }

    if (!savedAnn) {
      const newAnn = { content: newAnnouncement, timestamp: new Date().toISOString() };
      savedAnn = await submitAnnouncement(newAnn);
    }

    if (savedAnn) {
      const existing = [...announcements, savedAnn];
      localStorage.setItem("communityAnnouncements", JSON.stringify(existing));
      localStorage.setItem("lastReadAnnouncementId_admin", String(savedAnn.id));
      localStorage.setItem("lastSeenAnnouncementId_admin", String(savedAnn.id));
      setNewAnnouncement("");
      window.dispatchEvent(new CustomEvent("announcements_updated"));
      window.dispatchEvent(new Event("storage"));
      loadAnnouncements();
    }
  };

  const handleRemoveAnnouncement = async (id: number) => {
    let success = false;

    if (verifiedAdmin?.accessToken) {
      try {
        const res = await fetch(`/api/admin/announcements/${encodeURIComponent(String(id))}`, {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${verifiedAdmin.accessToken}`,
            "Idempotency-Key": crypto.randomUUID(),
          },
        });
        const data = await res.json();
        if (res.ok && data.ok) {
          success = true;
        }
      } catch (err) {
        console.error("Admin announcement delete API fallback:", err);
      }
    }

    if (!success) {
      success = await deleteAnnouncement(id);
    }

    if (success) {
      const existing = announcements.filter(a => a.id !== id);
      localStorage.setItem("communityAnnouncements", JSON.stringify(existing));
      window.dispatchEvent(new CustomEvent("announcements_updated"));
      window.dispatchEvent(new Event("storage"));
      loadAnnouncements();
    }
  };

  const handleAddAdminEmail = async () => {
    if (!newAdminEmail.trim() || !newAdminEmail.includes("@")) return;
    setIsSavingAdmin(true);
    const updatedList = [...adminEmails, newAdminEmail.trim()];
    const success = await saveSystemSetting("admin_emails", updatedList);
    if (success) {
      setAdminEmails(updatedList);
      setNewAdminEmail("");
    }
    setIsSavingAdmin(false);
  };

  const handleRemoveAdminEmail = async (email: string) => {
    if (adminEmails.length <= 1) {
      alert("You cannot remove the last admin.");
      return;
    }
    const updatedList = adminEmails.filter(e => e !== email);
    const success = await saveSystemSetting("admin_emails", updatedList);
    if (success) {
      setAdminEmails(updatedList);
    }
  };

  if (!isLoggedIn) return null; // Prevent flicker before redirect

  return (
    <main className="admin-main-container">
      <header style={{ marginBottom: "40px", textAlign: "center" }}>
        <HeartistLogo className="animated-glow-text" width={45} height={45} />
        <h1 
          className="header-title glow-text-yellow" 
          style={{ fontFamily: "var(--font-outfit)", fontSize: "2.5rem", marginTop: "15px", textTransform: "uppercase" }}
        >
          Admin Dashboard
        </h1>
        <h2 style={{ color: "var(--text-muted)", fontSize: "1.1rem", marginTop: "10px", fontFamily: "var(--font-outfit)" }}>
          Manage your forms, data, and community.
        </h2>
      </header>

      {/* Announcements Tab Bulletin Widget (Synced with Member Portal Style) */}
      {(() => {
        const markAdminAnnouncementsRead = () => {
          if (!hasUnread) return;
          if (announcements.length > 0) {
            const latestId = announcements[announcements.length - 1].id.toString();
            localStorage.setItem("lastReadAnnouncementId_admin", latestId);
            localStorage.setItem("lastSeenAnnouncementId_admin", latestId);
          }
          const savedBlueprint = localStorage.getItem("fusionBlueprintData");
          if (savedBlueprint) {
            try {
              const parsedBlueprint = JSON.parse(savedBlueprint);
              if (parsedBlueprint.timestamp) {
                localStorage.setItem("lastReadRegistrationOpen_admin", parsedBlueprint.timestamp);
                localStorage.setItem("lastSeenRegistrationOpen_admin", parsedBlueprint.timestamp);
              }
            } catch {}
          }
          setHasUnread(false);
          window.dispatchEvent(new CustomEvent("announcements_updated"));
          window.dispatchEvent(new Event("storage"));
        };

        const formatBulletinTime = (ts?: string) => {
          if (!ts) return "Active";
          const d = new Date(ts);
          if (Number.isNaN(d.getTime())) return "Active";
          return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
        };

        // Build unified Tab Bulletin list (Camp alerts first, then newest posts)
        const campItems: any[] = [];
        if (fusionCountdownDays !== null) {
          campItems.push({
            id: 999999,
            content:
              fusionCountdownDays <= 0
                ? "IT'S THE DAY OF FUSION CAMP! GET READY!"
                : `${fusionCountdownDays} DAY${fusionCountdownDays > 1 ? "S" : ""} TO GO BEFORE FUSION CAMP!`,
            category: "Camp",
            variant: "yellow",
            badgeLabel: "Camp Countdown",
            timeLabel: "Active",
            isSystemCamp: true,
            isFusionCountdown: true,
          });
        }
        if (isRegOpen) {
          campItems.push({
            id: 999998,
            content: "FUSION CAMP REGISTRATION IS NOW OPEN!",
            category: "Camp",
            variant: "green",
            badgeLabel: "Registration Open",
            timeLabel: "Live",
            isSystemCamp: true,
            isRegistrationAnnouncement: true,
          });
        }
        if (isPackingAnnounced) {
          campItems.push({
            id: 999997,
            content: "CHECK YOUR PACKING LIST (PABAON)",
            category: "Camp",
            variant: "yellow",
            badgeLabel: "Camp Checklist",
            timeLabel: "Active",
            isSystemCamp: true,
            isPackingListAnnouncement: true,
          });
        }
        if (isItineraryAnnounced) {
          campItems.push({
            id: 999996,
            content: "VIEW CAMP ITINERARY",
            category: "Camp",
            variant: "yellow",
            badgeLabel: "Camp Schedule",
            timeLabel: "Active",
            isSystemCamp: true,
            isItineraryAnnouncement: true,
          });
        }

        const regularItems = [...announcements].reverse().map((ann) => ({
          ...ann,
          category: ann.isFeatured ? "Pinned" : "Updates",
          variant: ann.isFeatured ? "pink" : "update",
          badgeLabel: ann.isFeatured ? "Pinned Post" : "Update",
          timeLabel: formatBulletinTime(ann.created_at || ann.timestamp),
          isSystemCamp: false,
        }));

        const allItems = [...campItems, ...regularItems];
        const tabCounts: Record<"All" | "Camp" | "Pinned" | "Updates", number> = {
          All: allItems.length,
          Camp: allItems.filter((i) => i.category === "Camp").length,
          Pinned: allItems.filter((i) => i.category === "Pinned").length,
          Updates: allItems.filter((i) => i.category === "Updates").length,
        };

        const filteredAnns =
          annFilterTab === "All"
            ? allItems
            : allItems.filter((i) => i.category === annFilterTab);
        const visibleAnns = showAllAnns ? filteredAnns : filteredAnns.slice(0, 4);

        const handleAdminCardClick = (ann: any) => {
          markAdminAnnouncementsRead();
          if (ann.postId) {
            router.push(`/community?scrollTo=${ann.postId}`);
          } else if (ann.isRegistrationAnnouncement || ann.isPackingListAnnouncement || ann.isItineraryAnnouncement) {
            router.push(`/fusion/blueprint?scrollTo=bulletin`);
          } else if (ann.isFusionCountdown) {
            router.push(`/fusion`);
          }
        };

        return (
          <section
            className="ann-bulletin-shell"
            style={{ maxWidth: "1000px", margin: "0 auto 40px" }}
            onClick={markAdminAnnouncementsRead}
          >
            {/* Bulletin Header & Category Filter Pills */}
            <div className="ann-bulletin-header">
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--neon-yellow)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
                  <path d="m3 11 18-5v12L3 13v-2z" />
                  <path d="M11.6 16.8 9.5 21" />
                </svg>
                <h2 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 900, fontFamily: "var(--font-outfit)", color: "var(--neon-white)" }}>
                  Announcements
                </h2>
                {hasUnread && (
                  <span style={{ padding: "2px 8px", borderRadius: "999px", background: "#ef4444", color: "#ffffff", fontSize: "0.7rem", fontWeight: 800, letterSpacing: "0.6px", fontFamily: "var(--font-outfit)" }}>
                    NEW
                  </span>
                )}
              </div>

              <div className="ann-tab-bar" role="tablist" aria-label="Filter admin announcements">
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
                      markAdminAnnouncementsRead();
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
              <div style={{ padding: "28px 16px", textAlign: "center", color: "var(--text-muted)", fontStyle: "italic", fontSize: "0.95rem", fontFamily: "var(--font-outfit)" }}>
                {annFilterTab === "All"
                  ? "No active announcements."
                  : `No ${annFilterTab.toLowerCase()} announcements right now.`}
              </div>
            ) : (
              <>
                <div className="ann-bulletin-list">
                  {visibleAnns.map((ann) => {
                    const isClickable = Boolean(ann.isSystemCamp || ann.postId);
                    const isLong = !ann.isSystemCamp && typeof ann.content === "string" && ann.content.length > 110;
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
                          if (isClickable) handleAdminCardClick(ann);
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginBottom: "4px" }}>
                            <span
                              className={tagClass}
                              style={{ fontFamily: "var(--font-outfit)", fontSize: "0.72rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.8px", display: "inline-flex", alignItems: "center", gap: "5px" }}
                            >
                              {ann.isFeatured && (
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1.8">
                                  <line x1="12" y1="17" x2="12" y2="22" />
                                  <path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z" />
                                </svg>
                              )}
                              {ann.badgeLabel}
                            </span>
                            <span style={{ fontSize: "0.74rem", color: "var(--text-muted)", whiteSpace: "nowrap", fontFamily: "var(--font-outfit)" }}>
                              {ann.timeLabel}
                            </span>
                          </div>

                          <p style={{ margin: 0, color: "var(--neon-white)", fontSize: ann.isSystemCamp ? "0.98rem" : "0.94rem", fontWeight: ann.isSystemCamp ? 800 : 500, fontFamily: "var(--font-outfit)", lineHeight: 1.45, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                            {displayText}
                            {isLong && !ann.postId && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setExpandedAnnIds((prev) =>
                                    prev.includes(ann.id) ? prev.filter((id) => id !== ann.id) : [...prev, ann.id]
                                  );
                                }}
                                style={{ marginLeft: "6px", background: "none", border: "none", padding: 0, color: "var(--neon-yellow)", fontWeight: 700, fontSize: "0.85rem", cursor: "pointer" }}
                              >
                                {isExpanded ? "Show less" : "See more"}
                              </button>
                            )}
                          </p>
                        </div>

                        {/* Right Action Controls (Admin Remove + Chevron) */}
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
                          {!ann.isSystemCamp && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveAnnouncement(ann.id);
                              }}
                              style={{
                                padding: "5px 11px",
                                borderRadius: "7px",
                                border: "1px solid rgba(239, 68, 68, 0.45)",
                                background: "rgba(239, 68, 68, 0.1)",
                                color: "#f87171",
                                fontSize: "0.76rem",
                                fontWeight: 700,
                                fontFamily: "var(--font-outfit)",
                                cursor: "pointer",
                              }}
                            >
                              Remove
                            </button>
                          )}
                          {isClickable && (
                            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
                    {showAllAnns ? "Show less" : `View all ${filteredAnns.length} announcements`}
                  </button>
                )}
              </>
            )}
          </section>
        );
      })()}

      {/* Separate Map & Feature Managers - Smart Auto-Resize Grid */}
      <section className="admin-managers-grid">
        <Link href="/fusion" style={{ textDecoration: "none" }}>
          <div className="card admin-mgr-card" style={{ border: "1px solid var(--neon-yellow)", background: "rgba(255, 234, 0, 0.05)" }}>
            <div className="admin-mgr-icon-circle" style={{ background: "rgba(255, 234, 0, 0.12)", border: "1px solid var(--neon-yellow)", color: "var(--neon-yellow)" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m3 21 9-18 9 18H3z"/>
                <path d="m9 21 3-6 3 6"/>
              </svg>
            </div>
            <h3 className="admin-mgr-title" style={{ color: "var(--neon-yellow)" }}>Manage Fusion</h3>
            <p className="admin-mgr-desc">Map coords for Fusion Camps.</p>
          </div>
        </Link>

        <Link href="/joint" style={{ textDecoration: "none" }}>
          <div className="card admin-mgr-card" style={{ border: "1px solid var(--neon-white)", background: "rgba(255, 255, 255, 0.05)" }}>
            <div className="admin-mgr-icon-circle" style={{ background: "rgba(255, 255, 255, 0.12)", border: "1px solid var(--neon-white)", color: "var(--neon-white)" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>
              </svg>
            </div>
            <h3 className="admin-mgr-title" style={{ color: "var(--neon-white)" }}>Manage Joint</h3>
            <p className="admin-mgr-desc">Map coords for Joint Worship.</p>
          </div>
        </Link>

        <Link href="/community" style={{ textDecoration: "none" }}>
          <div className="card admin-mgr-card" style={{ border: "1px solid var(--neon-yellow)", background: "rgba(255, 234, 0, 0.05)" }}>
            <div className="admin-mgr-icon-circle" style={{ background: "rgba(255, 234, 0, 0.12)", border: "1px solid var(--neon-yellow)", color: "var(--neon-yellow)" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
              </svg>
            </div>
            <h3 className="admin-mgr-title" style={{ color: "var(--neon-yellow)" }}>Community Hub</h3>
            <p className="admin-mgr-desc">Canvas & Notifications.</p>
          </div>
        </Link>

        <Link href="/users" style={{ textDecoration: "none" }}>
          <div className="card admin-mgr-card" style={{ border: "1px solid var(--neon-blue)", background: "rgba(0, 100, 255, 0.05)" }}>
            <div className="admin-mgr-icon-circle" style={{ background: "rgba(0, 100, 255, 0.12)", border: "1px solid var(--neon-blue)", color: "var(--neon-blue)" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
                <circle cx="9" cy="7" r="4"/>
                <path d="M22 21v-2a4 4 0 0 0-3-3.87"/>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
              </svg>
            </div>
            <h3 className="admin-mgr-title" style={{ color: "var(--neon-blue)" }}>Manage Users</h3>
            <p className="admin-mgr-desc">Registered users & roles.</p>
          </div>
        </Link>

        <Link href="/audit-logs" className="admin-card-col-featured" style={{ textDecoration: "none" }}>
          <div className="card admin-mgr-card" style={{ border: "1px solid var(--neon-yellow)", background: "rgba(255, 234, 0, 0.08)", boxShadow: "0 0 15px rgba(255, 234, 0, 0.08)" }}>
            <div className="admin-mgr-icon-circle" style={{ background: "rgba(255, 234, 0, 0.15)", border: "1px solid var(--neon-yellow)", color: "var(--neon-yellow)" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                <path d="m9 12 2 2 4-4"/>
              </svg>
            </div>
            <h3 className="admin-mgr-title" style={{ color: "var(--neon-yellow)" }}>Security Audit Logs</h3>
            <p className="admin-mgr-desc">Inspect append-only admin operations & access events.</p>
          </div>
        </Link>
      </section>

      {/* Connect Messages Section */}
      <section className="card" style={{ maxWidth: "1000px", margin: "40px auto 0", padding: "30px", background: "var(--bg-card)", borderTop: "3px solid var(--neon-white)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px", flexWrap: "wrap", gap: "15px" }}>
          <h3 style={{ color: "var(--neon-white)", fontSize: "1.5rem", fontFamily: "var(--font-outfit)" }}>
            Inbox (Connect Messages)
          </h3>
          <span style={{ background: "rgba(255,255,255,0.1)", padding: "5px 15px", borderRadius: "20px", fontSize: "0.85rem", color: "white" }}>
            Total: {connectMessages.length}
          </span>
        </div>

        {connectMessages.length === 0 ? (
          <div style={{ padding: "40px", textAlign: "center", color: "var(--text-muted)", fontStyle: "italic" }}>
            No messages yet.
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "800px" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.1)", textAlign: "left" }}>
                  <th style={{ padding: "12px", color: "var(--text-muted)", fontSize: "0.9rem", fontFamily: "var(--font-outfit)" }}>Date</th>
                  <th style={{ padding: "12px", color: "var(--text-muted)", fontSize: "0.9rem", fontFamily: "var(--font-outfit)" }}>Name</th>
                  <th style={{ padding: "12px", color: "var(--text-muted)", fontSize: "0.9rem", fontFamily: "var(--font-outfit)" }}>Email</th>
                  <th style={{ padding: "12px", color: "var(--text-muted)", fontSize: "0.9rem", fontFamily: "var(--font-outfit)", width: "45%" }}>Message</th>
                  <th style={{ padding: "12px", color: "var(--text-muted)", fontSize: "0.9rem", fontFamily: "var(--font-outfit)", textAlign: "right" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {connectMessages.map((msg) => (
                  <tr key={msg.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                    <td style={{ padding: "15px 12px", color: "white", fontSize: "0.85rem", whiteSpace: "nowrap" }}>{msg.date}</td>
                    <td style={{ padding: "15px 12px", color: "var(--neon-white)", fontWeight: "bold" }}>{msg.name}</td>
                    <td style={{ padding: "15px 12px", color: "var(--text-muted)", fontSize: "0.85rem" }}>{msg.email || "-"}</td>
                    <td style={{ padding: "15px 12px", color: "white", fontSize: "0.9rem", lineHeight: "1.5" }}>{msg.message}</td>
                    <td style={{ padding: "15px 12px", textAlign: "right" }}>
                      <button 
                        onClick={async () => {
                          if (confirm("Delete this message?")) {
                            await supabase.from("forms").delete().eq("id", msg.id);
                            setConnectMessages(prev => prev.filter(m => m.id !== msg.id));
                          }
                        }}
                        style={{ background: "transparent", border: "1px solid rgba(255,50,50,0.4)", color: "#ff4d4d", borderRadius: "6px", padding: "5px 10px", fontSize: "0.8rem", cursor: "pointer" }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Security Settings & Admin Invite Link Section */}
      <section className="card" style={{ maxWidth: "1000px", margin: "40px auto 0", padding: "30px", background: "var(--bg-card)", borderTop: "3px solid #ff3366" }}>
        <h3 style={{ color: "var(--neon-white)", fontSize: "1.5rem", fontFamily: "var(--font-outfit)", marginBottom: "10px", display: "flex", alignItems: "center", gap: "10px" }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--neon-yellow)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
            <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
          </svg>
          Security Settings & Admin Invites
        </h3>
        <p style={{ color: "var(--text-muted)", fontSize: "0.9rem", marginBottom: "25px", lineHeight: "1.5" }}>
          Pamahalaan ang mga email addresses ng mga administrator at ibahagi ang invite link para sa mga magiging admin.
        </p>

        {/* Dedicated Admin Invite Link Box */}
        <div style={{ background: "rgba(255, 234, 0, 0.05)", border: "1px solid var(--neon-yellow)", borderRadius: "12px", padding: "20px", marginBottom: "30px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--neon-yellow)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
            </svg>
            <h4 style={{ margin: 0, color: "var(--neon-yellow)", fontFamily: "var(--font-outfit)", fontSize: "1.1rem" }}>
              Admin Invite Link
            </h4>
          </div>
          <p style={{ color: "var(--neon-white)", fontSize: "0.85rem", margin: "0 0 15px 0", lineHeight: "1.5" }}>
            I-copy ang link na ito at ibigay sa prospective admin upang makapag-rehistro sila nang direkta na may Administrator privileges.
          </p>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
            <input 
              type="text" 
              readOnly 
              value={generatedInviteUrl || "Enter an admin email below or click Copy Invite on any email to generate a 48h encrypted single-use link"} 
              style={{ 
                flex: 1, 
                minWidth: "240px", 
                padding: "12px 15px", 
                background: "rgba(0, 0, 0, 0.5)", 
                border: "1px solid rgba(255, 234, 0, 0.3)", 
                borderRadius: "8px", 
                color: "var(--neon-white)", 
                fontFamily: "monospace", 
                fontSize: "0.85rem",
                outline: "none"
              }}
            />
            <button 
              onClick={() => handleCopyInviteLink()}
              style={{ 
                display: "inline-flex", 
                alignItems: "center", 
                gap: "8px", 
                padding: "12px 20px", 
                background: "var(--neon-yellow)", 
                color: "black", 
                border: "none", 
                borderRadius: "8px", 
                fontWeight: "bold", 
                fontFamily: "var(--font-outfit)",
                cursor: "pointer",
                transition: "all 0.2s ease"
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
              </svg>
              {copyFeedback ? copyFeedback : "Copy Invite Link"}
            </button>
          </div>
        </div>

        {/* Add New Admin Email Form */}
        <h4 style={{ color: "var(--neon-white)", fontSize: "1.1rem", fontFamily: "var(--font-outfit)", margin: "0 0 12px 0" }}>
          Authorized Admin Email Addresses
        </h4>
        <div style={{ display: "flex", gap: "10px", marginBottom: "20px", flexWrap: "wrap" }}>
          <input 
            type="email" 
            placeholder="Add new admin email..."
            value={newAdminEmail}
            onChange={(e) => setNewAdminEmail(e.target.value)}
            style={{ flex: 1, minWidth: "200px", padding: "12px", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.2)", borderRadius: "8px", color: "white", outline: "none" }}
          />
          <button 
            onClick={handleAddAdminEmail}
            disabled={isSavingAdmin || !newAdminEmail.trim() || !newAdminEmail.includes("@")}
            style={{ padding: "12px 24px", background: "var(--neon-yellow)", color: "black", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: (isSavingAdmin || !newAdminEmail.trim() || !newAdminEmail.includes("@")) ? "not-allowed" : "pointer", opacity: (isSavingAdmin || !newAdminEmail.trim() || !newAdminEmail.includes("@")) ? 0.5 : 1 }}
          >
            {isSavingAdmin ? "Saving..." : "Add Admin"}
          </button>
        </div>

        {/* List of Admin Emails with Copy Personal Link & Remove Buttons */}
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {adminEmails.map((email) => (
            <div key={email} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "15px", background: "rgba(255,255,255,0.05)", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.1)", flexWrap: "wrap", gap: "10px" }}>
              <span style={{ color: "white", fontWeight: "bold" }}>{email}</span>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <button
                  onClick={() => handleCopyInviteLink(email)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    background: "rgba(255, 234, 0, 0.1)",
                    border: "1px solid var(--neon-yellow)",
                    color: "var(--neon-yellow)",
                    padding: "6px 14px",
                    borderRadius: "6px",
                    cursor: "pointer",
                    fontSize: "0.85rem",
                    fontFamily: "var(--font-outfit)",
                    transition: "all 0.2s"
                  }}
                  title="Copy personalized invite link for this email"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                  </svg>
                  {copiedEmail === email ? "Link Copied!" : "Copy Invite"}
                </button>
                <button 
                  onClick={() => handleRemoveAdminEmail(email)}
                  style={{ background: "transparent", border: "1px solid #FF4444", color: "#FF4444", padding: "6px 15px", borderRadius: "6px", cursor: "pointer", fontSize: "0.85rem", transition: "all 0.2s" }}
                  onMouseOver={(e) => { e.currentTarget.style.background = "#FF4444"; e.currentTarget.style.color = "white"; }}
                  onMouseOut={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#FF4444"; }}
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div style={{ textAlign: "center", marginTop: "40px" }}>
        <Link href="/audit-logs" className="nav-item" style={{ padding: "10px 20px", border: "1px solid var(--neon-yellow)", borderRadius: "8px", textDecoration: "none", color: "var(--neon-yellow)" }}>
          View Security Audit Logs
        </Link>
      </div>
    </main>
  );
}


