/**
 * File: packages/shared/src/lib/uiSound.ts
 * Purpose: Zero-dependency Web Audio API synthesizer for pleasant, subtle Member Portal
 *          UI sound effects (button tap, IG heart burst chime, mood/verse sparkle, and
 *          pulse/carousel pluck) with persisted mute/unmute preference.
 * Parent / Consumers: Shared workspace module in @heartist/shared resolved via `@/lib/uiSound`,
 *                     consumed by apps/portal/components/MainInteractiveWidgets.tsx
 *                     and apps/portal/app/page.tsx.
 */

const SFX_MUTE_STORAGE_KEY = "heartist_sfx_muted";

let sharedAudioContext: AudioContext | null = null;

/**
 * Checks whether the member has muted UI sound effects in localStorage.
 */
export function isSfxMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SFX_MUTE_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

/**
 * Persists the member's UI sound effect mute preference to localStorage.
 */
export function setSfxMuted(muted: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SFX_MUTE_STORAGE_KEY, muted ? "true" : "false");
  } catch {
    // Ignore storage quota or privacy-mode errors cleanly.
  }
}

/**
 * Lazily initializes and resumes a singleton Web Audio API AudioContext on user gesture.
 * Returns null safely in SSR or browsers without Web Audio support.
 */
function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined" || isSfxMuted()) return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioContext) {
      sharedAudioContext = new AudioCtx();
    }
    if (sharedAudioContext.state === "suspended") {
      sharedAudioContext.resume().catch(() => {});
    }
    return sharedAudioContext;
  } catch {
    return null;
  }
}

/**
 * Plays a single gently enveloped oscillator tone at a scheduled start offset.
 */
function playTone(
  ctx: AudioContext,
  frequency: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain: number,
  type: OscillatorType = "sine",
  endFrequency?: number
): void {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);
  if (endFrequency !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFrequency), now + durationSec);
  }

  // Soft attack and exponential decay prevent harsh speaker clicks
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

/**
 * Soft tactile click/pop sound for primary buttons (Write Devotion, View Journal,
 * Restore / Write, Write Reflection, and module navigation triggers).
 */
export function playTap(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 520, 0, 0.065, 0.07, "triangle", 760);
  playTone(ctx, 1040, 0.01, 0.045, 0.03, "sine");
}

/**
 * Uplifting warm major-triad sparkle sound for the Instagram-style Heart ("Amen")
 * burst and "Keep in Heart" interactions.
 */
export function playHeartBurst(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  // Warm C5 -> E5 -> G5 -> C6 rapid arpeggio shimmer
  playTone(ctx, 523.25, 0, 0.14, 0.08, "sine", 554.37);
  playTone(ctx, 659.25, 0.045, 0.16, 0.075, "sine");
  playTone(ctx, 783.99, 0.09, 0.2, 0.07, "triangle");
  playTone(ctx, 1046.5, 0.13, 0.26, 0.055, "sine");
}

/**
 * Gentle downward soft-pop when un-hearting an Amen reaction.
 */
export function playHeartUndo(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 440, 0, 0.09, 0.05, "sine", 310);
}

/**
 * Warm harmonic dual-note chime for Heart Check mood selection, verse shuffling,
 * and Copy Verse confirmation.
 */
export function playChime(variantIndex = 0): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const pairs: Array<[number, number]> = [
    [587.33, 880.0], // D5 -> A5 (Grateful)
    [659.25, 987.77], // E5 -> B5 (Inspired)
    [523.25, 783.99], // C5 -> G5 (Need Prayer)
    [698.46, 1046.5], // F5 -> C6 (Ready to Serve)
  ];
  const [root, fifth] = pairs[Math.abs(variantIndex) % pairs.length];
  playTone(ctx, root, 0, 0.15, 0.065, "sine");
  playTone(ctx, fifth, 0.06, 0.22, 0.06, "triangle");
}

/**
 * Crisp subtle marimba-like pluck for switching Live Pulse chips or Exhibit slides.
 */
export function playPulseSwitch(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 620, 0, 0.08, 0.055, "sine", 740);
}
