# BrainSquared Local Role Access and Logo Design

**Date:** 2026-08-10  
**Status:** Approved design direction; written specification awaiting user review  
**Delivery boundary:** Localhost demonstration only; no GitHub push, deployment, real identity provider, or production authorization

## 1. Goal

Replace the small text-based `B²` badges with the supplied cyan brain mark and add a simple role switch that demonstrates how BrainSquared changes for an Employee versus a C-Suite user. The experience must remain light themed, plain-language, and usable by nontechnical people.

The first version is a local UX demonstration. It shows role-aware navigation and controls but is not a security system. Real access control will require authenticated identities plus server-side authorization in a later phase.

## 2. Supplied Logo Treatment

Use the user-supplied PNG as the source for a new local `/brainsquared-mark.png` asset. Preserve the black background and cyan brain artwork. The narrow unrelated edge visible at the far left of the source image is hidden by an overflow-clipped image frame; the artwork itself is not redrawn or restyled.

Create one reusable `BrandMark` component so the same image treatment appears consistently in:

- the sidebar brand;
- the Ask BrainSquared input;
- the conversation header, assistant avatar, and composer;
- the Knowledge Library company tab;
- the Memory Map company selector;
- the center of the department constellation.

The existing full BrainSquared wordmark may remain in the Living Thought intro and sidebar footer. Only the small `B²` shorthand badges are replaced. If the canvas image has not loaded yet, the constellation hub uses its existing teal center as a visual fallback without rendering the old `B²` text.

## 3. Demo Roles

Use two roles:

- `employee`, displayed as **Employee**;
- `executive`, displayed as **C-Suite**.

Employee is the default on a new device. A compact selector in the application header is labelled **Viewing as** and lets the user switch roles instantly. The selected role is stored under a versioned local-storage key and restored on the next local visit. If storage is unavailable or malformed, BrainSquared safely returns to Employee.

Changing from C-Suite to Employee while viewing a restricted screen returns the user to Ask BrainSquared. Switching roles never reloads the page or clears the current graph.

## 4. Capability Matrix

| Capability | Employee | C-Suite |
| --- | --- | --- |
| Ask BrainSquared and submit follow-ups | Yes | Yes |
| Explore the Memory Map | Yes | Yes |
| Browse the Knowledge Library | Yes | Yes |
| View Insights | Yes | Yes |
| Submit new knowledge | Yes, submitted for review | Yes, submitted for review |
| View AI librarian activity | No navigation entry | Yes |
| View the approval queue | No | Yes |
| Approve or mark pending knowledge as needing changes | No | Yes |
| Edit existing knowledge | No | Yes |
| Run Review company memory | No | Yes |

Define these rules once in a pure access-policy module. Components consume named capabilities instead of checking role strings independently.

## 5. Employee Experience

The Employee navigation contains Ask BrainSquared, Memory Map, Knowledge Library, Add Knowledge, and Insights. AI librarians is omitted rather than shown as a tempting disabled destination.

Knowledge details remain fully readable. Where a C-Suite user receives **Improve this knowledge**, an Employee sees a quiet notice: **C-Suite approval is required to edit company knowledge.** There is no disabled edit button.

Employees can continue using Add Knowledge. In local demo mode, every submission is described as entering **Awaiting approval** and creates a deterministic in-memory pending knowledge item using the supplied name, source kind, and text. It appears immediately in the library and map and remains available while the page stays open. Local demo submissions reset on a full browser refresh.

Live-mode ingestion keeps its existing API and AI-librarian pipeline. This role feature does not change those backend contracts.

## 6. C-Suite Experience

The header selector shows **C-Suite** with a small management badge. The AI librarians navigation entry appears and includes the count of active pending assets when that count is greater than zero.

The AI librarians screen gains a **Waiting for approval** section above the existing librarian activity. Each pending asset shows its type, department, title, short context, and two actions:

