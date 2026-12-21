/**
 * File: packages/shared/src/components/ThemeToggle.tsx
 * Purpose: F1 Golden Sunrise animated Light/Dark theme switch with View Transitions reveal.
 * Parent / Consumers: Shared workspace module in @heartist/shared consumed by apps/portal and apps/admin.
 */

"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

type ThemeMode = "dark" | "light";

const STORAGE_KEY = "heartistTheme";

function applyThemeToDocument(mode: ThemeMode) {
  const root = document.documentElement;
  root.setAttribute("data-theme", mode);
  root.style.colorScheme = mode;

  let meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "color-scheme";
    document.head.appendChild(meta);
  }
  meta.content = mode;
}

interface ThemeToggleProps {
  inline?: boolean;
  showLabel?: boolean;
}

export default function ThemeToggle({ inline = false, showLabel = false }: ThemeToggleProps) {
  const pathname = usePathname();
  const [theme, setTheme] = useState<ThemeMode>("dark");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      const initial: ThemeMode = saved === "light" ? "light" : "dark";
      setTheme(initial);
      applyThemeToDocument(initial);
    } catch {
      const attr = document.documentElement.getAttribute("data-theme");
      const initial: ThemeMode = attr === "light" ? "light" : "dark";
      setTheme(initial);
      applyThemeToDocument(initial);
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        const next: ThemeMode = e.newValue === "light" ? "light" : "dark";
        setTheme(next);
        applyThemeToDocument(next);
      }
    };

    const handleCustomEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ theme?: ThemeMode }>).detail;
      if (detail?.theme === "light" || detail?.theme === "dark") {
        setTheme(detail.theme);
        applyThemeToDocument(detail.theme);
      }
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener("heartist_theme_change", handleCustomEvent);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("heartist_theme_change", handleCustomEvent);
    };
  }, []);

  const handleToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    const next: ThemeMode = theme === "dark" ? "light" : "dark";

    const commitTheme = () => {
      setTheme(next);
      applyThemeToDocument(next);
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Ignore storage errors (e.g. private browsing restrictions)
      }
      window.dispatchEvent(
        new CustomEvent("heartist_theme_change", { detail: { theme: next } })
      );
    };

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const docWithTransition = document as Document & {
      startViewTransition?: (cb: () => void) => {
        ready: Promise<void>;
        finished: Promise<void>;
      };
    };

    if (!docWithTransition.startViewTransition || prefersReducedMotion) {
      commitTheme();
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const root = document.documentElement;
    root.classList.add("theme-transitioning");

    const transition = docWithTransition.startViewTransition(() => {
      commitTheme();
    });

    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 520,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            pseudoElement: "::view-transition-new(root)",
          }
        );
      })
      .catch(() => {
        // Gracefully ignore if transition was skipped
      });

    transition.finished.finally(() => {
      root.classList.remove("theme-transitioning");
    });
  };

  // Avoid overlapping fixed top-left Back buttons on /devotion, /fusion/*, and /login
  const isLoginPage = pathname === "/login";
  const hasTopLeftBackButton =
    pathname === "/devotion" ||
    pathname === "/fusion" ||
    pathname === "/fusion/info" ||
    pathname === "/fusion/memories" ||
    pathname === "/fusion/playlist";

  const positionStyle: React.CSSProperties | undefined = inline
    ? undefined
    : isLoginPage
      ? { top: "23px", right: "18px" }
      : hasTopLeftBackButton
        ? { top: "23px", left: "72px" }
        : { top: "23px", left: "16px" };

  const isLight = mounted && theme === "light";

  const pillButton = (
    <button
      type="button"
      role="switch"
      aria-checked={isLight}
      aria-label={isLight ? "Switch to dark mode" : "Switch to light mode"}
      title={isLight ? "Light Mode — Switch to Dark" : "Dark Mode — Switch to Light"}
      onClick={handleToggle}
      className={inline ? "theme-toggle-f1 theme-toggle-f1-inline" : "theme-toggle-f1"}
      data-theme-state={isLight ? "light" : "dark"}
      style={positionStyle}
    >
      {/* Mountain Silhouettes */}
      <svg
        className="theme-toggle-f1-peaks"
        viewBox="0 0 68 14"
        height="13"
        width="68"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M0 14 L14 4.5 L26 10.5 L42 3 L56 9.5 L68 5 L68 14 Z" />
      </svg>

      {/* Morning Clouds (Light Mode) */}
      <svg
        className="theme-toggle-f1-clouds"
        width="18"
        height="11"
        viewBox="0 0 24 13"
        fill="#ffffff"
        aria-hidden="true"
      >
        <circle cx="7" cy="8" r="3.8" />
        <circle cx="13" cy="6.5" r="4.5" />
        <circle cx="18.5" cy="8.5" r="3" />
      </svg>

      {/* Starry Night Sparkles (Dark Mode) */}
      <svg
        className="theme-toggle-f1-stars"
        width="18"
        height="11"
        viewBox="0 0 24 14"
        fill="#ffea00"
        aria-hidden="true"
      >
        <path d="M16 1l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7.7-2z" />
        <circle cx="6" cy="5" r="1.3" />
        <circle cx="10" cy="10.5" r="1.1" fill="#ffffff" />
      </svg>

      {/* Sliding Knob: Moon <-> Radiant Rotating Sun */}
      <span className="theme-toggle-f1-knob" aria-hidden="true">
        <svg
          className="theme-toggle-f1-moon"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
        >
          <path
            d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"
            fill="#0a0a0a"
          />
        </svg>
        <svg
          className="theme-toggle-f1-sun"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
        >
          <circle cx="12" cy="12" r="4.8" fill="#f59e0b" />
          <g stroke="#d97706" strokeWidth="2.1" strokeLinecap="round">
            <line x1="12" y1="2.2" x2="12" y2="4.4" />
            <line x1="12" y1="19.6" x2="12" y2="21.8" />
            <line x1="2.2" y1="12" x2="4.4" y2="12" />
            <line x1="19.6" y1="12" x2="21.8" y2="12" />
            <line x1="5.1" y1="5.1" x2="6.6" y2="6.6" />
            <line x1="17.4" y1="17.4" x2="18.9" y2="18.9" />
            <line x1="18.9" y1="5.1" x2="17.4" y2="6.6" />
            <line x1="6.6" y1="17.4" x2="5.1" y2="18.9" />
          </g>
        </svg>
      </span>
    </button>
  );

  if (inline && showLabel) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
          gap: "12px",
        }}
      >
        <span
          style={{
            fontFamily: "var(--font-outfit)",
            fontSize: "0.95rem",
            fontWeight: 700,
            color: "var(--text-main)",
          }}
        >
          {isLight ? "Light Mode" : "Dark Mode"}
        </span>
        {pillButton}
      </div>
    );
  }

  return pillButton;
}
