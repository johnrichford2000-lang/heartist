/**
 * File: packages/shared/src/lib/bibleHighlightsSync.ts
 * Purpose: Per-member Supabase cloud persistence and localStorage mirror for
 *          5-color Bible verse highlights (deterministic keying by book:chapter:verse).
 * Parent / Consumers: Shared workspace module in @heartist/shared consumed by
 *                     apps/portal/app/bible/page.tsx.
 */

import { supabase } from "./supabase";
import { HighlightColorKey } from "./bibleData";

export interface BibleHighlightRecord {
  /** Deterministic unique key: `${bookId}:${chapter}:${verse}`. */
  key: string;
  bookId: number;
  bookName: string;
  chapter: number;
  verse: number;
  text: string;
  translation: string;
  color: HighlightColorKey;
  updatedAt: string;
}

export type BibleHighlightMap = Record<string, BibleHighlightRecord>;

const HIGHLIGHT_SETTING_PREFIX = "user_bible_highlights_";

/**
 * Generates a deterministic idempotent highlight key for a specific verse.
 */
export function makeVerseHighlightKey(
  bookId: number,
  chapter: number,
  verse: number
): string {
  return `${bookId}:${chapter}:${verse}`;
}

/**
 * Reads cached highlights from localStorage for instant initial render.
 */
export function readLocalBibleHighlights(userId: string): BibleHighlightMap {
  if (typeof window === "undefined" || !userId) return {};
  try {
    const raw = window.localStorage.getItem(`${HIGHLIGHT_SETTING_PREFIX}${userId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as BibleHighlightMap) : {};
  } catch {
    return {};
  }
}

/**
 * Fetches all saved Bible highlights for a member from Supabase system_settings,
 * falling back cleanly to localStorage when offline.
 */
export async function fetchUserBibleHighlights(
  userId: string
): Promise<BibleHighlightMap> {
  if (!userId) return {};
  const localFallback = readLocalBibleHighlights(userId);

  try {
    const { data, error } = await supabase
      .from("system_settings")
      .select("value")
      .eq("id", `${HIGHLIGHT_SETTING_PREFIX}${userId}`)
      .maybeSingle();

    if (!error && data?.value && typeof data.value === "object") {
      const remoteMap = data.value as BibleHighlightMap;
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(
            `${HIGHLIGHT_SETTING_PREFIX}${userId}`,
            JSON.stringify(remoteMap)
          );
        } catch {}
      }
      return remoteMap;
    }
  } catch (err) {
    console.error("[BIBLE-HIGHLIGHTS] Failed to fetch from Supabase:", err);
  }

  return localFallback;
}

/**
 * Saves the member's Bible highlights map both locally and to Supabase system_settings.
 */
export async function saveUserBibleHighlights(
  userId: string,
  highlights: BibleHighlightMap
): Promise<boolean> {
  if (!userId) return false;

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        `${HIGHLIGHT_SETTING_PREFIX}${userId}`,
        JSON.stringify(highlights)
      );
    } catch {}
  }

  try {
    const { error } = await supabase.from("system_settings").upsert({
      id: `${HIGHLIGHT_SETTING_PREFIX}${userId}`,
      value: highlights,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      console.error("[BIBLE-HIGHLIGHTS] Supabase save failed:", error);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[BIBLE-HIGHLIGHTS] Network error saving highlights:", err);
    return false;
  }
}
