<!--
Sync Impact Report
- Version change: template (unratified) -> 1.0.0 (initial ratification)
- Modified principles:
  - [PRINCIPLE_1_NAME] -> I. Code Preservation, Organization & English-Only Documentation
  - [PRINCIPLE_2_NAME] -> II. Zero-Trust Security & Strict Admin Separation (NON-NEGOTIABLE)
  - [PRINCIPLE_3_NAME] -> III. Secret Hygiene & Zero Exposed API Keys (NON-NEGOTIABLE)
  - [PRINCIPLE_4_NAME] -> IV. Cross-Cutting Concerns: Encryption, Idempotency & Audit Logging
  - [PRINCIPLE_5_NAME] -> V. Verification, Testing & Build Integrity
- Added sections:
  - Security & Architecture Constraints
  - Development Workflow & Quality Gates
  - Governance
- Removed sections: None
- Deferred TODOs: None
-->

# Heartist Ministry Portal Constitution

## Core Principles

### I. Code Preservation, Organization & English-Only Documentation
All existing working ministry modules and user flows MUST be preserved; refactoring or security
hardening MUST NOT break existing behavior without an explicit, approved migration plan. Every new
or modified source file MUST begin with a structured English header comment declaring its exact
file path, module purpose, and parent/consumer relationship in the application hierarchy. Every
class, React component, custom hook, utility function, state group, and logical code block MUST
include clear, concise **English-only** comments explaining what the code does, where it lives,
and how it connects to parent and child modules. Directory layouts, component hierarchies, CSS
class prefixes, and data services MUST remain cleanly organized so any maintainer can immediately
locate and understand any part of the system.

### II. Zero-Trust Security & Strict Admin Separation (NON-NEGOTIABLE)
Administrative authorization MUST NEVER depend on client-modifiable browser storage such as
`localStorage` flags (`isAdminLoggedIn`). Every administrative route, server API endpoint, and
privileged database mutation MUST verify an authenticated Supabase session and server-validated
admin role backed by PostgreSQL Row Level Security (RLS) policies. Administrative portals and
regular member portals MUST enforce strict separation of access boundaries, dedicated admin login
flows (Email and Password only, with no public admin self-registration or first-name username
guessing), and fail-closed defaults whenever session or role verification cannot be confirmed.

### III. Secret Hygiene & Zero Exposed API Keys (NON-NEGOTIABLE)
API keys, database service role keys, encryption keys, webhook secrets, and third-party
credentials MUST NEVER be hardcoded in source files, committed to version control, written to
browser storage, logged to stdout/console, or prefixed with `NEXT_PUBLIC_`. Only intentionally
public client configuration (`NEXT_PUBLIC_SUPABASE_URL` and the RLS-protected
`NEXT_PUBLIC_SUPABASE_ANON_KEY`) MAY be exposed to browser bundles. All private secrets MUST be
stored strictly in server-only environment variables (`.env.local` for local development, Vercel
Environment Variables for deployments), referenced solely in server-side code (Next.js Route
Handlers, Server Components, or Middleware), and documented by key name only in `.env.example`.

### IV. Cross-Cutting Concerns: Encryption, Idempotency & Audit Logging
All security-critical and state-mutating paths MUST apply three foundational cross-cutting
controls wherever applicable:
- **Encryption**: All network traffic MUST use HTTPS/TLS. Sensitive payloads, tokens, or private
  fields stored or transmitted beyond standard Supabase Auth MUST use authenticated encryption
  (AES-256-GCM via Node `crypto` or Web Crypto API) or cryptographic hashing (SHA-256) with
  server-managed keys; plaintext secrets are strictly prohibited.
- **Idempotency & Input Validation**: Every state-changing API endpoint, admin action, and
  user mutation MUST strictly validate and sanitize all incoming inputs before execution and
  enforce idempotency keys or deterministic deduplication checks so double-clicks, retries, or
  replayed requests cannot produce duplicate records, duplicate notifications, or inconsistent
  state.
