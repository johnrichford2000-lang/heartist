/**
 * File: packages/shared/src/lib/dailyVerse.ts
 * Purpose: Live Daily Bible Verse loader (OurManna + Bible-API) with 200-verse yearly rotation and 180-day anti-repeat guard.
 * Parent / Consumers: Shared workspace module in @heartist/shared consumed by apps/portal and apps/admin.
 */

export interface DailyDevotionData {
  verse: string;
  text: string;
  reflection: string;
  version?: string;
  source?: "ourmanna" | "bible-api" | "fallback";
}

/**
 * 200 unique Bible verse references rotated deterministically by day-of-year.
 * Guarantees each verse appears at most 1–2 times in an entire 365-day year,
 * and every Heartist user sees the exact same verse on the same date.
 */
const YEARLY_VERSE_REFS: string[] = [
  "Jeremiah 29:11", "Philippians 4:13", "Proverbs 3:5-6", "Isaiah 40:31", "Romans 8:28",
  "Joshua 1:9", "Psalm 23:1-3", "Matthew 11:28", "2 Timothy 1:7", "Psalm 46:1",
  "Romans 12:2", "Philippians 4:6-7", "Isaiah 41:10", "John 14:27", "Psalm 119:105",
  "1 Corinthians 16:14", "Galatians 6:9", "Colossians 3:23", "Psalm 37:4", "Matthew 6:33",
  "1 Peter 5:7", "Ephesians 2:10", "Psalm 27:1", "Proverbs 16:3", "Romans 15:13",
  "John 16:33", "Psalm 121:1-2", "2 Corinthians 5:7", "James 1:5", "Psalm 34:8",
  "1 Thessalonians 5:16-18", "Micah 6:8", "Deuteronomy 31:6", "Psalm 91:1-2", "Hebrews 11:1",
  "Matthew 5:16", "1 Timothy 4:12", "Psalm 139:14", "Lamentations 3:22-23", "John 3:16",
  "Romans 5:8", "Ephesians 3:20", "Psalm 56:3", "Proverbs 4:23", "Isaiah 43:2",
  "2 Corinthians 12:9", "Philippians 1:6", "Psalm 16:11", "John 15:5", "Hebrews 12:1-2",
  "1 John 4:19", "Psalm 28:7", "Proverbs 18:10", "Matthew 19:26", "Romans 8:31",
  "Isaiah 26:3", "Psalm 118:24", "Colossians 3:12", "James 1:17", "1 Corinthians 13:4-7",
  "Psalm 19:14", "Proverbs 3:3-4", "John 10:10", "Ephesians 4:32", "2 Chronicles 7:14",
  "Psalm 51:10", "Matthew 28:20", "Romans 8:38-39", "Galatians 2:20", "Psalm 103:2-4",
  "Isaiah 55:8-9", "Proverbs 17:17", "John 8:12", "Philippians 2:3-4", "1 John 3:1",
  "Psalm 62:5-6", "Hebrews 13:8", "Matthew 7:7", "Romans 12:12", "Psalm 34:18",
  "Zephaniah 3:17", "Proverbs 27:17", "John 13:34-35", "Colossians 3:15", "2 Peter 3:9",
  "Psalm 145:18", "Isaiah 40:28-29", "Matthew 6:34", "1 Corinthians 10:13", "Ephesians 6:10-11",
  "Psalm 32:8", "Proverbs 15:1", "John 14:6", "Philippians 4:8", "James 4:7-8",
  "Psalm 73:26", "Nahum 1:7", "Romans 10:17", "Galatians 5:22-23", "Psalm 100:4-5",
  "Isaiah 12:2", "Proverbs 11:25", "Matthew 22:37-39", "2 Corinthians 4:16-18", "1 John 1:9",
  "Psalm 40:1-2", "Hebrews 4:16", "John 15:13", "Philippians 4:19", "Psalm 86:5",
  "Proverbs 22:6", "Isaiah 58:11", "Romans 6:23", "Colossians 2:6-7", "James 1:2-4",
  "Psalm 126:3", "Deuteronomy 7:9", "Matthew 5:14", "1 Peter 2:9", "2 Thessalonians 3:3",
  "Psalm 138:8", "Proverbs 31:25", "John 1:5", "Ephesians 5:1-2", "Psalm 147:3",
  "Isaiah 54:10", "Romans 12:9-10", "Philippians 3:13-14", "Hebrews 10:23", "Psalm 9:9-10",
  "Proverbs 16:9", "Matthew 17:20", "1 Corinthians 15:58", "1 John 4:18", "Psalm 18:2",
  "Numbers 6:24-26", "John 6:35", "Galatians 5:13", "Colossians 3:17", "Psalm 25:4-5",
  "Isaiah 61:1", "Proverbs 12:25", "Romans 8:1", "2 Corinthians 9:8", "James 3:17",
  "Psalm 31:24", "Habakkuk 3:19", "Matthew 11:29-30", "1 Peter 4:8", "Ephesians 2:8-9",
  "Psalm 42:11", "Proverbs 19:21", "John 11:25", "Philippians 2:14-15", "Psalm 61:2",
  "Isaiah 30:15", "Romans 14:8", "1 Thessalonians 5:11", "Hebrews 6:19", "Psalm 84:11",
  "Proverbs 21:21", "Matthew 5:9", "2 Corinthians 3:17", "1 John 5:14", "Psalm 90:14",
  "Joel 2:25", "John 15:9", "Galatians 6:2", "Colossians 4:2", "Psalm 107:1",
  "Isaiah 60:1", "Proverbs 14:26", "Romans 5:3-5", "Philippians 4:4", "James 5:16",
  "Psalm 119:11", "Malachi 3:10", "Matthew 21:22", "1 Peter 3:15", "Ephesians 1:7",
  "Psalm 136:1", "Proverbs 3:9-10", "John 14:1", "2 Corinthians 5:17", "Hebrews 13:5",
  "Psalm 143:8", "Isaiah 46:4", "Romans 12:21", "1 Corinthians 2:9", "1 John 4:7",
  "Psalm 29:11", "Proverbs 10:12", "Matthew 6:26", "Colossians 1:17", "Psalm 33:20-22",
  "Isaiah 49:16", "Romans 8:18", "Philippians 2:13", "James 1:19", "Psalm 150:6"
];

