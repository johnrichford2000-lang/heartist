# Feature Specification: Secure Separate Admin Portal & Hardened Monorepo

**Feature Branch**: `001-secure-admin-monorepo`

**Created**: 2026-12-21

**Status**: Draft

**Input**: User description: "Harden security across the Heartist Ministry Portal with strict secret protection, encryption, idempotency validation, audit logging, and well-organized English-documented code, while separating the Administrative Portal into its own independently deployed website connected to the same shared ministry data within a single unified workspace repository."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Dedicated Admin Website Connected to Member Portal (Priority: P1)

Ministry administrators need their own standalone website with a dedicated login screen, completely separated from the public member portal, while staying connected in real time to the same ministry data so every announcement, user update, moderation decision, event change, and prayer update reflects immediately for members.

**Why this priority**: Separating the member website and administrative website eliminates exposure of administrative screens on the public portal and establishes a clean security boundary as the foundation for all other improvements.

**Independent Test**: Open the public member website and confirm no administrative routes or admin login controls exist; open the separate administrative website, sign in with an authorized administrator email and password, publish an announcement, and confirm it appears on the member website within seconds.

**Acceptance Scenarios**:

1. **Given** a visitor opens the public member website, **When** they attempt to navigate to any administrative path or sign in using an administrator-only route, **Then** no administrative screens or admin controls are accessible on the member website.
2. **Given** an authorized administrator opens the dedicated administrative website, **When** they sign in using their registered administrator email address and password, **Then** they gain access to the full administrative dashboard and all ministry management modules (Dashboard, Users, Community Moderation, Fusion Camp, Heart Youth Night, Prayer Room, and Admin Profile).
3. **Given** an administrator creates, edits, or deletes an announcement, user badge, team assignment, moderation action, or event detail on the administrative website, **When** a member views the corresponding page on the member website, **Then** the updated data is reflected in real time without manual re-syncing.
4. **Given** a non-administrator member attempts to sign in on the dedicated administrative website, **When** they submit their valid member credentials, **Then** access is denied with a clear unauthorized message and their session on the administrative website is immediately terminated.

---

### User Story 2 - Fail-Closed Administrative Authorization & Session Protection (Priority: P1)

Every administrative screen and privileged action must verify genuine server-confirmed administrative authority rather than trusting browser-stored flags, ensuring that a regular user cannot bypass protections by modifying local browser state.

**Why this priority**: Preventing unauthorized privilege escalation is the highest-impact security risk in the current system and must be closed before expanding administrative capabilities.

**Independent Test**: As an unauthenticated visitor or regular member, manipulate browser storage flags to mimic an administrator and navigate directly to every administrative management page and privileged action; confirm every page redirects or denies access and every privileged write is rejected at the data boundary.

**Acceptance Scenarios**:

1. **Given** an unauthenticated user or standard member manually sets browser flags indicating administrator status, **When** they open any administrative management view (Users, Community Moderation, Fusion Camp, Heart Youth Night, Prayer Room, or Dashboard), **Then** the system rejects access and redirects to the administrative login screen without displaying protected data.
2. **Given** an administrator's privileges are revoked while they hold an active session, **When** they attempt another privileged view or action, **Then** the system denies the action and ends administrative access.
3. **Given** an unauthenticated visitor attempts to sign in on the administrative website using only a first name or attempts to register a new administrator account directly, **When** they interact with the login screen, **Then** only registered email-and-password authentication is accepted and no open administrator self-registration is offered.

---

### User Story 3 - Cross-Cutting Security Controls: Secret Protection, Encryption, Idempotency & Audit Logging (Priority: P2)

Ministry leaders need assurance that sensitive credentials are never exposed in public code, protected tokens or sensitive payloads are encrypted, repeated or retried submissions never create duplicate records, and every administrative or security-sensitive action leaves a reliable audit trail.

**Why this priority**: These cross-cutting controls protect member privacy, prevent data corruption from duplicate actions, and provide accountability for all administrative operations.

