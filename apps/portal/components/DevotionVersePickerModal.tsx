/**
 * File: apps/portal/components/DevotionVersePickerModal.tsx
 * Purpose: Built-in interactive Bible Verse Picker modal and Verse Reader popup for
 *          the Daily Devotion page (`/devotion`), letting members browse all 66 books
 *          (Genesis to Revelation), read full numbered verses live, select single or
 *          range verses (e.g. Genesis 1:1-7), and insert removable verse chips without
 *          leaving their Devotion reflection.
 * Parent / Consumers: Imported and rendered by apps/portal/app/devotion/page.tsx.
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

interface DevotionVersePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertVerse: (attached: DevotionAttachedVerse) => void;
}

/**
 * Built-in Bible modal rendered directly over `/devotion` so members can read full
 * numbered verses and tap to select single verses or ranges (e.g. Genesis 1:1-7).
 */
export function DevotionVersePickerModal({
  isOpen,
  onClose,
  onInsertVerse,
}: DevotionVersePickerModalProps) {
  const [bookId, setBookId] = useState<number>(1);
  const [chapter, setChapter] = useState<number>(1);
  const [translation, setTranslation] = useState<BibleTranslationCode>("NLT");
  const [verses, setVerses] = useState<VerseRow[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");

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

  const handleTapVerse = (verseNum: number) => {
    playPulseSwitch();
    if (rangeStart === null) {
      setRangeStart(verseNum);
      setRangeEnd(verseNum);
      return;
    }
    if (rangeStart === rangeEnd) {
      if (verseNum === rangeStart) {
        // Deselect if tapping the single selected verse again
        setRangeStart(null);
        setRangeEnd(null);
      } else {
        // Extend to range (e.g. tapped 1 then 7 -> selects 1-7)
        setRangeEnd(verseNum);
      }
      return;
    }
    // Reset to a fresh single-verse selection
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
    onClose();
  };

  return (
    <div
      className="bible-picker-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Pick Bible Verse for Devotion"
    >
      <div
        className="bible-picker-modal home-anim-in"
        style={{ maxWidth: "640px", maxHeight: "86vh" }}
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
              Add Supporting Bible Verse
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
            onClick={onClose}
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

        {/* Book, Chapter & Translation Selectors */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "8px",
            padding: "12px 18px",
            borderBottom: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          <select
            aria-label="Select Bible book"
            value={bookId}
            onChange={(e) => {
              playPulseSwitch();
              const nextBookId = Number(e.target.value);
              setBookId(nextBookId);
              setChapter(1);
            }}
            className="bible-translation-select"
            style={{ flex: "1 1 150px" }}
          >
            {BIBLE_BOOKS.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Select chapter"
            value={chapter}
            onChange={(e) => {
              playPulseSwitch();
              setChapter(Number(e.target.value));
            }}
            className="bible-translation-select"
            style={{ width: "110px" }}
          >
            {Array.from({ length: currentBook.chapters }, (_, i) => i + 1).map((ch) => (
              <option key={ch} value={ch}>
                Ch. {ch}
              </option>
            ))}
          </select>

          <select
            aria-label="Select translation"
            value={translation}
            onChange={(e) => {
              playPulseSwitch();
              setTranslation(e.target.value as BibleTranslationCode);
            }}
            className="bible-translation-select"
            style={{ width: "140px" }}
          >
            {BIBLE_TRANSLATIONS.map((t) => (
              <option key={t.code} value={t.code}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        {/* Readable Numbered Verses Scrollable List */}
        <div className="bible-picker-body" style={{ flex: 1 }}>
          {isLoading ? (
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
            <div className="bible-verses-list">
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

/**
 * Clean Read-Verse popup rendered when a member taps any attached verse chip
 * (e.g. `Genesis 1:1-7`) inside the Devotion Composer or Saved Journal History.
 */
export function DevotionVerseReadModal({
  verseRef,
  onClose,
}: {
  verseRef: DevotionAttachedVerse | null;
  onClose: () => void;
}) {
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
          <div className="bible-verses-list">
            {verseRef.verses.map((v) => (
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
        </div>
      </div>
    </div>
  );
}
