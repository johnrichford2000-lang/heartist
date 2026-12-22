/**
 * File: apps/portal/components/MainInteractiveWidgets.tsx
 * Purpose: Interactive Member Portal Home widgets providing:
 *          1. GreetingStreakBanner — personalized greeting, sound toggle, and real
 *             Devotion Streak synced from /devotion (arrow-free CTA labels).
 *          2. IgHeartButton — Instagram-style full heart spring pop, radial burst ring,
 *             floating mini-hearts, and Web Audio chime feedback.
 *          3. HeartCheckWidget — interactive 4-mood spiritual check-in with multi-verse
 *             shuffle, "Keep in Heart" IG burst, and contextual module shortcuts.
 *          4. LiveMinistryPulse — interactive real-time Supabase stats switcher and
 *             clickable "Latest on Canvas" community preview card.
 * Parent / Consumers: Imported and rendered by apps/portal/app/page.tsx.
 */

"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  DevotionStreakData,
  getStreakTierColor,
  getDailyRotatingBoxColor,
} from "@/lib/devotionStreakSync";
import { formatCapitalizedName } from "@/utils/formatName";
import { formatTimeAgo } from "@/lib/timeAgo";
import {
  playTap,
  playHeartBurst,
  playHeartUndo,
  startHeartInflateSound,
  stopHeartInflateSound,
  playHeartBalloonRelease,
  playChime,
  playPulseSwitch,
} from "@/lib/uiSound";
import { Sk } from "@/components/PortalSkeletons";

/* =====================================================================
   SHARED HELPERS & CONSTANTS
   ===================================================================== */

const HEART_BURST_PARTICLES = [
  { tx: "-26px", ty: "-34px", rot: "-24deg", delay: "0ms", scale: 0.95 },
  { tx: "0px", ty: "-44px", rot: "6deg", delay: "35ms", scale: 1.05 },
  { tx: "26px", ty: "-32px", rot: "22deg", delay: "55ms", scale: 0.9 },
  { tx: "-34px", ty: "-12px", rot: "-36deg", delay: "70ms", scale: 0.78 },
  { tx: "34px", ty: "-10px", rot: "34deg", delay: "85ms", scale: 0.8 },
  { tx: "12px", ty: "-48px", rot: "14deg", delay: "105ms", scale: 0.72 },
];

type MoodKey = "grateful" | "inspired" | "prayer" | "serve";

interface MoodDefinition {
  key: MoodKey;
  label: string;
  accent: string;
  note: string;
  ctaLabel: string;
  ctaHref: string;
  verses: Array<{ text: string; ref: string }>;
}

const HEART_CHECK_MOODS: MoodDefinition[] = [
  {
    key: "grateful",
    label: "Grateful",
    accent: "gold",
    note: "Share your praise and encourage the youth family on Canvas.",
    ctaLabel: "Open Canvas",
    ctaHref: "/community",
    verses: [
      {
        text: "Give thanks to the Lord, for he is good; his love endures forever.",
        ref: "Psalm 107:1",
      },
      {
        text: "Rejoice always, pray continually, give thanks in all circumstances.",
        ref: "1 Thessalonians 5:16-18",
      },
      {
        text: "Every good and perfect gift is from above, coming down from the Father of the heavenly lights.",
        ref: "James 1:17",
      },
    ],
  },
  {
    key: "inspired",
    label: "Inspired",
    accent: "sky",
    note: "Capture what God is speaking to your heart in your Devotion Journal.",
    ctaLabel: "Write Reflection",
    ctaHref: "/devotion",
    verses: [
      {
        text: "Let your light shine before others, that they may see your good deeds and glorify your Father in heaven.",
        ref: "Matthew 5:16",
      },
      {
        text: "For we are God's handiwork, created in Christ Jesus to do good works, which God prepared in advance for us to do.",
        ref: "Ephesians 2:10",
      },
      {
        text: "Whatever you do, work at it with all your heart, as working for the Lord.",
        ref: "Colossians 3:23",
      },
    ],
  },
  {
    key: "prayer",
    label: "Need Prayer",
    accent: "rose",
    note: "You do not have to carry today alone. Drop a request and let us pray with you.",
    ctaLabel: "Go to Prayer Room",
    ctaHref: "/prayer",
    verses: [
      {
        text: "Cast all your anxiety on him because he cares for you.",
        ref: "1 Peter 5:7",
      },
      {
        text: "The Lord is close to the brokenhearted and saves those who are crushed in spirit.",
        ref: "Psalm 34:18",
      },
      {
        text: "Come to me, all you who are weary and burdened, and I will give you rest.",
        ref: "Matthew 11:28",
      },
    ],
  },
  {
    key: "serve",
    label: "Ready to Serve",
    accent: "emerald",
    note: "Use your God-given creativity and gifts to bless the next generation.",
    ctaLabel: "Get Involved",
    ctaHref: "/get-involved",
    verses: [
      {
        text: "Each of you should use whatever gift you have received to serve others, as faithful stewards of God's grace.",
        ref: "1 Peter 4:10",
      },
      {
        text: "Serve one another humbly in love.",
        ref: "Galatians 5:13",
      },
      {
        text: "Here am I. Send me!",
        ref: "Isaiah 6:8",
      },
    ],
  },
];

