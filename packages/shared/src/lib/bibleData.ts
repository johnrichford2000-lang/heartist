/**
 * File: packages/shared/src/lib/bibleData.ts
 * Purpose: Canonical 66-book Bible catalog (Genesis through Revelation), verified
 *          English and Tagalog translation registry, and 5-color verse highlight palette.
 * Parent / Consumers: Shared workspace module in @heartist/shared consumed by
 *                     apps/portal/app/api/bible/route.ts, apps/portal/app/bible/page.tsx,
 *                     and packages/shared/src/lib/bibleHighlightsSync.ts.
 */

export interface BibleBookMeta {
  /** Standard canonical book number (1 = Genesis .. 66 = Revelation). */
  id: number;
  /** Display book title. */
  name: string;
  /** Standard 3-letter USFM book identifier (used by HelloAO Tagalog API). */
  usfm: string;
  /** Total chapters in this book. */
  chapters: number;
  /** Testament grouping for quick filter tabs. */
  testament: "OT" | "NT";
}

export type BibleTranslationCode =
  | "NLT"
  | "ESV"
  | "NKJV"
  | "KJV"
  | "AMP"
  | "WEB"
  | "ASD"
  | "ADB";

export interface BibleTranslationMeta {
  code: BibleTranslationCode;
  label: string;
  fullName: string;
  language: "English" | "Tagalog";
  provider: "bolls" | "helloao";
  providerId: string;
}

export type HighlightColorKey = "yellow" | "green" | "blue" | "pink" | "purple";

export interface HighlightColorOption {
  key: HighlightColorKey;
  label: string;
  swatch: string;
}

export const HIGHLIGHT_COLORS: HighlightColorOption[] = [
  { key: "yellow", label: "Yellow", swatch: "#facc15" },
  { key: "green", label: "Green", swatch: "#22c55e" },
  { key: "blue", label: "Blue", swatch: "#38bdf8" },
  { key: "pink", label: "Pink", swatch: "#f472b6" },
  { key: "purple", label: "Purple", swatch: "#c084fc" },
];

export const BIBLE_TRANSLATIONS: BibleTranslationMeta[] = [
  {
    code: "NLT",
    label: "NLT",
    fullName: "New Living Translation",
    language: "English",
    provider: "bolls",
    providerId: "NLT",
  },
  {
    code: "ESV",
    label: "ESV",
    fullName: "English Standard Version",
    language: "English",
    provider: "bolls",
    providerId: "ESV",
  },
  {
    code: "NKJV",
    label: "NKJV",
    fullName: "New King James Version",
    language: "English",
    provider: "bolls",
    providerId: "NKJV",
  },
  {
    code: "KJV",
    label: "KJV",
    fullName: "King James Version",
    language: "English",
    provider: "bolls",
    providerId: "KJV",
  },
  {
    code: "AMP",
    label: "AMP",
    fullName: "Amplified Bible",
    language: "English",
    provider: "bolls",
    providerId: "AMP",
  },
  {
    code: "WEB",
    label: "WEB",
    fullName: "World English Bible",
    language: "English",
    provider: "bolls",
    providerId: "WEB",
  },
  {
    code: "ASD",
    label: "Tagalog (ASD)",
    fullName: "Ang Salita ng Diyos",
    language: "Tagalog",
    provider: "helloao",
    providerId: "tgl_bib",
  },
  {
    code: "ADB",
    label: "Tagalog (ADB)",
    fullName: "Ang Dating Biblia",
    language: "Tagalog",
    provider: "helloao",
    providerId: "tgl_wp",
  },
];

