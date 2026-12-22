/**
 * File: apps/portal/components/DevotionVersePickerModal.tsx
 * Purpose: Built-in interactive Bible Verse Picker modal, reusable custom-styled
 *          BibleTranslationDropdown, Read-Verse popup (with live /api/bible fetch
 *          support for shared Canvas verse pills), and marker helpers for Canvas posts.
 * Parent / Consumers: Imported by apps/portal/app/devotion/page.tsx,
 *                     apps/portal/app/community/page.tsx, and apps/portal/app/bible/page.tsx.
 */

"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  BIBLE_BOOKS,
  BIBLE_TRANSLATIONS,
  BibleTranslationCode,
  getBibleBookById,
} from "@/lib/bibleData";
import { DevotionAttachedVerse } from "@/lib/devotionSync";
import { BibleChapterSkeleton } from "@/components/PortalSkeletons";
import { playTap, playChime, playPulseSwitch } from "@/lib/uiSound";

interface VerseRow {
  verse: number;
  text: string;
}

/* =====================================================================
   CANVAS BIBLE VERSE MARKER ENCODER / PARSER
   Allows attaching clickable Bible verse chips to Canvas posts with zero
   database schema changes.
   ===================================================================== */

const CANVAS_VERSE_MARKER_REGEX =
  /\[\[bible:(\d+):(\d+):(\d+)(?:-(\d+))?:([A-Z0-9]+)\|([^\]]+)\]\]/g;

/**
 * Encodes an attached Bible verse selection into a compact parseable marker.
 */
export function encodeBibleVerseMarker(v: DevotionAttachedVerse): string {
  const rangePart =
    v.startVerse === v.endVerse ? `${v.startVerse}` : `${v.startVerse}-${v.endVerse}`;
  return `[[bible:${v.bookId}:${v.chapter}:${rangePart}:${v.translation}|${v.reference}]]`;
}

/**
 * Splits raw Canvas post content into human-readable clean text and structured
 * DevotionAttachedVerse chips that members can tap to read live.
 */
export function parseBibleVerseMarkers(rawText: string): {
  cleanText: string;
  verses: DevotionAttachedVerse[];
} {
  if (!rawText || typeof rawText !== "string") {
    return { cleanText: "", verses: [] };
  }
  const found: DevotionAttachedVerse[] = [];
  const cleanText = rawText
    .replace(
      CANVAS_VERSE_MARKER_REGEX,
      (_match, bIdStr, chStr, startStr, endStr, transStr, refStr) => {
        const bookId = Number(bIdStr);
        const chapter = Number(chStr);
        const startVerse = Number(startStr);
        const endVerse = endStr ? Number(endStr) : startVerse;
        const bookMeta = getBibleBookById(bookId);
        found.push({
          id: `cv-${bookId}-${chapter}-${startVerse}-${endVerse}-${transStr}-${found.length}`,
          bookId,
          bookName: bookMeta?.name || refStr.split(" ")[0] || "Bible",
          chapter,
          startVerse,
          endVerse,
          translation: transStr || "NLT",
          reference: refStr,
          verses: [],
        });
        return "";
      }
    )
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { cleanText, verses: found };
}

/* =====================================================================
   STYLED CUSTOM TRANSLATION DROPDOWN (REUSABLE IN /bible & PICKER MODAL)
   ===================================================================== */

interface BibleTranslationDropdownProps {
  value: BibleTranslationCode;
  onChange: (next: BibleTranslationCode) => void;
  align?: "left" | "right";
}

/**
 * Styled custom dropdown replacing native browser <select> for Bible translations.
 */