/**
 * Returns a warm time-of-day greeting based on the user's local clock.
 */
function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning,";
  if (hour < 18) return "Good afternoon,";
  return "Good evening,";
}

/**
 * Renders the authentic Devotion Streak heart icon matching apps/portal/app/devotion/page.tsx.
 */
function StreakTierHeartIcon({ streakData }: { streakData: DevotionStreakData | null }) {
  if (!streakData) {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="rgba(165, 165, 175, 0.65)" aria-hidden="true">
        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
      </svg>
    );
  }

  // Restored today: glowing pink-red heart with medical bandage
  if (streakData.isRestoredToday) {
    return (
      <svg
        width="25"
        height="25"
        viewBox="0 0 24 24"
        style={{ filter: "drop-shadow(0 0 8px rgba(255, 51, 102, 0.85))" }}
        aria-hidden="true"
      >
        <path
          d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
          fill="#FF3366"
        />
        <g transform="rotate(32 12 11)">
          <rect x="5.2" y="9.2" width="13.6" height="4" rx="1.5" fill="#FFFFFF" opacity="0.95" />
          <rect x="11.4" y="9.8" width="1.2" height="2.8" rx="0.3" fill="#E11D48" />
          <rect x="10.6" y="10.6" width="2.8" height="1.2" rx="0.3" fill="#E11D48" />
        </g>
      </svg>
    );
  }

  // Completed today: glowing tier-colored heart (or fiery red for 365+ days)
  if (streakData.completedToday) {
    const tier =
      streakData.currentStreak > 365
        ? getDailyRotatingBoxColor()
        : getStreakTierColor(streakData.currentStreak);
    return (
      <svg
        width="25"
        height="25"
        viewBox="0 0 24 24"
        fill={tier.primary}
        style={{ filter: `drop-shadow(0 0 8px ${tier.boxGlow})` }}
        aria-hidden="true"
      >
        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
      </svg>
    );
  }

  // Broken streak: cracked gray heart
  if (streakData.isBroken) {
    return (
      <svg width="25" height="25" viewBox="0 0 24 24" fill="rgba(155, 155, 165, 0.72)" aria-hidden="true">
        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09l-1.8 3.5 3.2 2-2.5 3.5 1.5 2.5L12 21.35z" />
        <path d="M12.8 5.09C13.89 3.81 15.56 3 17.3 3 20.38 3 22.8 5.42 22.8 8.5c0 3.78-3.4 6.86-8.55 11.54L12.8 21.35l1.2-3.15-1.5-2.5 2.5-3.5-3.2-2 1-3.11z" />
      </svg>
    );
  }

  // Pending today: neutral gray heart
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="rgba(180, 180, 190, 0.65)" aria-hidden="true">
      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
    </svg>
  );
}