export const BIBLE_BOOKS: BibleBookMeta[] = [
  // Old Testament (39 books)
  { id: 1, name: "Genesis", usfm: "GEN", chapters: 50, testament: "OT" },
  { id: 2, name: "Exodus", usfm: "EXO", chapters: 40, testament: "OT" },
  { id: 3, name: "Leviticus", usfm: "LEV", chapters: 27, testament: "OT" },
  { id: 4, name: "Numbers", usfm: "NUM", chapters: 36, testament: "OT" },
  { id: 5, name: "Deuteronomy", usfm: "DEU", chapters: 34, testament: "OT" },
  { id: 6, name: "Joshua", usfm: "JOS", chapters: 24, testament: "OT" },
  { id: 7, name: "Judges", usfm: "JDG", chapters: 21, testament: "OT" },
  { id: 8, name: "Ruth", usfm: "RUT", chapters: 4, testament: "OT" },
  { id: 9, name: "1 Samuel", usfm: "1SA", chapters: 31, testament: "OT" },
  { id: 10, name: "2 Samuel", usfm: "2SA", chapters: 24, testament: "OT" },
  { id: 11, name: "1 Kings", usfm: "1KI", chapters: 22, testament: "OT" },
  { id: 12, name: "2 Kings", usfm: "2KI", chapters: 25, testament: "OT" },
  { id: 13, name: "1 Chronicles", usfm: "1CH", chapters: 29, testament: "OT" },
  { id: 14, name: "2 Chronicles", usfm: "2CH", chapters: 36, testament: "OT" },
  { id: 15, name: "Ezra", usfm: "EZR", chapters: 10, testament: "OT" },
  { id: 16, name: "Nehemiah", usfm: "NEH", chapters: 13, testament: "OT" },
  { id: 17, name: "Esther", usfm: "EST", chapters: 10, testament: "OT" },
  { id: 18, name: "Job", usfm: "JOB", chapters: 42, testament: "OT" },
  { id: 19, name: "Psalms", usfm: "PSA", chapters: 150, testament: "OT" },
  { id: 20, name: "Proverbs", usfm: "PRO", chapters: 31, testament: "OT" },
  { id: 21, name: "Ecclesiastes", usfm: "ECC", chapters: 12, testament: "OT" },
  { id: 22, name: "Song of Solomon", usfm: "SNG", chapters: 8, testament: "OT" },
  { id: 23, name: "Isaiah", usfm: "ISA", chapters: 66, testament: "OT" },
  { id: 24, name: "Jeremiah", usfm: "JER", chapters: 52, testament: "OT" },
  { id: 25, name: "Lamentations", usfm: "LAM", chapters: 5, testament: "OT" },
  { id: 26, name: "Ezekiel", usfm: "EZK", chapters: 48, testament: "OT" },
  { id: 27, name: "Daniel", usfm: "DAN", chapters: 12, testament: "OT" },
  { id: 28, name: "Hosea", usfm: "HOS", chapters: 14, testament: "OT" },
  { id: 29, name: "Joel", usfm: "JOL", chapters: 3, testament: "OT" },
  { id: 30, name: "Amos", usfm: "AMO", chapters: 9, testament: "OT" },
  { id: 31, name: "Obadiah", usfm: "OBA", chapters: 1, testament: "OT" },
  { id: 32, name: "Jonah", usfm: "JON", chapters: 4, testament: "OT" },
  { id: 33, name: "Micah", usfm: "MIC", chapters: 7, testament: "OT" },
  { id: 34, name: "Nahum", usfm: "NAM", chapters: 3, testament: "OT" },
  { id: 35, name: "Habakkuk", usfm: "HAB", chapters: 3, testament: "OT" },
  { id: 36, name: "Zephaniah", usfm: "ZEP", chapters: 3, testament: "OT" },
  { id: 37, name: "Haggai", usfm: "HAG", chapters: 2, testament: "OT" },
  { id: 38, name: "Zechariah", usfm: "ZEC", chapters: 14, testament: "OT" },
  { id: 39, name: "Malachi", usfm: "MAL", chapters: 4, testament: "OT" },

  // New Testament (27 books)
  { id: 40, name: "Matthew", usfm: "MAT", chapters: 28, testament: "NT" },
  { id: 41, name: "Mark", usfm: "MRK", chapters: 16, testament: "NT" },
  { id: 42, name: "Luke", usfm: "LUK", chapters: 24, testament: "NT" },
  { id: 43, name: "John", usfm: "JHN", chapters: 21, testament: "NT" },
  { id: 44, name: "Acts", usfm: "ACT", chapters: 28, testament: "NT" },
  { id: 45, name: "Romans", usfm: "ROM", chapters: 16, testament: "NT" },
  { id: 46, name: "1 Corinthians", usfm: "1CO", chapters: 16, testament: "NT" },
  { id: 47, name: "2 Corinthians", usfm: "2CO", chapters: 13, testament: "NT" },
  { id: 48, name: "Galatians", usfm: "GAL", chapters: 6, testament: "NT" },
  { id: 49, name: "Ephesians", usfm: "EPH", chapters: 6, testament: "NT" },
  { id: 50, name: "Philippians", usfm: "PHP", chapters: 4, testament: "NT" },
  { id: 51, name: "Colossians", usfm: "COL", chapters: 4, testament: "NT" },
  { id: 52, name: "1 Thessalonians", usfm: "1TH", chapters: 5, testament: "NT" },
  { id: 53, name: "2 Thessalonians", usfm: "2TH", chapters: 3, testament: "NT" },
  { id: 54, name: "1 Timothy", usfm: "1TI", chapters: 6, testament: "NT" },
  { id: 55, name: "2 Timothy", usfm: "2TI", chapters: 4, testament: "NT" },
  { id: 56, name: "Titus", usfm: "TIT", chapters: 3, testament: "NT" },
  { id: 57, name: "Philemon", usfm: "PHM", chapters: 1, testament: "NT" },
  { id: 58, name: "Hebrews", usfm: "HEB", chapters: 13, testament: "NT" },
  { id: 59, name: "James", usfm: "JAS", chapters: 5, testament: "NT" },
  { id: 60, name: "1 Peter", usfm: "1PE", chapters: 5, testament: "NT" },
  { id: 61, name: "2 Peter", usfm: "2PE", chapters: 3, testament: "NT" },
  { id: 62, name: "1 John", usfm: "1JN", chapters: 5, testament: "NT" },
  { id: 63, name: "2 John", usfm: "2JN", chapters: 1, testament: "NT" },
  { id: 64, name: "3 John", usfm: "3JN", chapters: 1, testament: "NT" },
  { id: 65, name: "Jude", usfm: "JUD", chapters: 1, testament: "NT" },
  { id: 66, name: "Revelation", usfm: "REV", chapters: 22, testament: "NT" },
];

/**
 * Looks up a canonical Bible book by its numeric ID (1..66).
 */
export function getBibleBookById(bookId: number): BibleBookMeta | undefined {
  return BIBLE_BOOKS.find((b) => b.id === bookId);
}

/**
 * Looks up a translation entry by its validated translation code.
 */
export function getBibleTranslation(code: string): BibleTranslationMeta | undefined {
  return BIBLE_TRANSLATIONS.find((t) => t.code === code.toUpperCase());
}
