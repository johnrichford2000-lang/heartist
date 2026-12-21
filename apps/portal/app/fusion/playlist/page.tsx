"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import HeartistLogo from "@/components/HeartistLogo";
import { fetchSystemSetting } from "@/lib/fusionSync";
import { ALL_SONGS as DEFAULT_SONGS } from "./songsData";
import { Sk } from "@/components/PortalSkeletons";

export default function PlaylistPage() {
  const CAMPS = ["Fusion 1", "Fusion 2", "Fusion 3"];
  const [selectedCamp, setSelectedCamp] = useState(CAMPS[0]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [allSongs, setAllSongs] = useState<any[]>([]);
  const [isPlaylistLoading, setIsPlaylistLoading] = useState(true);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const loadData = async () => {
      try {
        const dbSongs = await fetchSystemSetting("fusionPlaylist");
        setAllSongs(dbSongs && dbSongs.length > 0 ? dbSongs : DEFAULT_SONGS);
      } finally {
        setIsPlaylistLoading(false);
      }
    };
    loadData();
  }, []);

  const filteredSongs = allSongs.filter(s => s.camp === selectedCamp);

  // Group songs by Day (normalized to prevent duplicates like 'day 1' and 'Day 1')
  const groupedSongs = filteredSongs.reduce((acc: Record<string, { display: string, songs: any[] }>, song) => {
    const rawDay = (song.day || "Unassigned Day").trim();
    const dayKey = rawDay.toUpperCase(); // Normalize case for grouping
    
    if (!acc[dayKey]) {
      acc[dayKey] = { display: rawDay, songs: [] };
    }
    acc[dayKey].songs.push(song);
    return acc;
  }, {});

  const dayKeys = Object.keys(groupedSongs);

  return (
    <main className="app-container" style={{ paddingBottom: "120px" }}>
      {/* Top-Left Back Button (Pure SVG Icon, Fixed to Screen Top-Left, Navigates to Fusion Home) */}
      <Link
        href="/fusion"
        aria-label="Back to Fusion"
        style={{
          position: "fixed",
          top: "18px",
          left: "18px",
          zIndex: 9999,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: "44px",
          height: "44px",
          borderRadius: "12px",
          background: "rgba(10, 10, 10, 0.75)",
          backdropFilter: "blur(10px)",
          WebkitBackdropFilter: "blur(10px)",
          border: "1px solid var(--neon-yellow)",
          color: "var(--neon-yellow)",
          textDecoration: "none",
          boxShadow: "0 0 14px rgba(255, 234, 0, 0.2)",
          transition: "all 0.25s ease",
          cursor: "pointer"
        }}
        onMouseOver={(e) => {
          e.currentTarget.style.background = "rgba(255, 234, 0, 0.18)";
          e.currentTarget.style.boxShadow = "0 0 20px rgba(255, 234, 0, 0.45)";
          e.currentTarget.style.transform = "translateX(-3px)";
        }}
        onMouseOut={(e) => {
          e.currentTarget.style.background = "rgba(10, 10, 10, 0.75)";
          e.currentTarget.style.boxShadow = "0 0 14px rgba(255, 234, 0, 0.2)";
          e.currentTarget.style.transform = "translateX(0)";
        }}
      >
        <svg 
          width="22" 
          height="22" 
          viewBox="0 0 24 24" 
          fill="none" 
          stroke="currentColor" 
          strokeWidth="2.5" 
          strokeLinecap="round" 
          strokeLinejoin="round"
        >
          <line x1="19" y1="12" x2="5" y2="12"></line>
          <polyline points="12 19 5 12 12 5"></polyline>
        </svg>
      </Link>

      {/* Header */}
      <header className="top-header" style={{ marginBottom: "20px" }}>
        <HeartistLogo className="animated-glow-text" width={30} height={30} />
        <h1 className="header-title glow-text-white" style={{ fontFamily: "var(--font-outfit)", fontSize: "2rem", marginTop: "10px" }}>
          THE PLAYLIST
        </h1>
        <p className="logo-sub">Camp Worship Setlist & Lyrics</p>
      </header>

      {/* Camp Filter Custom Dropdown */}
      <section style={{ marginBottom: "20px", display: "flex", justifyContent: "center" }}>
        <div ref={dropdownRef} style={{ position: "relative", width: "100%", maxWidth: "300px" }}>
          <div 
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            style={{
              width: "100%",
              padding: "12px 20px",
              borderRadius: isDropdownOpen ? "20px 20px 0 0" : "20px",
              border: "1px solid var(--neon-yellow)",
              background: "rgba(255,234,0,0.1)",
              color: "var(--neon-yellow)",
              cursor: "pointer",
              fontFamily: "var(--font-outfit)",
              fontWeight: 700,
              fontSize: "1.1rem",
              boxShadow: "0 0 10px rgba(255,234,0,0.2)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              transition: "border-radius 0.3s ease"
            }}
          >
            {selectedCamp}
            <span style={{ 
              transform: isDropdownOpen ? "rotate(180deg)" : "rotate(0deg)", 
              transition: "transform 0.3s ease",
              fontSize: "0.8rem"
            }}>▼</span>
          </div>

          {/* Animated Options Container */}
          <div style={{
            position: "absolute",
            top: "100%",
            left: 0,
            width: "100%",
            background: "rgba(10,10,10,0.95)",
            backdropFilter: "blur(10px)",
            border: "1px solid var(--neon-yellow)",
            borderTop: "none",
            borderRadius: "0 0 20px 20px",
            overflow: "hidden",
            maxHeight: isDropdownOpen ? "200px" : "0",
            opacity: isDropdownOpen ? 1 : 0,
            visibility: isDropdownOpen ? "visible" : "hidden",
            transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
            zIndex: 100,
            boxShadow: "0 10px 15px rgba(0,0,0,0.5)"
          }}>
            {CAMPS.map(c => (
              <div 
                key={c} 
                onClick={() => {
                  setSelectedCamp(c);
                  setIsDropdownOpen(false);
                }}
                style={{ 
                  padding: "12px 20px", 
                  color: selectedCamp === c ? "var(--neon-yellow)" : "white", 
                  cursor: "pointer",
                  fontFamily: "var(--font-outfit)",
                  fontWeight: selectedCamp === c ? 700 : 400,
                  background: selectedCamp === c ? "rgba(255,234,0,0.1)" : "transparent",
                  transition: "background 0.2s"
                }}
                onMouseOver={(e) => {
                  if (selectedCamp !== c) e.currentTarget.style.background = "rgba(255,255,255,0.05)";
                }}
                onMouseOut={(e) => {
                  if (selectedCamp !== c) e.currentTarget.style.background = "transparent";
                }}
              >
                {c}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Spotify-style Continuous Song List Grouped by Day */}
      <section>
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          
          {isPlaylistLoading ? (
            <div className="sk-stack" style={{ gap: "12px" }} aria-busy="true" aria-label="Loading worship playlist">
              <Sk w={110} h={16} style={{ marginBottom: "6px" }} />
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="sk-card" style={{ padding: "13px 15px", display: "flex", alignItems: "center", gap: "14px" }}>
                  <Sk w={28} h={20} style={{ borderRadius: "6px", flexShrink: 0 }} />
                  <div className="sk-stack" style={{ gap: "6px", flex: 1 }}>
                    <Sk w={`${54 + (i % 3) * 14}%`} h={15} />
                    <div className="sk-row" style={{ gap: "8px" }}>
                      <Sk w={74} h={14} className="sk-pill" />
                      <Sk w={96} h={12} />
                    </div>
                  </div>
                  <Sk w={18} h={24} className="sk-pill" />
                </div>
              ))}
            </div>
          ) : dayKeys.length === 0 ? (
            <p style={{ textAlign: "center", color: "var(--text-muted)", fontStyle: "italic", padding: "40px 0" }}>
              No songs found for this camp.
            </p>
          ) : (
            dayKeys.map(dayKey => (
              <div key={dayKey}>
                {/* Day Header Subtext */}
                <h3 style={{ 
                  color: "var(--neon-yellow)", 
                  fontSize: "1.1rem", 
                  fontFamily: "var(--font-outfit)",
                  borderBottom: "1px solid rgba(255,234,0,0.3)",
                  paddingBottom: "5px",
                  marginBottom: "10px",
                  textTransform: "uppercase",
                  letterSpacing: "3px"
                }}>
                  {groupedSongs[dayKey].display}
                </h3>
                
                <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                  {groupedSongs[dayKey].songs.map((song, index) => {
                    let badgeColor = "var(--neon-white)";
                    if (song.type === "Camp Song") badgeColor = "var(--sunflower-yellow)";
                    else if (song.type === "Worship Song") badgeColor = "var(--amber-yellow)";

                    return (
                      <Link key={song.id} href={`/fusion/playlist/${song.id}`} style={{ textDecoration: "none" }}>
                        <div 
                          style={{ 
                            display: "flex", 
                            alignItems: "center", 
                            padding: "12px 15px", 
                            cursor: "pointer", 
                            background: "rgba(255,255,255,0.02)", 
                            borderRadius: "8px",
                            transition: "background 0.2s" 
                          }}
                          onMouseOver={(e) => e.currentTarget.style.background = "rgba(255,255,255,0.08)"}
                          onMouseOut={(e) => e.currentTarget.style.background = "rgba(255,255,255,0.02)"}
                        >
                          <div style={{ color: "var(--text-muted)", fontSize: "1rem", fontWeight: "bold", width: "35px", textAlign: "center", marginRight: "10px" }}>
                            {index + 1}
                          </div>
                          <div style={{ flex: 1 }}>
                            <h3 style={{ color: "var(--neon-white)", fontSize: "1.1rem", fontFamily: "var(--font-outfit)", margin: "0 0 5px 0" }}>{song.title}</h3>
                            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                              <span style={{ 
                                fontSize: "0.65rem", 
                                background: "rgba(255,255,255,0.1)", 
                                color: badgeColor,
                                padding: "2px 6px", 
                                borderRadius: "4px", 
                                textTransform: "uppercase", 
                                letterSpacing: "1px",
                                fontWeight: "bold"
                              }}>
                                {song.type}
                              </span>
                              <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", margin: 0 }}>{song.artist}</p>
                            </div>
                          </div>
                          <div style={{ color: "var(--text-muted)", fontSize: "1.2rem", paddingLeft: "10px" }}>
                            ⋮
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))
          )}

        </div>
      </section>
    </main>
  );
}