/* =====================================================================
   1. INSTAGRAM-STYLE FULL HEART BURST BUTTON
   ===================================================================== */

interface IgHeartButtonProps {
  active: boolean;
  label?: string;
  count?: number;
  disabled?: boolean;
  onToggle: () => void;
  onActivate?: () => void;
  ariaLabel?: string;
}

/**
 * Interactive IG + Messenger-style heart reaction button:
 * - Quick tap toggles heart react with full-fill spring pop, floating mini-hearts, and chime.
 * - Long press inflates a glowing Messenger-style balloon heart with rising sound effects;
 *   releasing snaps smoothly back to the normal filled heart and guarantees heart react is active.
 */
export function IgHeartButton({
  active,
  label,
  count,
  disabled = false,
  onToggle,
  onActivate,
  ariaLabel,
}: IgHeartButtonProps) {
  const [burstKey, setBurstKey] = useState(0);
  const [isInflating, setIsInflating] = useState(false);
  const [balloonScale, setBalloonScale] = useState(1);

  const holdTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const holdStartMsRef = useRef<number>(0);
  const didLongPressRef = useRef<boolean>(false);
  const isPointerDownRef = useRef<boolean>(false);

  // Clean up timers, animation frames, and audio stream on unmount
  useEffect(() => {
    return () => {
      if (holdTimeoutRef.current) clearTimeout(holdTimeoutRef.current);
      if (rafIdRef.current !== null) cancelAnimationFrame(rafIdRef.current);
      stopHeartInflateSound();
    };
  }, []);

  const clearHoldResources = () => {
    if (holdTimeoutRef.current) {
      clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    stopHeartInflateSound();
    setIsInflating(false);
    setBalloonScale(1);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled || e.button === 2) return;
    isPointerDownRef.current = true;
    didLongPressRef.current = false;

    // Begin Messenger-style balloon inflation after 140ms hold
    holdTimeoutRef.current = setTimeout(() => {
      if (!isPointerDownRef.current) return;
      didLongPressRef.current = true;
      setIsInflating(true);
      holdStartMsRef.current = performance.now();
      startHeartInflateSound();

      const step = (now: number) => {
        const elapsed = now - holdStartMsRef.current;
        // Smooth ease-out balloon growth from 1.15x up to 3.4x over 1.75 seconds
        const progress = Math.min(elapsed / 1750, 1);
        const eased = 1 - Math.pow(1 - progress, 2.2);
        setBalloonScale(1.15 + eased * 2.25);
        if (progress < 1 && isPointerDownRef.current) {
          rafIdRef.current = requestAnimationFrame(step);
        }
      };
      rafIdRef.current = requestAnimationFrame(step);
    }, 140);
  };

  const handlePointerRelease = () => {
    if (!isPointerDownRef.current) return;
    isPointerDownRef.current = false;
    const wasLongPress = didLongPressRef.current;
    clearHoldResources();

    if (wasLongPress) {
      // Balloon release pops with particles and ensures heart react stays active
      setBurstKey((prev) => prev + 1);
      playHeartBalloonRelease();
      if (onActivate) {
        onActivate();
      } else if (!active) {
        onToggle();
      }
      return;
    }

    // Standard quick tap toggles heart react normally
    if (!active) {
      setBurstKey((prev) => prev + 1);
      playHeartBurst();
    } else {
      playHeartUndo();
    }
    onToggle();
  };

  const handlePointerCancel = () => {
    if (!isPointerDownRef.current) return;
    isPointerDownRef.current = false;
    const wasLongPress = didLongPressRef.current;
    clearHoldResources();
    if (wasLongPress) {
      setBurstKey((prev) => prev + 1);
      playHeartBalloonRelease();
      if (onActivate) {
        onActivate();
      } else if (!active) {
        onToggle();
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!active) {
        setBurstKey((prev) => prev + 1);
        playHeartBurst();
      } else {
        playHeartUndo();
      }
      onToggle();
    }
  };

  const hasTextLabel = Boolean(label && label.trim().length > 0);

  return (
    <button
      type="button"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerRelease}
      onPointerLeave={handlePointerCancel}
      onPointerCancel={handlePointerCancel}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={handleKeyDown}
      disabled={disabled}
      aria-pressed={active}
      aria-label={ariaLabel || label || "Heart react (hold to inflate)"}
      className={`ig-heart-btn ${active ? "is-active" : ""} ${isInflating ? "is-inflating" : ""}`}
    >
      {/* Messenger-style Inflating Balloon Heart Overlay while Long-Pressing */}
      {isInflating && (
        <span
          className="ig-balloon-heart"
          style={
            {
              "--balloon-scale": balloonScale.toFixed(3),
            } as React.CSSProperties
          }
          aria-hidden="true"
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>
        </span>
      )}

      <span className="ig-heart-icon-wrap" aria-hidden="true">
        {burstKey > 0 && active && (
          <>
            <span key={`ring-${burstKey}`} className="ig-heart-ring" />
            {HEART_BURST_PARTICLES.map((p, idx) => (
              <span
                key={`p-${burstKey}-${idx}`}
                className="ig-mini-heart"
                style={
                  {
                    "--tx": p.tx,
                    "--ty": p.ty,
                    "--rot": p.rot,
                    "--delay": p.delay,
                    "--scale": p.scale,
                  } as React.CSSProperties
                }
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
              </span>
            ))}
          </>
        )}
        <svg
          key={active ? `filled-${burstKey}` : "outline"}
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill={active || isInflating ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={active ? "ig-heart-svg-pop" : ""}
        >
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
        </svg>
      </span>

      {(hasTextLabel || typeof count === "number") && (
        <span className="ig-heart-label">
          {hasTextLabel ? label : ""}
          {hasTextLabel && typeof count === "number" ? " · " : ""}
          {typeof count === "number" ? count : ""}
        </span>
      )}
    </button>
  );
}

