/**
 * File: apps/portal/components/OtpCodeInput.tsx
 * Purpose: Accessible 6-digit one-time passcode (OTP) input composed of six individual
 *          numeric boxes supporting auto-advance, backspace reverse focus, arrow-key
 *          navigation, full-code paste, and mobile OS one-time-code autofill.
 * Parent / Consumers: Used by apps/portal/app/login/page.tsx across registration
 *                     verification, forgot-password reset, and change-email OTP flows.
 */

"use client";

import { useRef, useEffect } from "react";

interface OtpCodeInputProps {
  /** Current numeric OTP string (0 to 6 digits). */
  value: string;
  /** Callback invoked whenever the numeric OTP string changes. */
  onChange: (nextValue: string) => void;
  /** Number of digit slots to render (defaults to 6). */
  length?: number;
  /** Disables all digit inputs (e.g., when code has expired or is submitting). */
  disabled?: boolean;
  /** Marks the input visually as expired/invalid. */
  isExpired?: boolean;
  /** Automatically focuses the first digit box on mount. */
  autoFocus?: boolean;
  /** Accessible group label for screen readers. */
  ariaLabel?: string;
}

/**
 * OtpCodeInput renders familiar individual digit boxes for 6-digit verification codes.
 */
export default function OtpCodeInput({
  value,
  onChange,
  length = 6,
  disabled = false,
  isExpired = false,
  autoFocus = false,
  ariaLabel = "6-digit verification code",
}: OtpCodeInputProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, idx) => value[idx] || "");

  useEffect(() => {
    if (autoFocus && !disabled && inputRefs.current[0]) {
      inputRefs.current[0].focus();
    }
  }, [autoFocus, disabled]);

  const updateAtIndex = (index: number, rawInput: string) => {
    const cleaned = rawInput.replace(/\D/g, "");
    if (!cleaned) {
      const next = [...digits];
      next[index] = "";
      onChange(next.join(""));
      return;
    }

    // Handle multi-digit paste or mobile OS SMS/email autofill into a single slot
    if (cleaned.length > 1) {
      const next = [...digits];
      cleaned
        .slice(0, length)
        .split("")
        .forEach((char, offset) => {
          const targetIdx = cleaned.length >= length ? offset : index + offset;
          if (targetIdx < length) {
            next[targetIdx] = char;
          }
        });
      onChange(next.join("").slice(0, length));
      const focusTarget = Math.min(
        cleaned.length >= length ? length - 1 : index + cleaned.length,
        length - 1
      );
      inputRefs.current[focusTarget]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    onChange(next.join(""));
    if (index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      if (digits[index]) {
        const next = [...digits];
        next[index] = "";
        onChange(next.join(""));
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = "";
        onChange(next.join(""));
        inputRefs.current[index - 1]?.focus();
      }
      e.preventDefault();
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < length - 1) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = (e.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, length);
    if (!pasted) return;
    onChange(pasted);
    const focusTarget = Math.min(pasted.length, length - 1);
    inputRefs.current[focusTarget]?.focus();
  };

  return (
    <div
      className="auth-otp-grid"
      role="group"
      aria-label={ariaLabel}
      data-expired={isExpired ? "true" : undefined}
      data-complete={!isExpired && value.length === length ? "true" : undefined}
    >
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputRefs.current[idx] = el;
          }}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={idx === 0 ? "one-time-code" : "off"}
          aria-label={`Digit ${idx + 1} of ${length}`}
          maxLength={length}
          value={digit}
          disabled={disabled}
          onChange={(e) => updateAtIndex(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={handlePaste}
          onFocus={(e) => e.currentTarget.select()}
          className="auth-otp-box"
          data-filled={digit ? "true" : undefined}
        />
      ))}
    </div>
  );
}
