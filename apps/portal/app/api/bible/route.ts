/**
 * File: apps/portal/app/api/bible/route.ts
 * Purpose: Validated server-side Next.js Route Handler for fetching full Bible chapters
 *          (Genesis to Revelation) across verified English (bolls.life + bible-api.com fallback)
 *          and Tagalog (bible.helloao.org) translations, with Strong's/HTML sanitization and caching.
 * Parent / Consumers: Called by apps/portal/app/bible/page.tsx via GET /api/bible.
 */

import { NextRequest, NextResponse } from "next/server";
import {
  getBibleBookById,
  getBibleTranslation,
  BibleBookMeta,
  BibleTranslationMeta,
} from "@/lib/bibleData";

interface CleanBibleVerse {
  verse: number;
  text: string;
}

/**
 * Strips Strong's concordance tags (<S>1234</S>), inline HTML markup, and collapses whitespace
 * so every Bible verse renders as safe, crisp plain text.
 */
function sanitizeVerseText(raw: string): string {
  return raw
    .replace(/<S>.*?<\/S>/gi, "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extracts clean plain text from HelloAO's structured verse content array.
 */
function extractHelloAoContent(content: unknown): string {
  if (!Array.isArray(content)) return "";
  const parts: string[] = [];
  for (const node of content) {
    if (typeof node === "string") {
      parts.push(node);
    } else if (node && typeof node === "object") {
      const obj = node as Record<string, unknown>;
      if (typeof obj.text === "string") {
        parts.push(obj.text);
      } else if (obj.lineBreak) {
        parts.push(" ");
      }
    }
  }
  return sanitizeVerseText(parts.join(" "));
}

/**
 * Fetches a chapter from HelloAO Free Use Bible API (Tagalog ASD / ADB).
 */
async function fetchFromHelloAo(
  translation: BibleTranslationMeta,
  book: BibleBookMeta,
  chapter: number
): Promise<CleanBibleVerse[]> {
  const url = `https://bible.helloao.org/api/${encodeURIComponent(translation.providerId)}/${encodeURIComponent(book.usfm)}/${chapter}.json`;
  const res = await fetch(url, { next: { revalidate: 86400 } });
  if (!res.ok) {
    throw new Error(`HelloAO responded with status ${res.status}`);
  }
  const data = await res.json();
  const contentList = data?.chapter?.content;
  if (!Array.isArray(contentList)) return [];

  const verses: CleanBibleVerse[] = [];
  for (const item of contentList) {
    if (item && item.type === "verse" && typeof item.number === "number") {
      const text = extractHelloAoContent(item.content);
      if (text) {
        verses.push({ verse: item.number, text });
      }
    }
  }
  return verses;
}

/**
 * Fetches a chapter from Bolls.life API (English NLT, ESV, NKJV, KJV, AMP, WEB).
 */
async function fetchFromBolls(
  translation: BibleTranslationMeta,
  book: BibleBookMeta,
  chapter: number
): Promise<CleanBibleVerse[]> {
  const url = `https://bolls.life/get-text/${encodeURIComponent(translation.providerId)}/${book.id}/${chapter}/`;
  const res = await fetch(url, { next: { revalidate: 86400 } });
  if (!res.ok) {
    throw new Error(`Bolls API responded with status ${res.status}`);
  }
  const data = await res.json();
  if (!Array.isArray(data)) return [];

  return data
    .filter((v: any) => v && typeof v.verse === "number" && typeof v.text === "string")
    .map((v: any) => ({
      verse: v.verse,
      text: sanitizeVerseText(v.text),
    }))
    .filter((v) => v.text.length > 0);
}

/**
 * Resilient public fallback via bible-api.com (WEB/KJV) if an upstream English endpoint fails.
 */
async function fetchFallbackBibleApi(
  book: BibleBookMeta,
  chapter: number,
  translationCode: string
): Promise<CleanBibleVerse[]> {
  const fallbackTrans = translationCode === "KJV" ? "kjv" : "web";
  const query = encodeURIComponent(`${book.name} ${chapter}`);
  const url = `https://bible-api.com/${query}?translation=${fallbackTrans}`;
  const res = await fetch(url, { next: { revalidate: 86400 } });
  if (!res.ok) return [];
  const data = await res.json();
  if (!Array.isArray(data?.verses)) return [];

  return data.verses
    .filter((v: any) => v && typeof v.verse === "number" && typeof v.text === "string")
    .map((v: any) => ({
      verse: v.verse,
      text: sanitizeVerseText(v.text),
    }))
    .filter((v: CleanBibleVerse) => v.text.length > 0);
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawTrans = (searchParams.get("translation") || "NLT").trim().toUpperCase();
  const rawBook = Number(searchParams.get("book") || "43");
  const rawChapter = Number(searchParams.get("chapter") || "3");

  // Strict allowlist & range validation (Constitution Principle IV)
  const translation = getBibleTranslation(rawTrans);
  if (!translation) {
    return NextResponse.json(
      { error: "Unsupported Bible translation code." },
      { status: 400 }
    );
  }

  const book = Number.isInteger(rawBook) ? getBibleBookById(rawBook) : undefined;
  if (!book) {
    return NextResponse.json(
      { error: "Invalid Bible book ID. Must be an integer between 1 and 66." },
      { status: 400 }
    );
  }

  if (!Number.isInteger(rawChapter) || rawChapter < 1 || rawChapter > book.chapters) {
    return NextResponse.json(
      { error: `Invalid chapter for ${book.name}. Must be between 1 and ${book.chapters}.` },
      { status: 400 }
    );
  }

  try {
    let verses: CleanBibleVerse[] = [];
    let resolvedTranslation = translation.code;

    if (translation.provider === "helloao") {
      verses = await fetchFromHelloAo(translation, book, rawChapter);
    } else {
      try {
        verses = await fetchFromBolls(translation, book, rawChapter);
      } catch {
        verses = [];
      }
      if (verses.length === 0) {
        verses = await fetchFallbackBibleApi(book, rawChapter, translation.code);
        resolvedTranslation = translation.code === "KJV" ? "KJV" : "WEB";
      }
    }

    if (verses.length === 0) {
      return NextResponse.json(
        { error: "Chapter verses are temporarily unavailable. Please try again." },
        { status: 502 }
      );
    }

    return NextResponse.json(
      {
        bookId: book.id,
        bookName: book.name,
        chapter: rawChapter,
        translation: resolvedTranslation,
        translationName: translation.fullName,
        verses,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
        },
      }
    );
  } catch (err) {
    console.error("[BIBLE-API] Failed to load chapter:", err);
    return NextResponse.json(
      { error: "Failed to load Bible chapter. Please check your connection." },
      { status: 502 }
    );
  }
}