/* =====================================================================
   2. PERSONALIZED GREETING & REAL DEVOTION STREAK BANNER
   ===================================================================== */

interface GreetingStreakBannerProps {
  activeUser: any | null;
  streakData: DevotionStreakData | null;
  isLoading: boolean;
  onRequireAuthNavigate: (e: React.MouseEvent<HTMLAnchorElement>) => void;
}

/**
 * Displays the member's personalized greeting and real Devotion Streak synced with /devotion
 * (strictly arrow-free CTA labels; badge chip and SFX mute toggle intentionally omitted).
 */
export function GreetingStreakBanner({
  activeUser,
  streakData,
  isLoading,
  onRequireAuthNavigate,
}: GreetingStreakBannerProps) {
  const [greeting, setGreeting] = useState("Welcome back,");

  useEffect(() => {
    setGreeting(getTimeGreeting());
  }, []);

  const firstName = activeUser?.firstName ? formatCapitalizedName(activeUser.firstName) : "Heartist";
  const lastName = activeUser?.lastName ? formatCapitalizedName(activeUser.lastName) : "";
  const fullName = `${firstName} ${lastName}`.trim();
  const initials = `${firstName.charAt(0)}${lastName ? lastName.charAt(0) : ""}`.toUpperCase();

  // Determine real streak presentation strictly from /devotion state
  const isCompleted = Boolean(streakData?.completedToday || streakData?.isRestoredToday);
  const isBroken = Boolean(!isCompleted && streakData?.isBroken);
  const streakCount = streakData?.currentStreak ?? 0;

  let streakTitle = "Start Your Devotion Streak";
  let streakDesc = "Write and save today's devotion to light up your heart.";
  // Strictly arrow-free button labels per specification
  let ctaLabel = "Write Devotion";

  if (isCompleted) {
    streakTitle = streakData?.isRestoredToday
      ? `${streakCount}-Day Streak Restored`
      : `${streakCount}-Day Devotion Streak`;
    streakDesc = "Completed today! Keep growing daily in God's Word.";
    ctaLabel = "View Journal";
  } else if (isBroken) {
    streakTitle =
      streakCount > 0 ? `${streakCount}-Day Streak Paused` : "Devotion Streak Paused";
    streakDesc = "You missed a day. Write today's devotion or restore your streak.";
    ctaLabel = "Restore / Write";
  } else if (streakCount > 0) {
    streakTitle = `${streakCount}-Day Devotion Streak`;
    streakDesc = "Pending today. Write your devotion to keep your streak alive.";
    ctaLabel = "Write Devotion";
  }

  const tierStyle =
    streakData?.isRestoredToday
      ? { primary: "#FF3366", bgGlow: "rgba(255, 51, 102, 0.14)", boxGlow: "rgba(255, 51, 102, 0.25)" }
      : isCompleted
        ? streakCount > 365
          ? getDailyRotatingBoxColor()
          : getStreakTierColor(streakCount)
        : null;

  return (
    <section className="home-greeting-shell home-anim-in" aria-label="Member Greeting and Devotion Streak">
      {/* Top Personalized Row (Clean Identity Only — No Role Pill or SFX Toggle) */}
      <div className="home-greeting-top">
        <div className="home-greeting-identity">
          <div className="home-greeting-avatar">
            {activeUser?.avatar && activeUser.avatar.length > 10 ? (
              <img src={activeUser.avatar} alt={fullName} />
            ) : (
              <span>{initials}</span>
            )}
          </div>
          <div style={{ minWidth: 0 }}>
            <p className="home-greeting-time">{activeUser ? greeting : "Welcome to"}</p>
            <h2 className="home-greeting-name">{activeUser ? fullName : "Heartist Ministry"}</h2>
          </div>
        </div>
      </div>

      {/* Authentic Devotion Streak Status Card (Synced with /devotion) */}
      {isLoading ? (
        <div className="home-streak-card" aria-busy="true" aria-label="Loading devotion streak">
          <div style={{ display: "flex", alignItems: "center", gap: "12px", flex: 1 }}>
            <Sk w={44} h={44} style={{ borderRadius: "12px", flexShrink: 0 }} />
            <div className="sk-stack" style={{ gap: "6px", flex: 1 }}>
              <Sk w="55%" h={15} />
              <Sk w="80%" h={11} />
            </div>
          </div>
          <Sk w={118} h={36} style={{ borderRadius: "10px", flexShrink: 0 }} />
        </div>
      ) : (
        <div
          className="home-streak-card"
          data-completed={isCompleted ? "true" : "false"}
          style={
            tierStyle
              ? {
                  borderColor: tierStyle.primary,
                  boxShadow: `0 0 22px ${tierStyle.boxGlow}`,
                }
              : undefined
          }
        >
          <div className="home-streak-left">
            <div
              className="home-streak-heart-box"
              style={
                tierStyle
                  ? {
                      background: tierStyle.bgGlow,
                      borderColor: tierStyle.primary,
                    }
                  : undefined
              }
            >
              <StreakTierHeartIcon streakData={streakData} />
            </div>
            <div style={{ minWidth: 0 }}>
              <h3
                className="home-streak-title"
                style={tierStyle ? { color: tierStyle.primary } : undefined}
              >
                {streakTitle}
              </h3>
              <p className="home-streak-desc">{streakDesc}</p>
            </div>
          </div>

          <Link
            href="/devotion"
            onClick={(e) => {
              playTap();
              onRequireAuthNavigate(e);
            }}
            className="home-streak-cta"
          >
            {ctaLabel}
          </Link>
        </div>
      )}
    </section>
  );
}