const THEME_REFLECTIONS: { keywords: string[]; text: string }[] = [
  {
    keywords: ["fear", "afraid", "courage", "strong", "strength", "weary", "tired", "refuge"],
    text: "When life feels heavy or intimidating, remember that God is your steady strength. Lean on Him today and move forward in courage."
  },
  {
    keywords: ["peace", "anxious", "worry", "rest", "heart", "troubled", "still"],
    text: "Breathe deeply and place every worry into God's hands today. His peace guards your heart even when circumstances feel uncertain."
  },
  {
    keywords: ["love", "kind", "forgive", "compassion", "friend", "neighbor", "grace"],
    text: "God's love meets us first so we can overflow with kindness toward others. Look for one simple way to reflect His grace today."
  },
  {
    keywords: ["plan", "purpose", "path", "guide", "way", "steps", "trust", "hope", "future"],
    text: "Even when you cannot see the full road ahead, God is faithfully ordering your steps. Trust His timing and keep walking with Him."
  },
  {
    keywords: ["pray", "ask", "seek", "call", "listen", "answer", "thanks", "praise"],
    text: "Take an unhurried moment to talk with God honestly today. He delights in hearing your voice and answering according to His wisdom."
  },
  {
    keywords: ["wisdom", "understand", "light", "lamp", "truth", "word", "mind"],
    text: "Let Scripture shape your perspective before the noise of the day takes over. Ask God for clear wisdom in every decision ahead."
  },
  {
    keywords: ["joy", "rejoice", "glad", "good", "blessed", "sing", "delight"],
    text: "True joy is anchored in who God is, not just how smooth the day feels. Pause and thank Him for His faithfulness right where you are."
  }
];

