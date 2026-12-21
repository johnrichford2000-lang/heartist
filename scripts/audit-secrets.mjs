/**
 * File: scripts/audit-secrets.mjs
 * Purpose: Automated secret-hygiene scanner that verifies zero hardcoded API keys,
 *          private credentials, or forbidden NEXT_PUBLIC_ secret exposures exist
 *          anywhere in the Heartist monorepo.
 * Parent / Consumers: Invoked by root package.json script `npm run audit:secrets`
 *                     and pre-commit / CI verification gates.
 */

import fs from "node:fs";
import path from "node:path";

// Directories excluded from static scanning (generated outputs, dependencies, VCS)
const IGNORED_DIRS = new Set([
  ".git",
  ".next",
  "node_modules",
  "dist",
  "build",
  "out",
  ".vercel",
  "coverage",
  ".specify",
  ".agents",
]);

// File extensions inspected for accidental credential leaks
const SCANNED_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".json",
  ".sql",
  ".yml",
  ".yaml",
  ".example",
]);

// High-confidence patterns indicating leaked secrets or unsafe NEXT_PUBLIC_ secret naming
const SECRET_RULES = [
  {
    name: "Forbidden NEXT_PUBLIC_ service/encryption secret",
    pattern: /NEXT_PUBLIC_[A-Z0-9_]*(SERVICE_ROLE|SECRET|ENCRYPTION|PRIVATE_KEY|PASSWORD)/g,
  },
  {
    name: "Hardcoded JWT / Supabase key token",
    pattern: /\beyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}\b/g,
  },
  {
    name: "Hardcoded PEM private key block",
    pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g,
  },
  {
    name: "Hardcoded Resend / OpenAI / Stripe style secret key",
    pattern: /\b(re_[A-Za-z0-9]{20,}|sk_live_[A-Za-z0-9]{16,}|sk-[A-Za-z0-9]{32,})\b/g,
  },
  {
    name: "Hardcoded Google / Firebase API key",
    pattern: /\bAIza[0-9A-Za-z_-]{35}\b/g,
  },
];

// Files allowed to mention rule patterns in documentation/test fixtures
const ALLOWED_FILES = new Set([
  path.normalize("scripts/audit-secrets.mjs"),
  path.normalize("package-lock.json"),
]);

/**
 * Recursively walks the repository root and collects scannable file paths.
 *
 * @param {string} currentDir - Absolute directory path to walk
 * @param {string} rootDir - Absolute repository root path
 * @param {string[]} results - Accumulator of relative file paths
 */
function collectFiles(currentDir, rootDir, results) {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const fullPath = path.join(currentDir, entry.name);
    const relPath = path.relative(rootDir, fullPath);

    if (entry.isDirectory()) {
      collectFiles(fullPath, rootDir, results);
      continue;
    }

    // Never inspect real .env.local files during source audit (those are git-ignored)
    if (entry.name.startsWith(".env") && !entry.name.endsWith(".example")) {
      continue;
    }

    const ext = path.extname(entry.name).toLowerCase();
    if (SCANNED_EXTENSIONS.has(ext) && !ALLOWED_FILES.has(path.normalize(relPath))) {
      results.push(relPath);
    }
  }
}

/**
 * Verifies that apps/portal never imports server-only admin/security modules
 * or references server-only secret environment variables.
 *
 * @param {string} relPath - Repository-relative file path
 * @param {string} content - UTF-8 source text
 * @returns {Array<{ file: string, line: number, rule: string }>}
 */
function checkPortalIsolation(relPath, content) {
  const normalized = relPath.replace(/\\/g, "/");
  if (!normalized.startsWith("apps/portal/")) return [];

  const findings = [];
  const lines = content.split(/\r?\n/);
  const portalForbidden = [
    { name: "Member Portal references SUPABASE_SERVICE_ROLE_KEY", regex: /SUPABASE_SERVICE_ROLE_KEY/ },
    { name: "Member Portal references HEARTIST_ENCRYPTION_KEY", regex: /HEARTIST_ENCRYPTION_KEY/ },
    { name: "Member Portal imports server-only @heartist/security/server", regex: /@heartist\/security\/server/ },
  ];

  lines.forEach((line, idx) => {
    for (const rule of portalForbidden) {
      if (rule.regex.test(line)) {
        findings.push({ file: relPath, line: idx + 1, rule: rule.name });
      }
    }
  });
  return findings;
}

/**
 * Main entrypoint for the Heartist secret-hygiene audit script.
 */
function main() {
  const rootDir = process.cwd();
  const files = [];
  collectFiles(rootDir, rootDir, files);

  const violations = [];

  for (const relPath of files) {
    const fullPath = path.join(rootDir, relPath);
    const content = fs.readFileSync(fullPath, "utf8");
    const lines = content.split(/\r?\n/);

    // Check general credential leak rules line by line
    lines.forEach((line, idx) => {
      for (const rule of SECRET_RULES) {
        rule.pattern.lastIndex = 0;
        if (rule.pattern.test(line)) {
          violations.push({ file: relPath, line: idx + 1, rule: rule.name });
        }
      }
    });

    // Check strict Member Portal boundary isolation
    violations.push(...checkPortalIsolation(relPath, content));
  }

  if (violations.length > 0) {
    console.error(`[AUDIT-SECRETS] FAILED: Found ${violations.length} violation(s):`);
    for (const v of violations) {
      console.error(`  - ${v.file}:${v.line} -> ${v.rule}`);
    }
    process.exit(1);
  }

  console.log(`[AUDIT-SECRETS] PASSED: Scanned ${files.length} files with 0 exposed secrets or boundary leaks.`);
}

main();