**Independent Test**: Perform a rapid double-submission of a state-changing action (such as posting an announcement, changing a user's team, or resolving a report) and inspect the resulting data and audit log; confirm only one record/effect is created, sensitive credentials never appear in client output or logs, protected payloads are stored/handled in encrypted form where applicable, and an accurate audit entry is recorded.

**Acceptance Scenarios**:

1. **Given** an administrator submits a privileged action (such as publishing an announcement, updating a user's badge or team, issuing a ban/appeal decision, or changing system settings), **When** the action succeeds, **Then** a structured audit log entry is recorded with the acting administrator's identity, action type, target resource, timestamp, and unique operation identifier, excluding any passwords or secrets.
2. **Given** a user or administrator accidentally clicks a submit button multiple times or experiences a network retry for the same operation, **When** duplicate requests arrive with the same operation identifier, **Then** the system validates input and executes the state change only once without creating duplicate records or duplicate notifications.
3. **Given** sensitive tokens or protected internal payloads must be generated, stored, or exchanged (such as administrator invitation tokens or sensitive operational payloads), **When** processed by the system, **Then** the values are cryptographically protected rather than stored in plain text, and private keys are never embedded in client-accessible bundles or version-controlled source files.
4. **Given** malformed, empty, or out-of-bounds input is submitted to any protected action, **When** validation runs, **Then** the system rejects the request before modifying stored data and returns a clear validation message.

---

### User Story 4 - Preserved Member Experience & Clear Code Organization (Priority: P3)

Members must continue experiencing all existing portal features seamlessly with zero loss of functionality, while the system owner must be able to read, locate, and maintain every part of both websites easily through clean module separation and clear English-only documentation.

**Why this priority**: Preserving existing ministry features ensures uninterrupted service for youth members while structured organization and documentation make the system sustainable long term.

**Independent Test**: Walk through every core member flow on the member website (Home announcements, Daily Devotion, Community Canvas, Notifications, Fusion Camp, Heart Youth Night, Prayer Room, Profile, Light/Dark Mode toggle) and confirm all behave identically; review any newly created or modified source file and verify it has a clear English header describing its path, role, and parent relationship plus clear comments on every structural block.

**Acceptance Scenarios**:

1. **Given** a member uses the separated member website, **When** they browse Home announcements, complete a Daily Devotion, interact in Community Canvas, receive real-time Notifications, visit Fusion Camp, Heart Youth Night, Prayer Room, switch Light/Dark Mode, or update their Profile, **Then** every existing feature works identically to before separation with no broken navigation or missing data.
2. **Given** both the member website and administrative website live within a single unified workspace repository, **When** updates are made to shared security rules or data models, **Then** both websites consume the same shared modules without copy-pasting business logic, while still deploying as two independent websites.
3. **Given** the project owner opens any created or modified file in the workspace, **When** they read the file, **Then** English-only header and inline comments clearly identify the file location, class/component hierarchy, parent-child relationships, and purpose of each logical block.

---

### Edge Cases

- What happens when an administrator signs out of the administrative website while having the member website open in another tab? Each website maintains its own independent origin and session state so signing out of the administrative website immediately revokes administrative access on that site without breaking public member browsing.
- What happens when a network interruption occurs halfway through a privileged moderation action and the administrator retries? The idempotency guard recognizes the repeated operation identifier and prevents duplicate penalties, duplicate notifications, or duplicate audit entries.
- What happens when an audit log write encounters a transient storage failure during a critical administrative action? The failure is surfaced explicitly in server error telemetry and handled according to a fail-safe policy so silent unaudited privileged changes do not go unnoticed.
- What happens when an administrator invite link is tampered with, expired, or reused? The system verifies cryptographic integrity, expiration, and single-use status before allowing onboarding, rejecting invalid or already-redeemed invites cleanly.
- What happens when an existing member visits an old bookmarked administrative link on the member website? The member website returns a clean not-found or member-home redirect without exposing any administrative interface or leaking internal paths.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST operate as two independently deployable websites — a public **Member Portal** and a dedicated **Admin Portal** — maintained together inside a single unified workspace repository with shared internal modules.
- **FR-002**: The Member Portal MUST contain zero administrative pages, zero administrative navigation menus, and zero administrative privilege-elevation controls.
- **FR-003**: The Admin Portal MUST provide a dedicated administrator login screen accepting only registered administrator email and password credentials, with no first-name lookup login and no open public registration.
- **FR-004**: Both websites MUST connect to the same shared ministry data store so that changes published on the Admin Portal (announcements, user badges/teams, community moderation, Fusion Camp, Heart Youth Night, and Prayer Room content) synchronize in real time to the Member Portal.
- **FR-005**: Every screen and privileged operation in the Admin Portal MUST verify a valid server-confirmed authenticated session and authorized administrator identity before rendering protected content or mutating data; browser-modifiable flags MUST NOT grant administrative access.
- **FR-006**: The data layer MUST enforce role-based access rules independently of the user interface so direct unauthorized write attempts to administrative tables or restricted fields are denied.
- **FR-007**: All private API keys, signing secrets, and encryption keys MUST remain exclusively in server-side environment configuration and MUST NEVER appear in client-delivered bundles, public configuration variables, or version-controlled source files.
- **FR-008**: Sensitive internal tokens (such as administrator invitations) and protected operational payloads MUST use authenticated encryption or cryptographic hashing rather than plain-text storage or unsigned query parameters.
- **FR-009**: All state-changing administrative operations and protected mutation endpoints MUST enforce strict input validation and idempotency verification so duplicate or replayed requests within an operation window produce at most one state transition.
- **FR-010**: Every administrative and security-sensitive action (sign-in, sign-out, unauthorized admin access attempt, role/badge/team update, ban/block/appeal resolution, content deletion, announcement publication/deletion, and system setting modification) MUST record a structured, append-only audit log entry containing actor identity, action name, target type, target identifier, operation identifier, timestamp, and non-sensitive summary details.
- **FR-011**: Audit logs and error responses MUST NEVER record or expose passwords, session tokens, encryption keys, or raw private credentials.
- **FR-012**: All existing Member Portal capabilities (Home Tab Bulletin Announcements, Daily Devotion with live daily verses, Community Canvas, Real-time Notifications, Fusion Camp, Heart Youth Night, Prayer Room, Profile, and Light/Dark Mode theme switcher) MUST remain fully functional with zero regression after workspace separation.
- **FR-013**: Every created or modified source file across the Member Portal, Admin Portal, and shared modules MUST follow a clean, organized structure and include concise **English-only** header and block comments stating the file path, module role, and parent/child relationships.

### Key Entities *(include if feature involves data)*

- **Administrator Account**: An authorized ministry leader identified by verified email address and active administrative role; permitted to access the Admin Portal and perform audited management actions.
- **Member Profile**: A ministry participant account holding display details, avatar, team assignment, badge, and moderation standing; readable/editable by the member within permitted fields and managed by administrators for privileged attributes.
- **Audit Log Entry**: An append-only security record capturing who performed an administrative or security-sensitive action, what action occurred, which resource was affected, when it happened, its unique idempotency/operation key, and non-sensitive context metadata.
- **Idempotency Record**: A tracked operation token linked to a specific actor, action scope, request fingerprint, and outcome so repeated submissions return a consistent result without duplicating side effects.
- **Admin Invitation Token**: A time-limited, cryptographically protected, single-use invitation tied to a specific pre-approved email address for onboarding new administrators securely.
- **Shared Ministry Content**: Announcements, Community posts/comments/reactions, Notifications, Prayer requests, Fusion Camp exhibit/blueprint/playlist items, Heart Youth Night records, and System Settings synchronized across both portals.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of administrative routes and management controls are absent from the public Member Portal; direct navigation to any legacy administrative path on the Member Portal exposes zero administrative screens or data.
- **SC-002**: 100% of unauthorized access attempts against Admin Portal views and privileged operations — including attempts using tampered browser storage flags — are blocked and redirected or rejected.
- **SC-003**: Updates published by an administrator on the Admin Portal (such as a new announcement or badge change) become visible on the Member Portal within 5 seconds under normal network conditions.
- **SC-004**: 100% of duplicate/rapidly retried privileged submissions sharing an operation identifier execute exactly once, producing zero duplicate database rows or duplicate user notifications.
- **SC-005**: 100% of audited administrative actions generate a complete, structured audit log entry within the same operation flow, with 0 instances of passwords, tokens, or private keys appearing in audit records or client bundles.
- **SC-006**: 100% of existing Member Portal user journeys pass regression verification after separation into the unified workspace.
- **SC-007**: 100% of newly created or modified workspace files pass automated security/cross-cutting verification checks and conform to English-only structural documentation standards.

## Assumptions

- **Deployment Model**: Both the Member Portal and the Admin Portal will reside inside the existing single GitHub repository using a unified workspace layout and will be linked to two separate hosting projects (one for the Member Portal at the main domain, one for the Admin Portal at a dedicated URL or subdomain such as `admin.heartistportal.com`).
- **Shared Identity & Data Backend**: Both portals will continue sharing the existing ministry authentication provider and database project so existing member accounts, posts, devotions, and ministry records are preserved without data loss.
- **Audit Log Retention**: Audit log entries are retained for a minimum of 12 months by default unless administrators later define a different retention window.
- **Idempotency Window**: Operation idempotency records are retained for 24 hours by default to cover double-clicks, mobile retries, and transient network replays.
- **Administrator Onboarding**: Existing administrators continue signing in with their pre-approved email and password; adding new administrators happens exclusively through cryptographically protected invitations issued from the Admin Portal.
- **Branching Policy**: All specification, planning, and implementation work proceeds on the `dev` branch and is merged to `main` only after explicit owner approval.