/* =====================================================================
   3. INTERACTIVE "HOW'S YOUR HEART TODAY?" WIDGET
   ===================================================================== */

interface HeartCheckWidgetProps {
  onRequireAuthNavigate: (e: React.MouseEvent<HTMLAnchorElement>) => void;
}

/**
 * Interactive 4-mood spiritual check-in allowing youth members to pick their mood,
 * shuffle curated verses, save a verse to their heart with IG burst + sound,
 * and jump directly to the relevant ministry module.
 */
export function HeartCheckWidget({ onRequireAuthNavigate }: HeartCheckWidgetProps) {
  const [selectedMood, setSelectedMood] = useState<MoodKey>("grateful");
  const [verseIdxByMood, setVerseIdxByMood] = useState<Record<MoodKey, number>>({
    grateful: 0,
    inspired: 0,
    prayer: 0,
    serve: 0,
  });
  const [savedVerseKeys, setSavedVerseKeys] = useState<string[]>([]);
  const [isShuffling, setIsShuffling] = useState(false);

  // Restore saved heart verses for today from localStorage
  useEffect(() => {
    try {
      const todayKey = new Date().toISOString().split("T")[0];
      const raw = localStorage.getItem(`heartist_saved_mood_verses_${todayKey}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSavedVerseKeys(parsed);
      }
      const lastMood = localStorage.getItem(`heartist_mood_${todayKey}`) as MoodKey | null;
      if (lastMood && HEART_CHECK_MOODS.some((m) => m.key === lastMood)) {
        setSelectedMood(lastMood);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const activeMoodDef =
    HEART_CHECK_MOODS.find((m) => m.key === selectedMood) || HEART_CHECK_MOODS[0];
  const currentVerseIdx = verseIdxByMood[selectedMood] || 0;
  const activeVerse = activeMoodDef.verses[currentVerseIdx % activeMoodDef.verses.length];
  const activeVerseId = `${selectedMood}-${currentVerseIdx}`;
  const isVerseSaved = savedVerseKeys.includes(activeVerseId);

  const handleSelectMood = (moodKey: MoodKey, idx: number) => {
    setSelectedMood(moodKey);
    playChime(idx);
    try {
      const todayKey = new Date().toISOString().split("T")[0];
      localStorage.setItem(`heartist_mood_${todayKey}`, moodKey);
    } catch {}
  };

  const handleShuffleVerse = () => {
    setIsShuffling(true);
    playChime((currentVerseIdx + 1) % 4);
    setVerseIdxByMood((prev) => ({
      ...prev,
      [selectedMood]: ((prev[selectedMood] || 0) + 1) % activeMoodDef.verses.length,
    }));
    setTimeout(() => setIsShuffling(false), 320);
  };

  const handleToggleKeepInHeart = () => {
    const next = isVerseSaved
      ? savedVerseKeys.filter((k) => k !== activeVerseId)
      : [...savedVerseKeys, activeVerseId];
    setSavedVerseKeys(next);
    try {
      const todayKey = new Date().toISOString().split("T")[0];
      localStorage.setItem(`heartist_saved_mood_verses_${todayKey}`, JSON.stringify(next));
    } catch {}
  };

  return (
    <section className="home-heart-check-shell home-anim-in" aria-label="How is your heart today">
      <div className="home-section-head">
        <div>
          <h2 className="home-section-title">How&apos;s your heart today?</h2>
          <p className="home-section-sub">
            Tap what you feel right now for an encouraging verse and next step.
          </p>
        </div>
      </div>

      {/* 4 Interactive Mood Pills */}
      <div className="home-mood-grid" role="tablist" aria-label="Select your heart mood">
        {HEART_CHECK_MOODS.map((mood, idx) => {
          const isActive = mood.key === selectedMood;
          return (
            <button
              key={mood.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-active={isActive ? "true" : "false"}
              data-accent={mood.accent}
              onClick={() => handleSelectMood(mood.key, idx)}
              className="home-mood-pill"
            >
              <span className="home-mood-dot" aria-hidden="true" />
              <span>{mood.label}</span>
            </button>
          );
        })}
      </div>

      {/* Encouragement Verse Response Card */}
      <div
        key={`${selectedMood}-${currentVerseIdx}`}
        className="home-mood-response home-anim-in"
        data-accent={activeMoodDef.accent}
      >
        <p className="home-mood-verse">&ldquo;{activeVerse.text}&rdquo;</p>
        <div className="home-mood-ref-row">
          <span className="home-mood-ref">— {activeVerse.ref}</span>
          <button
            type="button"
            onClick={handleShuffleVerse}
            className="home-shuffle-btn"
            aria-label="Show another encouraging verse"
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={isShuffling ? "home-spin-once" : ""}
              aria-hidden="true"
            >
              <polyline points="23 4 23 10 17 10" />
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
            </svg>
            <span>Another Verse</span>
          </button>
        </div>

        <p className="home-mood-note">{activeMoodDef.note}</p>

        <div className="home-mood-actions">
          <IgHeartButton
            active={isVerseSaved}
            label={isVerseSaved ? "Kept in Heart" : "Keep in Heart"}
            onToggle={handleToggleKeepInHeart}
            onActivate={() => {
              if (!isVerseSaved) handleToggleKeepInHeart();
            }}
            ariaLabel="Keep this verse in your heart (hold to inflate)"
          />
          <Link
            href={activeMoodDef.ctaHref}
            onClick={(e) => {
              playTap();
              onRequireAuthNavigate(e);
            }}
            className="home-mood-cta"
          >
            {activeMoodDef.ctaLabel}
          </Link>
        </div>
      </div>
    </section>
  );
}

/* =====================================================================
   4. INTERACTIVE LIVE MINISTRY PULSE & LATEST ON CANVAS
   ===================================================================== */

export interface LatestCanvasPostPreview {
  id: string | number;
  authorName: string;
  content: string;
  createdAt: string;
  reactionsCount: number;
}

interface LiveMinistryPulseProps {
  fusionDaysRemaining: number | null;
  activePrayersCount: number;
  answeredPrayersCount: number;
  exhibitCount: number;
  latestPost: LatestCanvasPostPreview | null;
  isLoading: boolean;
  onRequireAuthNavigate: (e: React.MouseEvent<HTMLAnchorElement>) => void;
}

type PulseTabKey = "prayers" | "fusion" | "canvas" | "exhibit";

/**
 * Interactive real-time ministry pulse bar displaying live Supabase counters,
 * switchable insight pills with audio feedback, and the latest Canvas post preview.
 */
export function LiveMinistryPulse({
  fusionDaysRemaining,
  activePrayersCount,
  answeredPrayersCount,
  exhibitCount,
  latestPost,
  isLoading,
  onRequireAuthNavigate,
}: LiveMinistryPulseProps) {
  const [selectedPulse, setSelectedPulse] = useState<PulseTabKey>("prayers");

  const pulseItems: Array<{
    key: PulseTabKey;
    label: string;
    value: string;
    detail: string;
    href: string;
    cta: string;
  }> = [
    {
      key: "prayers",
      label: "Active Prayers",
      value: `${activePrayersCount}`,
      detail:
        activePrayersCount > 0
          ? `${activePrayersCount} prayer ${activePrayersCount === 1 ? "request needs" : "requests need"} our youth family lifting them up today.`
          : "All quiet in the Prayer Room. Drop a prayer request or praise report!",
      href: "/prayer",
      cta: "Pray Now",
    },
    {
      key: "fusion",
      label: "Fusion Camp",
      value:
        fusionDaysRemaining !== null
          ? fusionDaysRemaining <= 0
            ? "NOW"
            : `${fusionDaysRemaining}d`
          : "LIVE",
      detail:
        fusionDaysRemaining !== null
          ? fusionDaysRemaining <= 0
            ? "Fusion Camp is happening right now! Open the Blueprint and Playlist."
            : `${fusionDaysRemaining} day${fusionDaysRemaining === 1 ? "" : "s"} until Fusion Camp! Check the Blueprint and packing list.`
          : "Explore Fusion Camp themes, throwback photos, and worship playlist.",
      href: "/fusion",
      cta: "Open Fusion",
    },
    {
      key: "canvas",
      label: "Answered",
      value: `${answeredPrayersCount}`,
      detail: `${answeredPrayersCount} answered ${answeredPrayersCount === 1 ? "prayer testimony" : "prayer testimonies"} celebrating God's faithfulness!`,
      href: "/prayer",
      cta: "Read Testimonies",
    },
    {
      key: "exhibit",
      label: "Exhibit",
      value: `${exhibitCount}`,
      detail: `${exhibitCount} ministry ${exhibitCount === 1 ? "moment" : "moments"} captured in The Exhibit gallery.`,
      href: "/fusion/memories",
      cta: "View Gallery",
    },
  ];

  const activeItem = pulseItems.find((i) => i.key === selectedPulse) || pulseItems[0];

  if (isLoading) {
    return (
      <section className="home-pulse-shell" aria-busy="true" aria-label="Loading live ministry pulse">
        <div className="sk-row" style={{ justifyContent: "space-between", marginBottom: "12px" }}>
          <Sk w={155} h={16} />
          <Sk w={52} h={20} className="sk-pill" />
        </div>
        <div className="sk-grid-2" style={{ marginBottom: "12px" }}>
          <Sk w="100%" h={54} style={{ borderRadius: "11px" }} />
          <Sk w="100%" h={54} style={{ borderRadius: "11px" }} />
        </div>
        <Sk w="100%" h={64} style={{ borderRadius: "12px" }} />
      </section>
    );
  }

  return (
    <section className="home-pulse-shell home-anim-in" aria-label="Live Ministry Pulse">
      <div className="home-pulse-header">
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span className="home-live-dot" aria-hidden="true" />
          <h2 className="home-section-title" style={{ margin: 0 }}>
            Live Ministry Pulse
          </h2>
        </div>
        <span className="home-live-badge">LIVE</span>
      </div>

      {/* Interactive Stat Selector Chips */}
      <div className="home-pulse-chips" role="tablist" aria-label="Live ministry statistics">
        {pulseItems.map((item) => {
          const isActive = item.key === selectedPulse;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-active={isActive ? "true" : "false"}
              onClick={() => {
                setSelectedPulse(item.key);
                playPulseSwitch();
              }}
              className="home-pulse-chip"
            >
              <span className="home-pulse-chip-val">{item.value}</span>
              <span className="home-pulse-chip-lbl">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Contextual Live Detail Strip */}
      <div key={activeItem.key} className="home-pulse-detail home-anim-in">
        <p className="home-pulse-detail-text">{activeItem.detail}</p>
        <Link
          href={activeItem.href}
          onClick={(e) => {
            playTap();
            onRequireAuthNavigate(e);
          }}
          className="home-pulse-detail-cta"
        >
          {activeItem.cta}
        </Link>
      </div>

      {/* Live Latest on Canvas Preview */}
      {latestPost && (
        <Link
          href={`/community?scrollTo=${latestPost.id}`}
          onClick={(e) => {
            playTap();
            onRequireAuthNavigate(e);
          }}
          className="home-latest-canvas-card"
        >
          <div className="home-latest-canvas-meta">
            <span className="home-latest-tag">Latest on Canvas</span>
            <span className="home-latest-time">
              {latestPost.createdAt ? formatTimeAgo(latestPost.createdAt) : "Recent"}
            </span>
          </div>
          <p className="home-latest-snippet">
            <strong>{latestPost.authorName}:</strong>{" "}
            {latestPost.content.length > 105
              ? `${latestPost.content.substring(0, 105).trim()}...`
              : latestPost.content}
          </p>
          <div className="home-latest-footer">
            <span>
              {latestPost.reactionsCount}{" "}
              {latestPost.reactionsCount === 1 ? "reaction" : "reactions"}
            </span>
            <span className="home-latest-open">Open Post</span>
          </div>
        </Link>
      )}
    </section>
  );
}