- **Audit Logging**: Every administrative and security-sensitive action (admin authentication
  events, role/badge/team updates, bans/blocks/appeals, content deletions, announcement changes,
  and configuration updates) MUST record an append-only structured audit log containing
  `actor_id`, `action`, `target_type`, `target_id`, `idempotency_key`, `timestamp`, and safe
  context metadata. Audit logs MUST NEVER contain passwords, session tokens, or API keys.

### V. Verification, Testing & Build Integrity
Every implementation change MUST pass strict static type checking (`npx tsc --noEmit`) and a
clean production build (`npm run build`) with zero errors before being committed. All newly
introduced security primitives and cross-cutting libraries (authentication guards, encryption
utilities, idempotency handlers, input validators, and audit loggers) MUST be accompanied by
automated tests covering both expected behavior and adversarial/failure edge cases (invalid
tokens, non-admin access attempts, duplicate idempotency keys, malformed inputs). No feature is
considered complete until verified against its specification and convergence checklist.

## Security & Architecture Constraints

- **Technology Stack**: Next.js 16 (App Router, Turbopack), React 19, TypeScript 5, Supabase
  (PostgreSQL, Auth, Storage, Realtime), and Vercel hosting.
- **Database Defense-in-Depth**: Supabase Row Level Security (RLS) MUST be enabled and enforced
  on all user, moderation, notification, and administrative tables so unauthorized clients cannot
  bypass UI guards via direct API calls.
- **HTTP Security Headers**: Strict response headers (`X-Frame-Options: DENY`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
  `Permissions-Policy`, and appropriate `Content-Security-Policy`) MUST be maintained across both
  user and admin surfaces.
- **UI & Brand Consistency**: Dark Mode (`#0a0a0a` canvas + Heartist Yellow `#ffea00`) remains the
  default theme, with calibrated Light Mode contrast and accessible semantic markup preserved
  across all modules.

## Development Workflow & Quality Gates

- **Spec-Driven Development (GitHub Spec Kit)**: All major architectural, security, and
  multi-file features MUST progress sequentially through the Spec Kit workflow:
  1. `/speckit-constitution` — Establish and maintain project governance and security rules.
  2. `/speckit-specify` — Define clear requirements, user stories, and acceptance criteria.
  3. `/speckit-clarify` — Resolve any architectural or scope ambiguities before design.
  4. `/speckit-plan` — Design technical architecture, data models, and API contracts.
  5. `/speckit-tasks` — Generate ordered, dependency-tracked implementation tasks.
  6. `/speckit-implement` — Execute tasks cleanly with English comments and tests.
  7. `/speckit-converge` — Audit the codebase against the spec, close any gaps, and verify.
- **Pre-Commit Quality Gates**: Before any commit, verify (a) zero hardcoded secrets or exposed
  API keys, (b) English-only file headers and block comments on all created/modified code, (c)
  clean TypeScript and Next.js production build, and (d) passing automated tests for security and
  cross-cutting modules.
- **Branch Discipline**: All development, specification, and testing work MUST occur on the `dev`
  branch (or feature branches targeting `dev`). Merging and pushing to `main` (production) MUST
  occur ONLY after explicit user confirmation.

## Governance

This Constitution supersedes ad-hoc coding conventions across the Heartist Ministry Portal and any
connected administrative applications. All specifications, implementation plans, tasks, and code
changes MUST pass a Constitution Check before execution; any unavoidable exception MUST be
documented with explicit rationale in the feature's `plan.md` Complexity Tracking table.

Amendments to this Constitution follow Semantic Versioning:
- **MAJOR**: Removal or backward-incompatible redefinition of a core principle or security gate.
- **MINOR**: Addition of a new principle, cross-cutting requirement, or workflow section.
- **PATCH**: Clarifications, wording refinements, or non-semantic formatting improvements.

Compliance is reviewed during `/speckit-plan`, `/speckit-analyze`, and `/speckit-converge` before
any production release to `main`.

**Version**: 1.0.0 | **Ratified**: 2026-12-21 | **Last Amended**: 2026-12-21