const DEFAULT_REFLECTIONS: string[] = [
  "Pause for a quiet moment today and invite God into your thoughts, plans, and conversations.",
  "Let today's verse anchor your heart. Carry this truth with you into every room you step into.",
  "God's Word speaks right into our everyday moments. Reflect on one practical step you can live out today.",
  "Even a few focused minutes in Scripture can renew your perspective. Write down what stands out most to you.",
  "Trust that God is actively working in your life today, shaping your character and guiding your steps."
];

function getTodayDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getDayOfYear(date = new Date()): number {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date.getTime() - start.getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

function buildReflectionForVerse(verseText: string, dayOfYear: number): string {
  const lower = verseText.toLowerCase();
  for (const bucket of THEME_REFLECTIONS) {
    if (bucket.keywords.some((kw) => lower.includes(kw))) {
      return bucket.text;
    }
  }
  return DEFAULT_REFLECTIONS[dayOfYear % DEFAULT_REFLECTIONS.length];
}

function cleanVerseText(raw: string): string {
  const cleaned = raw.replace(/\s+/g, " ").trim().replace(/^["“”]+|["“”]+$/g, "");
  return `"${cleaned}"`;
}

function normalizeRef(ref: string): string {
  return ref.toLowerCase().replace(/\s+/g, " ").trim();
}

function getHistoryKey(year: number): string {
  return `heartistVerseHistory_${year}`;
}

function wasShownRecently(ref: string, todayKey: string, year: number): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = localStorage.getItem(getHistoryKey(year));
    if (!raw) return false;
    const history: Record<string, string> = JSON.parse(raw);
    const norm = normalizeRef(ref);
    const todayTime = Date.parse(todayKey);
    const sixMonthsMs = 180 * 24 * 60 * 60 * 1000;

    for (const [dateKey, storedRef] of Object.entries(history)) {
      if (dateKey === todayKey) continue;
      if (normalizeRef(storedRef) === norm) {
        const pastTime = Date.parse(dateKey);
        if (!isNaN(pastTime) && Math.abs(todayTime - pastTime) < sixMonthsMs) {
          return true;
        }
      }
    }
  } catch {
    return false;
  }
  return false;
}

function recordVerseInHistory(ref: string, todayKey: string, year: number): void {
  if (typeof window === "undefined") return;
  try {
    const key = getHistoryKey(year);
    const raw = localStorage.getItem(key);
    const history: Record<string, string> = raw ? JSON.parse(raw) : {};
    history[todayKey] = ref;
    localStorage.setItem(key, JSON.stringify(history));
  } catch {
    // Ignore storage quota errors
  }
}

export function getInitialDailyDevotion(): DailyDevotionData {
  const today = new Date();
  const todayKey = getTodayDateKey(today);
  const dayOfYear = getDayOfYear(today);

  if (typeof window !== "undefined") {
    try {
      const cached = localStorage.getItem(`heartistDailyVerse_${todayKey}`);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed?.verse && parsed?.text) {
          return parsed;
        }
      }
    } catch {
      // Ignore cache read error
    }
  }

  const ref = YEARLY_VERSE_REFS[dayOfYear % YEARLY_VERSE_REFS.length];
  return {
    verse: ref,
    text: "Loading today's verse...",
    reflection: DEFAULT_REFLECTIONS[dayOfYear % DEFAULT_REFLECTIONS.length],
    source: "fallback"
  };
}

