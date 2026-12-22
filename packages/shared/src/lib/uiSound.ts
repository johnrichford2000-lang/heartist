/**
 * File: packages/shared/src/lib/uiSound.ts
 * Purpose: Zero-dependency Web Audio API synthesizer for Member Portal UI sound effects
 *          (always-on button tap, IG heart burst chime, Messenger-style continuous balloon
 *          inflate sweep + release pop, mood/verse sparkle chime, and pulse/carousel pluck).
 * Parent / Consumers: Shared workspace module in @heartist/shared resolved via `@/lib/uiSound`,
 *                     consumed by apps/portal/components/MainInteractiveWidgets.tsx
 *                     and apps/portal/app/page.tsx.
 */

let sharedAudioContext: AudioContext | null = null;

interface ActiveInflateSession {
  oscPrimary: OscillatorNode;
  oscHarmonic: OscillatorNode;
  gainNode: GainNode;
  ctx: AudioContext;
}

let activeInflateSession: ActiveInflateSession | null = null;

/**
 * Lazily initializes and resumes a singleton Web Audio API AudioContext on user gesture.
 * Sound effects are always enabled automatically with zero user mute toggle required.
 * Returns null safely in SSR or browsers without Web Audio support.
 */
function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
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
 * Uplifting warm major-triad sparkle sound for quick-tap IG heart reactions.
 */
export function playHeartBurst(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 523.25, 0, 0.14, 0.08, "sine", 554.37);
  playTone(ctx, 659.25, 0.045, 0.16, 0.075, "sine");
  playTone(ctx, 783.99, 0.09, 0.2, 0.07, "triangle");
  playTone(ctx, 1046.5, 0.13, 0.26, 0.055, "sine");
}

/**
 * Starts a Messenger-style continuous rising balloon-inflate sound while holding the heart button.
 */
export function startHeartInflateSound(): void {
  stopHeartInflateSound();
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const oscPrimary = ctx.createOscillator();
    const oscHarmonic = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscPrimary.type = "sine";
    oscHarmonic.type = "triangle";

    // Smoothly sweep upward like a balloon inflating over 1.8 seconds
    oscPrimary.frequency.setValueAtTime(240, now);
    oscPrimary.frequency.exponentialRampToValueAtTime(760, now + 1.8);

    oscHarmonic.frequency.setValueAtTime(360, now);
    oscHarmonic.frequency.exponentialRampToValueAtTime(1140, now + 1.8);

    gainNode.gain.setValueAtTime(0.0001, now);
    gainNode.gain.linearRampToValueAtTime(0.065, now + 0.12);
    gainNode.gain.linearRampToValueAtTime(0.09, now + 1.8);

    oscPrimary.connect(gainNode);
    oscHarmonic.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscPrimary.start(now);
    oscHarmonic.start(now);

    activeInflateSession = { oscPrimary, oscHarmonic, gainNode, ctx };
  } catch {
    activeInflateSession = null;
  }
}

/**
 * Cleanly stops any active heart balloon-inflate audio stream without audio pops.
 */
export function stopHeartInflateSound(): void {
  if (!activeInflateSession) return;
  const { oscPrimary, oscHarmonic, gainNode, ctx } = activeInflateSession;
  activeInflateSession = null;
  try {
    const now = ctx.currentTime;
    gainNode.gain.cancelScheduledValues(now);
    gainNode.gain.setValueAtTime(Math.max(0.0001, gainNode.gain.value), now);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    oscPrimary.stop(now + 0.06);
    oscHarmonic.stop(now + 0.06);
  } catch {
    // Ignore already-stopped oscillator errors cleanly
  }
}

/**
 * Celebratory bubbly balloon pop + harmonic sparkle played when releasing a long-pressed heart.
 */
export function playHeartBalloonRelease(): void {
  stopHeartInflateSound();
  const ctx = getAudioContext();
  if (!ctx) return;
  // Crisp pop transient followed by warm celebratory chord
  playTone(ctx, 320, 0, 0.07, 0.11, "sine", 980);
  playTone(ctx, 587.33, 0.03, 0.18, 0.08, "sine");
  playTone(ctx, 783.99, 0.065, 0.22, 0.08, "triangle");
  playTone(ctx, 1174.66, 0.1, 0.3, 0.065, "sine");
}

/**
 * Gentle downward soft-pop when un-hearting a reaction.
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
