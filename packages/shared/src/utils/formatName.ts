/**
 * File: packages/shared/src/utils/formatName.ts
 * Purpose: Consistent display-name capitalization and full-name formatting utilities.
 * Parent / Consumers: Shared workspace module in @heartist/shared consumed by apps/portal and apps/admin.
 */

/**
 * Capitalizes the first letter of each word in a name string.
 * Handles single names, multi-word names, hyphens, and international characters (e.g. Niño).
 * Preserves Anonymous / Anonymous Heartist and special system labels.
 */
export function formatCapitalizedName(value: string | null | undefined): string {
  if (!value || typeof value !== "string") return "";
  if (!value.trim()) return value;

  const lower = value.trim().toLowerCase();
  if (lower === "anonymous" || lower === "anonymous heartist") {
    return "Anonymous Heartist";
  }

  if (lower === "systemerror" || lower === "system error" || lower === "system error (guest)") {
    return "System Error";
  }

  return value
    .split(/(\s+|-|\.)/)
    .map((part) => {
      if (!part || /^\s+$/.test(part) || part === "-" || part === ".") return part;
      return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
    })
    .join("");
}

/**
 * Formats a full name from first, middle, and last name components with proper capitalization.
 */
export function formatFullName(
  firstName?: string | null,
  lastName?: string | null,
  middleName?: string | null
): string {
  const parts = [
    firstName ? formatCapitalizedName(firstName) : "",
    middleName ? formatCapitalizedName(middleName) : "",
    lastName ? formatCapitalizedName(lastName) : ""
  ].filter(Boolean);

  return parts.join(" ");
}