export function BibleTranslationDropdown({
  value,
  onChange,
  align = "left",
}: BibleTranslationDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const activeMeta =
    BIBLE_TRANSLATIONS.find((t) => t.code === value) || BIBLE_TRANSLATIONS[0];

  return (
    <div ref={containerRef} className="bible-custom-dd">
      <button
        type="button"
        className="bible-custom-dd-trigger"
        data-open={open ? "true" : "false"}
        onClick={() => {
          playPulseSwitch();
          setOpen((prev) => !prev);
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span>{activeMeta.label}</span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            transform: open ? "rotate(180deg)" : "rotate(0deg)",
            transition: "transform 0.2s ease",
            flexShrink: 0,
          }}
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <div
          className="bible-custom-dd-menu home-anim-in"
          data-align={align}
          role="listbox"
          aria-label="Bible translations"
        >
          {BIBLE_TRANSLATIONS.map((t) => {
            const isSelected = t.code === value;
            return (
              <button
                key={t.code}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-active={isSelected ? "true" : "false"}
                className="bible-custom-dd-item"
                onClick={() => {
                  playPulseSwitch();
                  onChange(t.code);
                  setOpen(false);
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "1px" }}>
                  <span style={{ fontWeight: 800, fontSize: "0.84rem" }}>{t.label}</span>
                  <span style={{ fontSize: "0.72rem", opacity: 0.72 }}>{t.fullName}</span>
                </div>
                {isSelected && (
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* =====================================================================
   BUILT-IN INTERACTIVE BIBLE VERSE PICKER MODAL (CUSTOM STYLED PICKERS)
   ===================================================================== */

interface DevotionVersePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertVerse: (attached: DevotionAttachedVerse) => void;
  title?: string;
}

/**
 * Built-in Bible modal rendered directly over `/devotion` or `/community` with
 * styled Book, Chapter, and Translation custom dropdown panels and full readable verses.
 */
export function DevotionVersePickerModal({
  isOpen,
  onClose,
  onInsertVerse,
  title = "Add Supporting Bible Verse",
}: DevotionVersePickerModalProps) {
  const [bookId, setBookId] = useState<number>(1);
  const [chapter, setChapter] = useState<number>(1);
  const [translation, setTranslation] = useState<BibleTranslationCode>("NLT");
  const [verses, setVerses] = useState<VerseRow[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");

  // Styled sub-panel states (replaces native browser <select>)
  const [activeSubPanel, setActiveSubPanel] = useState<"none" | "books" | "chapters">("none");
  const [bookSearch, setBookSearch] = useState<string>("");
  const [bookTestament, setBookTestament] = useState<"ALL" | "OT" | "NT">("ALL");

  // Range selection state (tap start verse, then tap end verse to select range 1-7)
  const [rangeStart, setRangeStart] = useState<number | null>(null);
  const [rangeEnd, setRangeEnd] = useState<number | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const currentBook = getBibleBookById(bookId) || BIBLE_BOOKS[0];

  // Fetch readable verses whenever modal opens or book/chapter/translation changes
  useEffect(() => {
    if (!isOpen) return;

    const loadVerses = async () => {
      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoading(true);
      setErrorMsg("");
      setRangeStart(null);
      setRangeEnd(null);

      try {
        const res = await fetch(
          `/api/bible?translation=${encodeURIComponent(translation)}&book=${bookId}&chapter=${chapter}`,
          { signal: controller.signal }
        );
        const data = await res.json();
        if (!res.ok || !Array.isArray(data.verses)) {
          throw new Error(data.error || "Unable to load chapter verses.");
        }
        setVerses(data.verses);
      } catch (err: any) {
        if (err?.name === "AbortError") return;
        setErrorMsg(err?.message || "Failed to load Bible verses. Please retry.");
        setVerses([]);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    loadVerses();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [isOpen, bookId, chapter, translation]);

  if (!isOpen) return null;

  const filteredBooks = BIBLE_BOOKS.filter((b) => {
    if (bookTestament !== "ALL" && b.testament !== bookTestament) return false;
    if (bookSearch.trim() && !b.name.toLowerCase().includes(bookSearch.trim().toLowerCase())) {
      return false;
    }
    return true;
  });

  const handleTapVerse = (verseNum: number) => {
    playPulseSwitch();
    if (rangeStart === null) {
      setRangeStart(verseNum);
      setRangeEnd(verseNum);
      return;
    }
    if (rangeStart === rangeEnd) {
      if (verseNum === rangeStart) {
        setRangeStart(null);
        setRangeEnd(null);
      } else {
        setRangeEnd(verseNum);
      }
      return;
    }
    setRangeStart(verseNum);
    setRangeEnd(verseNum);
  };

  const low =
    rangeStart !== null && rangeEnd !== null ? Math.min(rangeStart, rangeEnd) : null;
  const high =
    rangeStart !== null && rangeEnd !== null ? Math.max(rangeStart, rangeEnd) : null;

  const selectedRef =
    low !== null && high !== null
      ? low === high
        ? `${currentBook.name} ${chapter}:${low}`
        : `${currentBook.name} ${chapter}:${low}-${high}`
      : "";

  const handleConfirmInsert = () => {
    if (low === null || high === null) return;
    const pickedVerses = verses.filter((v) => v.verse >= low && v.verse <= high);
    if (pickedVerses.length === 0) return;

    playChime(0);
    onInsertVerse({
      id: `v-${bookId}-${chapter}-${low}-${high}-${Date.now()}`,
      bookId,
      bookName: currentBook.name,
      chapter,
      startVerse: low,
      endVerse: high,
      translation,
      reference: selectedRef,
      verses: pickedVerses,
    });
    setActiveSubPanel("none");
    onClose();
  };

  return (
    <div
      className="bible-picker-backdrop"
      onClick={() => {
        setActiveSubPanel("none");
        onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="bible-picker-modal home-anim-in"
        style={{ maxWidth: "650px", maxHeight: "88vh" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="bible-picker-header">
          <div>
            <h3
              style={{
                margin: 0,
                fontFamily: "var(--font-outfit)",
                fontSize: "1.08rem",
                fontWeight: 800,
                color: "var(--neon-yellow)",
              }}
            >
              {title}
            </h3>
            <p
              style={{
                margin: "2px 0 0",
                fontSize: "0.76rem",
                color: "var(--text-muted)",
                fontFamily: "var(--font-outfit)",
              }}
            >
              Tap a verse (or tap start &amp; end verse, e.g. 1 then 7 for 1-7)
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveSubPanel("none");
              onClose();
            }}
            aria-label="Close verse picker"
            style={{
              background: "transparent",
              border: "none",
              color: "var(--text-muted)",
              fontSize: "1.45rem",
              cursor: "pointer",
              lineHeight: 1,
              padding: "2px 6px",
            }}
          >
            &times;
          </button>
        </div>

        {/* Styled Custom Pill Triggers (Book, Chapter, Translation — Zero Raw <select>) */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "8px",
            padding: "12px 18px",
            borderBottom: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          {/* Styled Book Trigger */}
          <button
            type="button"
            className="bible-custom-dd-trigger"
            data-open={activeSubPanel === "books" ? "true" : "false"}
            style={{ flex: "1 1 150px", justifyContent: "space-between" }}
            onClick={() => {
              playPulseSwitch();
              setActiveSubPanel((prev) => (prev === "books" ? "none" : "books"));
            }}
          >
            <span>{currentBook.name}</span>
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{
                transform: activeSubPanel === "books" ? "rotate(180deg)" : "rotate(0deg)",
                transition: "transform 0.2s ease",
              }}
              aria-hidden="true"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>

          {/* Styled Chapter Trigger */}
          <button
            type="button"
            className="bible-custom-dd-trigger"
            data-open={activeSubPanel === "chapters" ? "true" : "false"}
            style={{ minWidth: "102px", justifyContent: "space-between" }}
            onClick={() => {
              playPulseSwitch();
              setActiveSubPanel((prev) => (prev === "chapters" ? "none" : "chapters"));
            }}
          >
            <span>Ch. {chapter}</span>
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{
                transform: activeSubPanel === "chapters" ? "rotate(180deg)" : "rotate(0deg)",
                transition: "transform 0.2s ease",
              }}
              aria-hidden="true"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>

          {/* Styled Custom Translation Dropdown */}
          <BibleTranslationDropdown
            value={translation}
            align="right"
            onChange={(nextTrans) => {
              setTranslation(nextTrans);
              setActiveSubPanel("none");
            }}
          />
        </div>

        {/* Body Area: Styled Book Panel OR Styled Chapter Grid OR Readable Numbered Verses */}
        <div className="bible-picker-body" style={{ flex: 1 }}>
          {activeSubPanel === "books" ? (
            <div className="home-anim-in" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <input
                type="text"
                value={bookSearch}
                onChange={(e) => setBookSearch(e.target.value)}
                placeholder="Search book (e.g. Genesis, Psalms, John, Revelation)..."
                className="bible-search-input"
              />
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {(["ALL", "OT", "NT"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    className="bible-tab-btn"
                    data-active={bookTestament === t ? "true" : "false"}
                    onClick={() => {
                      playPulseSwitch();
                      setBookTestament(t);
                    }}
                    style={{ padding: "5px 12px", fontSize: "0.78rem" }}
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
                      setBookId(b.id);
                      setChapter(1);
                      setActiveSubPanel("chapters");
                    }}
                  >
                    <span>{b.name}</span>
                    <span style={{ fontSize: "0.72rem", opacity: 0.65 }}>{b.chapters}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : activeSubPanel === "chapters" ? (
            <div className="home-anim-in" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ fontSize: "0.82rem", color: "var(--text-muted)", fontFamily: "var(--font-outfit)" }}>
                Select a chapter in <strong style={{ color: "var(--neon-yellow)" }}>{currentBook.name}</strong>:
              </div>
              <div className="bible-chapter-grid">
                {Array.from({ length: currentBook.chapters }, (_, i) => i + 1).map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    data-active={ch === chapter ? "true" : "false"}
                    className="bible-chapter-cell"
                    onClick={() => {
                      playTap();
                      setChapter(ch);
                      setActiveSubPanel("none");
                    }}
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>
          ) : isLoading ? (
            <BibleChapterSkeleton />
          ) : errorMsg ? (
            <div style={{ textAlign: "center", padding: "28px 16px" }}>
              <p style={{ color: "var(--text-muted)", marginBottom: "12px" }}>{errorMsg}</p>
              <button
                type="button"
                className="home-streak-cta"
                style={{ border: "none", cursor: "pointer" }}
                onClick={() => {
                  playTap();
                  setChapter((c) => c);
                }}
              >
                Retry
              </button>
            </div>
          ) : (
            <div className="bible-verses-list home-anim-in">
              {verses.map((v) => {
                const isInRange = low !== null && high !== null && v.verse >= low && v.verse <= high;
                return (
                  <div
                    key={v.verse}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleTapVerse(v.verse)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleTapVerse(v.verse);
                      }
                    }}
                    className={`bible-verse-row ${isInRange ? "bible-hl-yellow is-selected" : ""}`}
                    style={{ fontSize: "0.94rem", padding: "8px 12px" }}
                  >
                    <span className="bible-verse-num">{v.verse}</span>
                    <span>{v.text}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky Selection Footer */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "10px",
            padding: "12px 18px",
            borderTop: "1px solid rgba(255,255,255,0.1)",
          }}
        >
          <span
            style={{
              fontFamily: "var(--font-outfit)",
              fontSize: "0.86rem",
              fontWeight: 700,
              color: selectedRef ? "var(--neon-yellow)" : "var(--text-muted)",
            }}
          >
            {selectedRef ? `Selected: ${selectedRef} (${translation})` : "Tap any verse above"}
          </span>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {selectedRef && (
              <button
                type="button"
                className="bible-font-btn"
                onClick={() => {
                  playPulseSwitch();
                  setRangeStart(null);
                  setRangeEnd(null);
                }}
              >
                Clear
              </button>
            )}
            <button
              type="button"
              disabled={!selectedRef}
              onClick={handleConfirmInsert}
              className="home-streak-cta"
              style={{
                border: "none",
                cursor: selectedRef ? "pointer" : "not-allowed",
                opacity: selectedRef ? 1 : 0.45,
              }}
            >
              Insert Verse
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   READ-VERSE POPUP MODAL (SUPPORTS PRELOADED & LIVE-FETCHED CANVAS CHIPS)
   ===================================================================== */

/**
 * Clean Read-Verse popup rendered when a member taps any attached verse chip
 * (e.g. `Genesis 1:1-7`) inside Daily Devotion or Canvas posts.
 * Automatically fetches live verses from `/api/bible` when opened from a lightweight Canvas chip.
 */
export function DevotionVerseReadModal({
  verseRef,
  onClose,
}: {
  verseRef: DevotionAttachedVerse | null;
  onClose: () => void;
}) {
  const [loadedVerses, setLoadedVerses] = useState<VerseRow[]>([]);
  const [isFetching, setIsFetching] = useState(false);

  useEffect(() => {
    if (!verseRef) {
      setLoadedVerses([]);
      setIsFetching(false);
      return;
    }

    if (verseRef.verses && verseRef.verses.length > 0) {
      setLoadedVerses(verseRef.verses);
      setIsFetching(false);
      return;
    }

    let cancelled = false;
    setIsFetching(true);
    fetch(
      `/api/bible?translation=${encodeURIComponent(verseRef.translation)}&book=${verseRef.bookId}&chapter=${verseRef.chapter}`
    )
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        const all: VerseRow[] = Array.isArray(data?.verses) ? data.verses : [];
        const sliced = all.filter(
          (v) => v.verse >= verseRef.startVerse && v.verse <= verseRef.endVerse
        );
        setLoadedVerses(sliced);
      })
      .catch(() => {
        if (!cancelled) setLoadedVerses([]);
      })
      .finally(() => {
        if (!cancelled) setIsFetching(false);
      });

    return () => {
      cancelled = true;
    };
  }, [verseRef]);

  if (!verseRef) return null;

  return (
    <div
      className="bible-picker-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Read ${verseRef.reference}`}
    >
      <div
        className="bible-picker-modal home-anim-in"
        style={{ maxWidth: "560px", maxHeight: "78vh" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bible-picker-header">
          <div>
            <h3
              style={{
                margin: 0,
                fontFamily: "var(--font-outfit)",
                fontSize: "1.1rem",
                fontWeight: 900,
                color: "var(--neon-yellow)",
              }}
            >
              {verseRef.reference}
            </h3>
            <span
              style={{
                fontSize: "0.76rem",
                color: "var(--text-muted)",
                fontFamily: "var(--font-outfit)",
              }}
            >
              {verseRef.translation}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close verse popup"
            style={{
              background: "transparent",
              border: "none",
              color: "var(--text-muted)",
              fontSize: "1.45rem",
              cursor: "pointer",
              lineHeight: 1,
            }}
          >
            &times;
          </button>
        </div>

        <div className="bible-picker-body">
          {isFetching ? (
            <BibleChapterSkeleton />
          ) : loadedVerses.length === 0 ? (
            <p style={{ textAlign: "center", color: "var(--text-muted)", padding: "20px 0" }}>
              Unable to load verse preview right now. Please try again.
            </p>
          ) : (
            <div className="bible-verses-list">
              {loadedVerses.map((v) => (
                <div
                  key={v.verse}
                  className="bible-verse-row"
                  style={{ cursor: "default", fontSize: "0.96rem" }}
                >
                  <span className="bible-verse-num">{v.verse}</span>
                  <span>{v.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
