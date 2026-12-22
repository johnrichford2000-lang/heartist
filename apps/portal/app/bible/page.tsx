/**
 * File: apps/portal/app/bible/page.tsx
 * Purpose: Complete Heartist Bible Reader (Genesis through Revelation, 66 books)
 *          with English and Tagalog translations, Book/Chapter modal picker,
 *          font-size controls, 5-color tap-to-highlight verses synced to Supabase,
 *          My Highlights library tab, shimmer skeletons, and Web Audio SFX.
 * Parent / Consumers: Mounted inside apps/portal/app/layout.tsx at route `/bible`,
 *                     linked from GlobalBottomNav and Member Portal Home Explore Ministry.
 */

"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import HeartistLogo from "@/components/HeartistLogo";
import {
  BIBLE_BOOKS,
  BIBLE_TRANSLATIONS,
  HIGHLIGHT_COLORS,
  BibleTranslationCode,
  HighlightColorKey,
  getBibleBookById,
} from "@/lib/bibleData";
import {
  BibleHighlightMap,
  BibleHighlightRecord,
  fetchUserBibleHighlights,
  saveUserBibleHighlights,
  makeVerseHighlightKey,
} from "@/lib/bibleHighlightsSync";
import { BibleChapterSkeleton } from "@/components/PortalSkeletons";
import { playTap, playChime, playPulseSwitch } from "@/lib/uiSound";

interface VerseItem {
  verse: number;
  text: string;
}

const LAST_BIBLE_STATE_KEY = "heartist_bible_reader_state";