- **Approve** changes the local item to approved;
- **Needs changes** changes the local item to flagged.

Neither action deletes knowledge. The status label and pending count update immediately. If there are no pending items, the section says **Nothing is waiting for approval.** Existing librarian activity remains visible below it.

Approve and Needs changes are local-demo actions. When live data is connected, these manual status buttons are omitted because the repository has no authenticated human-decision route. Live C-Suite users retain the existing AI review and versioned-edit actions, without changing their API contracts.

C-Suite users see **Improve this knowledge** for active asset nodes. In demo mode, saving an edit creates a new pending version in local graph state, marks the previous version superseded, adds a `superseded_by` connection, and opens the new version. The edited version must then be approved through the same queue. In live mode, the existing `/api/edit` versioning route remains the implementation.

Only C-Suite users see and can invoke **Review company memory** in the interface. In demo mode, it opens or focuses the local waiting queue without calling the live endpoint. In live mode, it retains the existing `/api/council` request.

## 7. Local Demo State

The role itself persists in local storage. Graph mutations made through demo capture, editing, approval, or needs-changes actions are intentionally session-only and reset when the page is refreshed. This makes the local demonstration repeatable and prevents the role prototype from silently becoming a second database.

All demo mutations are owned by the page-level graph state so the map, library, counts, node drawer, and approval queue update from the same source. No component maintains a private copy of an asset status.

## 8. Security Boundary

The selector is a presentation control, not authentication. It does not identify a real person, protect API routes, or prevent a technical user from calling an endpoint directly. The UI must not use words such as **secure**, **authorized**, or **protected** for this prototype.

Production role-based access is explicitly out of scope. A later phase must add sign-in, durable user-to-role assignment, server-side permission checks on ingest/edit/review/status routes, audit identity, and database policies before this can be treated as access control.

## 9. Accessibility and Responsive Behavior

- The role selector is keyboard operable and exposes its current choice with accessible button or radio semantics.
- Role is communicated with text, not color alone.
- Restricted-action notices explain who can perform the action without blaming the employee.
- Approval buttons have distinct labels and visible focus treatment.
- The selector collapses to the active role label on narrow screens without hiding the ability to switch.
- Logo images have descriptive alternative text when they carry meaning and empty alternative text when adjacent text already says BrainSquared.
- Existing reduced-motion behavior remains unchanged.

## 10. Error and Empty States

- Invalid stored roles fall back to Employee.
- Demo actions that reference a missing or superseded node make no change and show a short inline message.
- A failed live edit or review request preserves the current state and shows an inline error; it never grants the action optimistically.
- The approval queue has a clear zero-items state.
- If the supplied mark fails to load, text labels remain visible and the graph hub keeps a branded-color fallback.

## 11. Testing and Verification

Add pure tests for role normalization, the capability matrix, local capture, versioned demo edit, approval, needs-changes, missing-node handling, and immutability of graph transitions.

Automated verification must include the existing UI suite, lint, and production build. Localhost browser checks must prove:

1. Employee is the safe default and restricted navigation/actions are absent.
2. Employee capture creates a visible Awaiting approval item.
3. Switching to C-Suite reveals the pending count, queue, review action, and edit controls.
4. Approve and Needs changes update every graph-backed view consistently.
5. A C-Suite edit creates a pending successor while retaining the old version.
6. Switching back to Employee removes restricted controls and exits a restricted screen.
7. The supplied brain mark replaces each small `B²` badge and remains legible on desktop and mobile.
8. No page-level horizontal overflow, runtime error overlay, console error, or warning is introduced.

## 12. Out of Scope

- Real sign-in, passwords, SSO, invitations, or user administration.
- Server-side authorization or database row-level security.
- Durable persistence of demo submissions, edits, or approval decisions.
- Additional roles such as manager, department lead, auditor, or administrator.
- Per-department or per-document permissions.
- GitHub publishing or public hosting.