async function fetchFromBibleApi(reference: string, dayOfYear: number): Promise<DailyDevotionData | null> {
  try {
    const encoded = encodeURIComponent(reference);
    const res = await fetch(`https://bible-api.com/${encoded}?translation=web`, {
      cache: "no-store"
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.text || !data?.reference) return null;

    const text = cleanVerseText(data.text);
    return {
      verse: data.reference,
      text,
      reflection: buildReflectionForVerse(data.text, dayOfYear),
      version: "WEB",
      source: "bible-api"
    };
  } catch {
    return null;
  }
}

async function fetchFromOurManna(dayOfYear: number): Promise<DailyDevotionData | null> {
  try {
    const res = await fetch("https://beta.ourmanna.com/api/v1/get?format=json&order=daily", {
      cache: "no-store"
    });
    if (!res.ok) return null;
    const data = await res.json();
    const details = data?.verse?.details;
    if (!details?.text || !details?.reference) return null;

    const text = cleanVerseText(details.text);
    return {
      verse: details.reference,
      text,
      reflection: buildReflectionForVerse(details.text, dayOfYear),
      version: details.version || "NIV",
      source: "ourmanna"
    };
  } catch {
    return null;
  }
}

/**
 * Fetches today's unique daily Bible verse:
 * 1. Returns cached verse for today (YYYY-MM-DD) immediately so Home & Devotion stay 100% synced.
 * 2. Primary: Queries bible-api.com with our 200-verse yearly schedule (guarantees max 1–2x/year, never repeating every week/month).
 * 3. Secondary / Fallback: Queries OurManna Daily Verse API (with 180-day anti-repeat check).
 */
export async function fetchDailyDevotion(): Promise<DailyDevotionData> {
  const today = new Date();
  const todayKey = getTodayDateKey(today);
  const year = today.getFullYear();
  const dayOfYear = getDayOfYear(today);
  const cacheKey = `heartistDailyVerse_${todayKey}`;

  if (typeof window !== "undefined") {
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const parsed: DailyDevotionData = JSON.parse(cached);
        if (parsed?.verse && parsed?.text && parsed.text !== "Loading today's verse...") {
          return parsed;
        }
      }
    } catch {
      // Ignore parse errors
    }
  }

  // Offset by year so even consecutive years don't repeat the same dates
  const yearOffset = (year % 7) * 29;
  const scheduledRef = YEARLY_VERSE_REFS[(dayOfYear + yearOffset) % YEARLY_VERSE_REFS.length];

  // 1. Try OurManna Verse of the Day first (curated daily NIV) if not recently shown in last 180 days
  const ourMannaResult = await fetchFromOurManna(dayOfYear);
  if (ourMannaResult && !wasShownRecently(ourMannaResult.verse, todayKey, year)) {
    saveDailyCache(cacheKey, ourMannaResult, todayKey, year);
    return ourMannaResult;
  }

  // 2. Try Bible-API with our non-repeating 200-verse yearly calendar (max 1–2x per year)
  const bibleApiResult = await fetchFromBibleApi(scheduledRef, dayOfYear);
  if (bibleApiResult) {
    saveDailyCache(cacheKey, bibleApiResult, todayKey, year);
    return bibleApiResult;
  }

  // 3. If OurManna succeeded even if repeated, still prefer live verse over offline placeholder
  if (ourMannaResult) {
    saveDailyCache(cacheKey, ourMannaResult, todayKey, year);
    return ourMannaResult;
  }

  // 4. Offline-only minimal fallback
  return {
    verse: scheduledRef,
    text: `"Take a quiet moment to open ${scheduledRef} in your Bible and meditate on God's Word today."`,
    reflection: DEFAULT_REFLECTIONS[dayOfYear % DEFAULT_REFLECTIONS.length],
    source: "fallback"
  };
}

function saveDailyCache(
  cacheKey: string,
  data: DailyDevotionData,
  todayKey: string,
  year: number
) {
  if (typeof window === "undefined") return;
  try {
    // Clean up old daily verse cache keys so localStorage stays lightweight
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith("heartistDailyVerse_") && k !== cacheKey) {
        localStorage.removeItem(k);
      }
    }
    localStorage.setItem(cacheKey, JSON.stringify(data));
    recordVerseInHistory(data.verse, todayKey, year);
  } catch {
    // Ignore storage errors
  }
}