export default function BibleReaderPage() {
  const router = useRouter();
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [userId, setUserId] = useState<string>("");

  // Active reader navigation state (defaults to John 3 NLT)
  const [activeTab, setActiveTab] = useState<"read" | "highlights">("read");
  const [bookId, setBookId] = useState<number>(43);
  const [chapter, setChapter] = useState<number>(3);
  const [translation, setTranslation] = useState<BibleTranslationCode>("NLT");
  const [fontSize, setFontSize] = useState<number>(16);

  // Chapter data and loading states
  const [verses, setVerses] = useState<VerseItem[]>([]);
  const [isChapterLoading, setIsChapterLoading] = useState<boolean>(true);
  const [chapterError, setChapterError] = useState<string>("");
  const [pendingScrollVerse, setPendingScrollVerse] = useState<number | null>(null);

  // Verse selection and 5-color highlights state
  const [selectedVerse, setSelectedVerse] = useState<VerseItem | null>(null);
  const [highlights, setHighlights] = useState<BibleHighlightMap>({});
  const [highlightFilter, setHighlightFilter] = useState<"all" | HighlightColorKey>("all");
  const [copiedKey, setCopiedKey] = useState<string>("");

  // Book & Chapter picker modal state
  const [isPickerOpen, setIsPickerOpen] = useState<boolean>(false);
  const [pickerStep, setPickerStep] = useState<"books" | "chapters">("books");
  const [pickerTestament, setPickerTestament] = useState<"ALL" | "OT" | "NT">("ALL");
  const [pickerSearch, setPickerSearch] = useState<string>("");
  const [pickerBookId, setPickerBookId] = useState<number>(43);

  const fetchAbortRef = useRef<AbortController | null>(null);
  const currentBook = getBibleBookById(bookId) || BIBLE_BOOKS[42];

  // 1. Auth guard, restore last reading position, and sync Supabase highlights
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!localStorage.getItem("isHeartistLoggedIn")) {
      window.location.href = "/login";
      return;
    }
    setIsAuthorized(true);

    // Restore saved reading position & font size
    try {
      const saved = localStorage.getItem(LAST_BIBLE_STATE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.bookId && getBibleBookById(Number(parsed.bookId))) {
          setBookId(Number(parsed.bookId));
          setPickerBookId(Number(parsed.bookId));
        }
        if (parsed.chapter && Number(parsed.chapter) >= 1) {
          setChapter(Number(parsed.chapter));
        }
        if (
          parsed.translation &&
          BIBLE_TRANSLATIONS.some((t) => t.code === parsed.translation)
        ) {
          setTranslation(parsed.translation as BibleTranslationCode);
        }
        if (parsed.fontSize && Number(parsed.fontSize) >= 13 && Number(parsed.fontSize) <= 23) {
          setFontSize(Number(parsed.fontSize));
        }
      }
    } catch {}

    // Load member highlights from Supabase cloud
    try {
      const activeUserStr = localStorage.getItem("activeUser");
      if (activeUserStr) {
        const u = JSON.parse(activeUserStr);
        const uid = String(u.id || u.supabase_id || u.email || u.firstName || "").trim();
        if (uid) {
          setUserId(uid);
          fetchUserBibleHighlights(uid).then((map) => setHighlights(map));
        }
      }
    } catch {}
  }, []);

  // Persist reading state whenever book, chapter, translation, or font size changes
  useEffect(() => {
    if (!isAuthorized || typeof window === "undefined") return;
    try {
      localStorage.setItem(
        LAST_BIBLE_STATE_KEY,
        JSON.stringify({ bookId, chapter, translation, fontSize })
      );
    } catch {}
  }, [isAuthorized, bookId, chapter, translation, fontSize]);

  // 2. Fetch chapter verses from validated /api/bible route
  const loadChapter = async (
    targetBookId: number,
    targetChapter: number,
    targetTrans: BibleTranslationCode
  ) => {
    if (fetchAbortRef.current) {
      fetchAbortRef.current.abort();
    }
    const controller = new AbortController();
    fetchAbortRef.current = controller;

    setIsChapterLoading(true);
    setChapterError("");
    setSelectedVerse(null);

    try {
      const res = await fetch(
        `/api/bible?translation=${encodeURIComponent(targetTrans)}&book=${targetBookId}&chapter=${targetChapter}`,
        { signal: controller.signal }
      );
      const data = await res.json();
      if (!res.ok || !Array.isArray(data.verses)) {
        throw new Error(data.error || "Unable to load this chapter right now.");
      }
      setVerses(data.verses);
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      setChapterError(
        err?.message || "Slow connection detected. Please tap Retry to load this chapter."
      );
      setVerses([]);
    } finally {
      if (!controller.signal.aborted) {
        setIsChapterLoading(false);
      }
    }
  };

  useEffect(() => {
    if (!isAuthorized) return;
    loadChapter(bookId, chapter, translation);
  }, [isAuthorized, bookId, chapter, translation]);

  // Scroll smoothly to a jumped-to highlighted verse once chapter renders
  useEffect(() => {
    if (!isChapterLoading && pendingScrollVerse !== null && verses.length > 0) {
      const targetEl = document.getElementById(`bible-v-${pendingScrollVerse}`);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      const found = verses.find((v) => v.verse === pendingScrollVerse);
      if (found) setSelectedVerse(found);
      setPendingScrollVerse(null);
    }
  }, [isChapterLoading, pendingScrollVerse, verses]);

  // 3. Highlight mutation handler (5 colors or clear, synced to Supabase)
  const applyVerseHighlight = async (
    verseObj: VerseItem,
    color: HighlightColorKey | "clear"
  ) => {
    const key = makeVerseHighlightKey(bookId, chapter, verseObj.verse);
    const updated: BibleHighlightMap = { ...highlights };

    if (color === "clear") {
      delete updated[key];
      playPulseSwitch();
    } else {
      const colorIdx = HIGHLIGHT_COLORS.findIndex((c) => c.key === color);
      playChime(colorIdx >= 0 ? colorIdx : 0);
      updated[key] = {
        key,
        bookId,
        bookName: currentBook.name,
        chapter,
        verse: verseObj.verse,
        text: verseObj.text,
        translation,
        color,
        updatedAt: new Date().toISOString(),
      };
    }

    setHighlights(updated);
    if (userId) {
      await saveUserBibleHighlights(userId, updated);
    }
  };

  const removeSavedHighlight = async (key: string) => {
    playPulseSwitch();
    const updated: BibleHighlightMap = { ...highlights };
    delete updated[key];
    setHighlights(updated);
    if (userId) {
      await saveUserBibleHighlights(userId, updated);
    }
  };

  // Copy formatted verse to clipboard with chime feedback
  const handleCopyVerse = async (
    refBookName: string,
    refChapter: number,
    refVerse: number,
    refText: string,
    refTrans: string
  ) => {
    const formatted = `"${refText}" — ${refBookName} ${refChapter}:${refVerse} (${refTrans})`;
    try {
      await navigator.clipboard.writeText(formatted);
    } catch {}
    playChime(0);
    const key = `${refBookName}-${refChapter}-${refVerse}`;
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 1600);
  };

  // Send highlighted verse to Devotion page
  const handleReflectInDevotion = async (verseObj: VerseItem) => {
    playTap();
    const formatted = `"${verseObj.text}" — ${currentBook.name} ${chapter}:${verseObj.verse} (${translation})`;
    try {
      await navigator.clipboard.writeText(formatted);
    } catch {}
    router.push("/devotion");
  };

  // Previous / Next Chapter navigation across all 66 books
  const hasPrevChapter = !(bookId === 1 && chapter === 1);
  const hasNextChapter = !(bookId === 66 && chapter === currentBook.chapters);

  const goPrevChapter = () => {
    if (!hasPrevChapter) return;
    playTap();
    if (chapter > 1) {
      setChapter(chapter - 1);
    } else {
      const prevBook = getBibleBookById(bookId - 1);
      if (prevBook) {
        setBookId(prevBook.id);
        setChapter(prevBook.chapters);
      }
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goNextChapter = () => {
    if (!hasNextChapter) return;
    playTap();
    if (chapter < currentBook.chapters) {
      setChapter(chapter + 1);
    } else {
      const nextBook = getBibleBookById(bookId + 1);
      if (nextBook) {
        setBookId(nextBook.id);
        setChapter(1);
      }
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Sorted saved highlights list for My Highlights tab
  const allSavedHighlights: BibleHighlightRecord[] = Object.values(highlights).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
  const filteredHighlights =
    highlightFilter === "all"
      ? allSavedHighlights
      : allSavedHighlights.filter((h) => h.color === highlightFilter);

  // Filtered books for Book Picker modal
  const filteredBooks = BIBLE_BOOKS.filter((b) => {
    if (pickerTestament !== "ALL" && b.testament !== pickerTestament) return false;
    if (pickerSearch.trim() && !b.name.toLowerCase().includes(pickerSearch.trim().toLowerCase())) {
      return false;
    }
    return true;
  });
  const pickerSelectedBook = getBibleBookById(pickerBookId) || currentBook;

  const selectedKey = selectedVerse
    ? makeVerseHighlightKey(bookId, chapter, selectedVerse.verse)
    : "";
  const selectedHighlight = selectedKey ? highlights[selectedKey] : undefined;

  if (!isAuthorized) return null;

  return (
    <main className="main-container" style={{ maxWidth: "820px", paddingBottom: "170px" }}>
      {/* Page Header */}
      <header style={{ textAlign: "center", marginBottom: "22px" }}>
        <HeartistLogo className="animated-glow-text" width={36} height={36} />
        <h1
          className="header-title glow-text-yellow"
          style={{
            fontFamily: "var(--font-outfit)",
            fontSize: "2.1rem",
            marginTop: "10px",
            marginBottom: "4px",
            color: "var(--sunflower-yellow)",
          }}
        >
          HOLY BIBLE
        </h1>
        <p className="logo-sub" style={{ margin: 0 }}>
          Genesis to Revelation · Tap any verse to highlight
        </p>
      </header>

      {/* Primary View Tabs: Read Bible vs My Highlights */}
      <div className="bible-tabs-bar" role="tablist" aria-label="Bible sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "read"}
          data-active={activeTab === "read" ? "true" : "false"}
          onClick={() => {
            playPulseSwitch();
            setActiveTab("read");
          }}
          className="bible-tab-btn"
        >
          Read Bible
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "highlights"}
          data-active={activeTab === "highlights" ? "true" : "false"}
          onClick={() => {
            playPulseSwitch();
            setActiveTab("highlights");
            setSelectedVerse(null);
          }}
          className="bible-tab-btn"
        >
          <span>My Highlights</span>
          <span
            style={{
              padding: "1px 7px",
              borderRadius: "999px",
              fontSize: "0.74rem",
              background: "rgba(255,255,255,0.12)",
            }}
          >
            {allSavedHighlights.length}
          </span>
        </button>
      </div>

      {activeTab === "read" ? (
        <>
          {/* Reader Controls Bar: Book/Chapter Picker, Translation Selector, Font Size */}
          <div className="bible-controls-card">
            <div className="bible-controls-left">
              <button
                type="button"
                className="bible-book-trigger"
                onClick={() => {
                  playTap();
                  setPickerBookId(bookId);
                  setPickerStep("books");
                  setPickerSearch("");
                  setIsPickerOpen(true);
                }}
              >
                <span>
                  {currentBook.name} {chapter}
                </span>
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              <select
                aria-label="Select Bible translation"
                value={translation}
                onChange={(e) => {
                  playPulseSwitch();
                  setTranslation(e.target.value as BibleTranslationCode);
                }}
                className="bible-translation-select"
              >
                {BIBLE_TRANSLATIONS.map((t) => (
                  <option key={t.code} value={t.code}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <button
                type="button"
                aria-label="Decrease font size"
                className="bible-font-btn"
                onClick={() => {
                  playPulseSwitch();
                  setFontSize((s) => Math.max(13, s - 1));
                }}
              >
                A-
              </button>
              <button
                type="button"
                aria-label="Increase font size"
                className="bible-font-btn"
                onClick={() => {
                  playPulseSwitch();
                  setFontSize((s) => Math.min(23, s + 1));
                }}
              >
                A+
              </button>
            </div>
          </div>

          {/* Chapter Verses Surface */}
          {isChapterLoading ? (
            <BibleChapterSkeleton />
          ) : chapterError ? (
            <div
              className="bible-reading-card"
              style={{ textAlign: "center", padding: "36px 20px" }}
            >
              <p
                style={{
                  color: "var(--text-muted)",
                  marginBottom: "16px",
                  fontFamily: "var(--font-outfit)",
                }}
              >
                {chapterError}
              </p>
              <button
                type="button"
                onClick={() => {
                  playTap();
                  loadChapter(bookId, chapter, translation);
                }}
                className="home-streak-cta"
                style={{ border: "none", cursor: "pointer" }}
              >
                Retry Loading Chapter
              </button>
            </div>
          ) : (
            <article className="bible-reading-card home-anim-in">
              {/* Top Centered Chapter Header with Left/Right Prev & Next Arrows */}
              <div className="bible-chapter-heading-centered">
                <button
                  type="button"
                  disabled={!hasPrevChapter}
                  onClick={goPrevChapter}
                  aria-label="Previous chapter"
                  className="bible-header-arrow-btn"
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="15 18 9 12 15 6" />
                  </svg>
                </button>

                <div className="bible-chapter-center-meta">
                  <h2 className="bible-chapter-title">
                    {currentBook.name} {chapter}
                  </h2>
                  <span className="bible-chapter-trans">
                    {BIBLE_TRANSLATIONS.find((t) => t.code === translation)?.fullName || translation}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={!hasNextChapter}
                  onClick={goNextChapter}
                  aria-label="Next chapter"
                  className="bible-header-arrow-btn"
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>
              </div>

              <div className="bible-verses-list">
                {verses.map((v) => {
                  const key = makeVerseHighlightKey(bookId, chapter, v.verse);
                  const hl = highlights[key];
                  const isSelected = selectedVerse?.verse === v.verse;
                  const hlClass = hl ? `bible-hl-${hl.color}` : "";

                  return (
                    <div
                      key={v.verse}
                      id={`bible-v-${v.verse}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        playPulseSwitch();
                        setSelectedVerse(isSelected ? null : v);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          playPulseSwitch();
                          setSelectedVerse(isSelected ? null : v);
                        }
                      }}
                      className={`bible-verse-row ${hlClass} ${isSelected ? "is-selected" : ""}`}
                      style={{ fontSize: `${fontSize}px` }}
                    >
                      <span className="bible-verse-num">{v.verse}</span>
                      <span>{v.text}</span>
                    </div>
                  );
                })}
              </div>

              {/* Compact Chapter Counter Footer (Prev/Next arrows live in the top header) */}
              <div
                style={{
                  textAlign: "center",
                  marginTop: "18px",
                  paddingTop: "12px",
                  borderTop: "1px solid rgba(255, 255, 255, 0.08)",
                  fontSize: "0.78rem",
                  color: "var(--text-muted)",
                  fontFamily: "var(--font-outfit)",
                }}
              >
                {currentBook.name} · Chapter {chapter} of {currentBook.chapters}
              </div>
            </article>
          )}
        </>
      ) : (
        /* MY HIGHLIGHTS LIBRARY TAB */
        <section className="bible-reading-card home-anim-in" aria-label="My Highlighted Verses">
          {/* Color Filter Pills */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              flexWrap: "wrap",
              marginBottom: "18px",
            }}
          >
            <button
              type="button"
              className="bible-tab-btn"
              data-active={highlightFilter === "all" ? "true" : "false"}
              onClick={() => {
                playPulseSwitch();
                setHighlightFilter("all");
              }}
              style={{ padding: "6px 13px", fontSize: "0.8rem" }}
            >
              All ({allSavedHighlights.length})
            </button>
            {HIGHLIGHT_COLORS.map((c) => {
              const count = allSavedHighlights.filter((h) => h.color === c.key).length;
              return (
                <button
                  key={c.key}
                  type="button"
                  className="bible-tab-btn"
                  data-active={highlightFilter === c.key ? "true" : "false"}
                  onClick={() => {
                    playPulseSwitch();
                    setHighlightFilter(c.key);
                  }}
                  style={{ padding: "6px 12px", fontSize: "0.8rem" }}
                >
                  <span
                    style={{
                      width: "10px",
                      height: "10px",
                      borderRadius: "50%",
                      background: c.swatch,
                      display: "inline-block",
                    }}
                  />
                  <span>
                    {c.label} ({count})
                  </span>
                </button>
              );
            })}
          </div>

          {filteredHighlights.length === 0 ? (
            <div style={{ textAlign: "center", padding: "36px 16px", color: "var(--text-muted)" }}>
              <p style={{ margin: "0 0 12px", fontFamily: "var(--font-outfit)" }}>
                {allSavedHighlights.length === 0
                  ? "No highlighted verses yet. Tap any verse while reading to save a highlight."
                  : "No highlights in this color yet."}
              </p>
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setActiveTab("read");
                }}
                className="home-streak-cta"
                style={{ border: "none", cursor: "pointer" }}
              >
                Start Reading
              </button>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {filteredHighlights.map((item) => {
                const cKey = `${item.bookName}-${item.chapter}-${item.verse}`;
                return (
                  <div
                    key={item.key}
                    className={`bible-verse-row bible-hl-${item.color}`}
                    style={{ cursor: "default", padding: "14px" }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "8px",
                        flexWrap: "wrap",
                        marginBottom: "6px",
                      }}
                    >
                      <strong
                        style={{
                          fontFamily: "var(--font-outfit)",
                          color: "var(--neon-yellow)",
                          fontSize: "0.9rem",
                        }}
                      >
                        {item.bookName} {item.chapter}:{item.verse} ({item.translation})
                      </strong>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <button
                          type="button"
                          className="bible-font-btn"
                          style={{ padding: "4px 10px", fontSize: "0.75rem" }}
                          onClick={() => {
                            playTap();
                            setBookId(item.bookId);
                            setChapter(item.chapter);
                            setPendingScrollVerse(item.verse);
                            setActiveTab("read");
                          }}
                        >
                          Read
                        </button>
                        <button
                          type="button"
                          className="bible-font-btn"
                          style={{ padding: "4px 10px", fontSize: "0.75rem" }}
                          onClick={() =>
                            handleCopyVerse(
                              item.bookName,
                              item.chapter,
                              item.verse,
                              item.text,
                              item.translation
                            )
                          }
                        >
                          {copiedKey === cKey ? "Copied!" : "Copy"}
                        </button>
                        <button
                          type="button"
                          className="bible-font-btn"
                          style={{
                            padding: "4px 10px",
                            fontSize: "0.75rem",
                            color: "#f87171",
                            borderColor: "rgba(248, 113, 113, 0.35)",
                          }}
                          onClick={() => removeSavedHighlight(item.key)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                    <p style={{ margin: 0, fontSize: "0.95rem", lineHeight: 1.6 }}>{item.text}</p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* FLOATING CONTEXTUAL HIGHLIGHT PALETTE TOOLBAR */}
      {activeTab === "read" && selectedVerse && (
        <div className="bible-floating-bar home-anim-in" role="region" aria-label="Highlight selected verse">
          <div className="bible-floating-row">
            <strong
              style={{
                fontFamily: "var(--font-outfit)",
                fontSize: "0.92rem",
                color: "var(--neon-yellow)",
              }}
            >
              {currentBook.name} {chapter}:{selectedVerse.verse}
            </strong>
            <button
              type="button"
              onClick={() => setSelectedVerse(null)}
              aria-label="Close highlight toolbar"
              style={{
                background: "transparent",
                border: "none",
                color: "var(--text-muted)",
                fontSize: "1.25rem",
                cursor: "pointer",
                lineHeight: 1,
                padding: "2px 6px",
              }}
            >
              &times;
            </button>
          </div>

          <div className="bible-floating-row">
            <div className="bible-swatch-row">
              {HIGHLIGHT_COLORS.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  aria-label={`Highlight in ${c.label}`}
                  title={c.label}
                  data-active={selectedHighlight?.color === c.key ? "true" : "false"}
                  className="bible-swatch-btn"
                  style={{ background: c.swatch }}
                  onClick={() => applyVerseHighlight(selectedVerse, c.key)}
                />
              ))}
              {selectedHighlight && (
                <button
                  type="button"
                  className="bible-font-btn"
                  style={{ padding: "5px 10px", fontSize: "0.76rem" }}
                  onClick={() => applyVerseHighlight(selectedVerse, "clear")}
                >
                  Clear
                </button>
              )}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <button
                type="button"
                className="bible-font-btn"
                style={{ padding: "6px 12px", fontSize: "0.8rem" }}
                onClick={() =>
                  handleCopyVerse(
                    currentBook.name,
                    chapter,
                    selectedVerse.verse,
                    selectedVerse.text,
                    translation
                  )
                }
              >
                {copiedKey === `${currentBook.name}-${chapter}-${selectedVerse.verse}`
                  ? "Copied!"
                  : "Copy"}
              </button>
              <button
                type="button"
                className="home-streak-cta"
                style={{ padding: "6px 13px", fontSize: "0.8rem", border: "none", cursor: "pointer" }}
                onClick={() => handleReflectInDevotion(selectedVerse)}
              >
                Reflect in Devotion
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BOOK & CHAPTER PICKER MODAL (ALL 66 BOOKS: GENESIS TO REVELATION) */}
      {isPickerOpen && (
        <div
          className="bible-picker-backdrop"
          onClick={() => setIsPickerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Select Bible book and chapter"
        >
          <div className="bible-picker-modal home-anim-in" onClick={(e) => e.stopPropagation()}>
            <div className="bible-picker-header">
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                {pickerStep === "chapters" && (
                  <button
                    type="button"
                    className="bible-font-btn"
                    style={{ padding: "4px 10px", fontSize: "0.78rem" }}
                    onClick={() => {
                      playPulseSwitch();
                      setPickerStep("books");
                    }}
                  >
                    Books
                  </button>
                )}
                <h3
                  style={{
                    margin: 0,
                    fontFamily: "var(--font-outfit)",
                    fontSize: "1.08rem",
                    color: "var(--neon-yellow)",
                  }}
                >
                  {pickerStep === "books"
                    ? "Select Book (66 Books)"
                    : `${pickerSelectedBook.name} — Select Chapter`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsPickerOpen(false)}
                aria-label="Close picker"
                style={{
                  background: "transparent",
                  border: "none",
                  color: "var(--text-muted)",
                  fontSize: "1.4rem",
                  cursor: "pointer",
                  lineHeight: 1,
                }}
              >
                &times;
              </button>
            </div>

            <div className="bible-picker-body">
              {pickerStep === "books" ? (
                <>
                  <input
                    type="text"
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                    placeholder="Search book (e.g. Genesis, Psalms, John, Revelation)..."
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: "10px",
                      border: "1px solid rgba(255,255,255,0.16)",
                      background: "rgba(255,255,255,0.05)",
                      color: "var(--neon-white)",
                      fontFamily: "var(--font-outfit)",
                      fontSize: "0.9rem",
                      outline: "none",
                      boxSizing: "border-box",
                    }}
                  />
                  <div style={{ display: "flex", gap: "6px" }}>
                    {(["ALL", "OT", "NT"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        className="bible-tab-btn"
                        data-active={pickerTestament === t ? "true" : "false"}
                        onClick={() => {
                          playPulseSwitch();
                          setPickerTestament(t);
                        }}
                        style={{ padding: "6px 12px", fontSize: "0.78rem" }}
                      >
                        {t === "ALL" ? "All (66)" : t === "OT" ? "Old Testament (39)" : "New Testament (27)"}
                      </button>
                    ))}
                  </div>
                  <div className="bible-book-grid">
                    {filteredBooks.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        data-active={b.id === bookId ? "true" : "false"}
                        className="bible-book-btn"
                        onClick={() => {
                          playPulseSwitch();
                          setPickerBookId(b.id);
                          setPickerStep("chapters");
                        }}
                      >
                        <span>{b.name}</span>
                        <span style={{ fontSize: "0.72rem", opacity: 0.65 }}>{b.chapters}</span>
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="bible-chapter-grid">
                  {Array.from({ length: pickerSelectedBook.chapters }, (_, i) => i + 1).map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      data-active={pickerSelectedBook.id === bookId && ch === chapter ? "true" : "false"}
                      className="bible-chapter-cell"
                      onClick={() => {
                        playTap();
                        setBookId(pickerSelectedBook.id);
                        setChapter(ch);
                        setIsPickerOpen(false);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
