/**
 * File: packages/shared/src/index.ts
 * Purpose: Barrel entrypoint exporting shared Heartist utilities, Supabase client
 *          helpers, and reusable UI components consumed by both Member Portal
 *          (apps/portal) and Admin Portal (apps/admin).
 * Parent / Consumers: Imported via `@heartist/shared` across apps/portal and apps/admin.
 */

export * from "./lib/supabase";
export * from "./utils/formatName";
export * from "./utils/passwordValidation";
export { default as HeartistLogo } from "./components/HeartistLogo";
export { default as ThemeToggle } from "./components/ThemeToggle";
export { default as BadgeIcon, BadgePill, getBadgeDefinition } from "./components/BadgeIcon";
export { default as UserAvatar } from "./components/UserAvatar";
export { default as CustomDropdown } from "./components/CustomDropdown";
export { default as AnimatedDropdown } from "./components/AnimatedDropdown";
export { default as Countdown } from "./components/Countdown";
