# Local Role Access and Logo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace every small `B²` badge with the supplied brain mark and add a functional local Employee/C-Suite role demonstration with employee capture, C-Suite review, versioned demo edits, and centralized capability rules.

**Architecture:** Keep identity and permission policy in a pure `access.ts` module and all local graph mutations in a pure `demo-governance.ts` module. The page remains the single owner of role, view, and graph state; UI components receive role capabilities and mutation callbacks through props. Live API contracts remain unchanged, while demo-mode actions update only in-memory graph state.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, CSS, Node test runner through `tsx`, existing `react-force-graph-2d`, and the user-supplied PNG.

## Global Constraints

- Keep all work local on `feature/brainsquared-light`; do not push, deploy, or alter GitHub.
- This is a presentation-level role switch, not authentication or production authorization.
- Employee is the safe default; malformed or unavailable local storage must resolve to Employee.
- Employees can ask, explore, view insights, and submit knowledge, but cannot edit, approve, run review, or open AI librarians.
- C-Suite can use every existing view plus edit, local approve/needs-changes, and review controls.
- Demo graph changes are in-memory and reset on full refresh; only the selected role persists on the device.
- Live `/api/ingest`, `/api/edit`, and `/api/council` contracts remain unchanged.
- Do not show manual approve/needs-changes controls for live data because there is no authenticated status endpoint.
- Reuse the supplied image faithfully; do not redraw or generate a replacement logo.
- Preserve the light theme, plain-language copy, keyboard operation, reduced-motion behavior, and mobile no-overflow requirement.
- Use shared `KGNode`, `KGEdge`, and `SourceKind` types from `src/lib/types.ts`; do not redefine them.
- Do not add dependencies, database changes, real sign-in, additional roles, or per-department permissions.

---

## File Structure

- Create `src/lib/access.ts`: demo roles, capability matrix, role normalization, and restricted-view checks.
- Create `src/lib/access.test.ts`: safe defaults and exact Employee/C-Suite permissions.
- Create `src/lib/demo-governance.ts`: immutable local capture, decision, and versioned-edit graph transitions.
- Create `src/lib/demo-governance.test.ts`: transition success, failure, and immutability tests.
- Create `src/components/BrandMark.tsx`: one reusable DOM image treatment for the supplied mark.
- Create `src/components/ApprovalQueue.tsx`: C-Suite pending-item list and local decision controls.
- Create `public/brainsquared-mark.png`: unchanged copy of the supplied PNG.
- Modify `src/app/page.tsx`: own role state and all demo graph mutation callbacks.
- Modify `src/components/AppShell.tsx`: role selector, restricted navigation, and pending badge.
- Modify `src/components/AskView.tsx`, `ConversationView.tsx`, `LibraryPanel.tsx`, and `MemoryMapView.tsx`: replace text badges with `BrandMark` and pass governance props.
- Modify `src/components/GraphView.tsx`: draw the supplied mark in the canvas company hub.
- Modify `src/components/CapturePanel.tsx`: deterministic local pending capture in demo mode.
- Modify `src/components/CouncilLog.tsx`: approval queue and role-aware review behavior.
- Modify `src/components/NodeDrawer.tsx`: Employee notice and C-Suite demo/live edit paths.
- Modify `src/app/globals.css`: mark frames, role switch, approval queue, notices, and responsive states.

---

### Task 1: Tested role policy

**Files:**
- Create: `src/lib/access.test.ts`
- Create: `src/lib/access.ts`

**Interfaces:**
- Consumes: view IDs as plain strings so the policy module does not import a React component.
- Produces: `DemoRole`, `RoleCapabilities`, `ROLE_STORAGE_KEY`, `normalizeDemoRole`, `getRoleCapabilities`, and `canAccessView`.

- [ ] **Step 1: Write the failing access-policy tests**

Create literal tests:

```ts
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROLE_STORAGE_KEY,
  canAccessView,
  getRoleCapabilities,
  normalizeDemoRole,
} from './access';

test('unknown stored roles fall back to Employee', () => {
  assert.equal(normalizeDemoRole(undefined), 'employee');
  assert.equal(normalizeDemoRole(null), 'employee');
  assert.equal(normalizeDemoRole('admin'), 'employee');
  assert.equal(normalizeDemoRole('executive'), 'executive');
  assert.equal(ROLE_STORAGE_KEY, 'brainsquared:demo-role:v1');
});

test('Employee can contribute but cannot govern company memory', () => {
  assert.deepEqual(getRoleCapabilities('employee'), {
    canCapture: true,
    canEdit: false,
    canViewLibrarians: false,
    canDecidePending: false,
    canRunReview: false,
  });
  assert.equal(canAccessView('employee', 'librarians'), false);
  assert.equal(canAccessView('employee', 'library'), true);
});

test('C-Suite can use every governance capability', () => {
  assert.deepEqual(getRoleCapabilities('executive'), {
    canCapture: true,
    canEdit: true,
    canViewLibrarians: true,
    canDecidePending: true,
    canRunReview: true,
  });
  assert.equal(canAccessView('executive', 'librarians'), true);
});
```

- [ ] **Step 2: Run the suite and verify the missing-module failure**

Run: `npm run test:ui`

Expected: FAIL because `src/lib/access.ts` does not exist; the existing 16 tests continue to pass.

- [ ] **Step 3: Implement the role policy**

Use these public shapes:

```ts
export type DemoRole = 'employee' | 'executive';

export interface RoleCapabilities {
  canCapture: boolean;
  canEdit: boolean;
  canViewLibrarians: boolean;
  canDecidePending: boolean;
  canRunReview: boolean;
}

export const ROLE_STORAGE_KEY = 'brainsquared:demo-role:v1';
```

Implement `normalizeDemoRole(value: unknown): DemoRole`, returning `executive` only for the exact stored value and Employee otherwise. Implement `getRoleCapabilities(role)` from one immutable `Record<DemoRole, RoleCapabilities>`. Implement `canAccessView(role, view)` so only `librarians` is restricted and only C-Suite can open it.

- [ ] **Step 4: Run the complete UI suite**

Run: `npm run test:ui`

Expected: 19 tests pass with zero failures.

- [ ] **Step 5: Commit Task 1**

```bash
git add src/lib/access.ts src/lib/access.test.ts
git commit -m "test: define local role permissions"
```

### Task 2: Tested local graph governance

**Files:**
- Create: `src/lib/demo-governance.test.ts`
- Create: `src/lib/demo-governance.ts`

**Interfaces:**
- Consumes: `KGNode`, `KGEdge`, and `SourceKind` from `src/lib/types.ts`.
- Produces: `KnowledgeGraph`, `DemoMutationResult`, `DemoCaptureInput`, `DemoEditInput`, `captureDemoKnowledge`, `editDemoKnowledge`, and `decideDemoKnowledge`.

- [ ] **Step 1: Write failing capture tests**

Define a small graph with one approved workflow. Call:

```ts
const captured = captureDemoKnowledge(graph, {
  id: 'demo-capture-1',
  text: 'Customer handoff checklist\nConfirm the owner and next meeting.',
  uploader: 'Alex Employee',
  sourceKind: 'manual',
  createdAt: '2026-08-10T08:00:00.000Z',
});
```

Assert `captured.ok === true`, the original graph is unchanged, and the appended node has this literal contract:

```ts
{
  id: 'demo-capture-1',
  type: 'lesson',
  label: 'Customer handoff checklist',
  content: 'Customer handoff checklist\nConfirm the owner and next meeting.',
  context: 'Submitted by Alex Employee and waiting for C-Suite approval.',
  status: 'pending',
  author: 'Alex Employee',
  source: { kind: 'manual', name: 'Local demo submission' },
  team: 'Back Office',
  created_at: '2026-08-10T08:00:00.000Z',
}
```

Add empty-text and empty-uploader cases expecting `ok === false`, the same graph object, and exact errors `Knowledge text is required.` and `Your name is required.`.

- [ ] **Step 2: Write failing decision tests**

From a graph containing `pending-1`, assert:

```ts
assert.equal(decideDemoKnowledge(graph, 'pending-1', 'approve').graph.nodes[0].status, 'approved');
assert.equal(decideDemoKnowledge(graph, 'pending-1', 'needs_changes').graph.nodes[0].status, 'flagged');
```

Assert missing, approved, and superseded targets return `ok === false` with `This item is no longer waiting for approval.` and do not mutate their input.

- [ ] **Step 3: Write failing versioned-edit tests**

Call `editDemoKnowledge` with an approved asset, a literal new ID, new content/context, editor, and timestamp. Assert the old node becomes superseded, the new node retains type/label/team, has pending status and manual edit source, and exactly one edge is appended:

```ts
{
  id: 'demo-version:workflow-1:workflow-2',
  from_node: 'workflow-1',
  to_node: 'workflow-2',
  type: 'superseded_by',
}
```

Assert missing/superseded nodes and blank content fail without changing the graph.

- [ ] **Step 4: Run the suite and verify the missing-module failure**

Run: `npm run test:ui`

Expected: FAIL because `src/lib/demo-governance.ts` does not exist.

- [ ] **Step 5: Implement exact shared result and input shapes**

```ts
export type KnowledgeGraph = { nodes: KGNode[]; edges: KGEdge[] };

export interface DemoMutationResult {
  ok: boolean;
  graph: KnowledgeGraph;
  nodeId?: string;
  error?: string;
}

export interface DemoCaptureInput {
  id: string;
  text: string;
  uploader: string;
  sourceKind: SourceKind;
  createdAt: string;
}

export interface DemoEditInput {
  nodeId: string;
  newNodeId: string;
  content: string;
  context: string;
  editor: string;
  createdAt: string;
}
```

`captureDemoKnowledge` trims validation fields, takes the first non-empty line for a maximum 64-character label, and appends one lesson without changing edges. `decideDemoKnowledge` replaces only a pending target's status. `editDemoKnowledge` replaces only the old node with a superseded copy, appends the pending version, and appends the exact edge above. Every successful operation returns fresh node/edge arrays; every failure returns the original graph object.

- [ ] **Step 6: Run all tests**

Run: `npm run test:ui`

Expected: all access, governance, conversation, department, and graph tests pass.

- [ ] **Step 7: Commit Task 2**

```bash
git add src/lib/demo-governance.ts src/lib/demo-governance.test.ts
git commit -m "test: define local governance transitions"
```

### Task 3: Supplied brand mark throughout the product

**Files:**
- Create: `public/brainsquared-mark.png`
- Create: `src/components/BrandMark.tsx`
- Modify: `src/components/AppShell.tsx`
- Modify: `src/components/AskView.tsx`
- Modify: `src/components/ConversationView.tsx`
- Modify: `src/components/LibraryPanel.tsx`
- Modify: `src/components/MemoryMapView.tsx`
- Modify: `src/components/GraphView.tsx`
- Modify: `src/app/globals.css`

**Interfaces:**
- Consumes: the exact user asset at `C:\Users\kynaq\AppData\Local\Temp\codex-clipboard-58587575-2c6d-4320-b7c1-3c7ed6602e7f.png`.
- Produces: `BrandMarkProps` and one consistent `/brainsquared-mark.png` asset used by DOM and canvas renderers.

- [ ] **Step 1: Copy the supplied image unchanged**

Run:

```powershell
Copy-Item -LiteralPath 'C:\Users\kynaq\AppData\Local\Temp\codex-clipboard-58587575-2c6d-4320-b7c1-3c7ed6602e7f.png' -Destination 'public\brainsquared-mark.png'
```

Verify with `Get-Item` that the destination exists and has the same byte length as the source.

- [ ] **Step 2: Create the reusable DOM mark**

Export:

```ts
export interface BrandMarkProps {
  size?: number;
  className?: string;
  alt?: string;
}
```

`BrandMark` renders a fixed-size `.brainsquared-mark` frame containing `next/image` with `src="/brainsquared-mark.png"`, square width/height, `objectFit: 'cover'`, and centered positioning. Default size is 38 and default alt is empty. The square crop automatically removes the source image's narrow left-edge artifact while preserving the black/cyan artwork.

- [ ] **Step 3: Replace every DOM `B²` badge**

Import `BrandMark` and replace the text badges at:

- `AppShell` sidebar brand;
- `AskView` hero input;
- `ConversationView` header, every assistant avatar, and composer;
- `LibraryPanel` All departments tab;
- `MemoryMapView` Company view selector.

Keep adjacent BrainSquared text labels. Use `alt=""` when adjacent text already names BrainSquared and `alt="BrainSquared"` only when the mark stands alone.

- [ ] **Step 4: Draw the mark in the canvas company hub**

In `GraphView`, add `companyMark: HTMLImageElement | null` state and an effect that loads `/brainsquared-mark.png`. In the company-node drawing branch, retain the teal glow and white circular border, clip to the center circle, and draw a centered square crop using the image's smaller natural dimension. When the image is unavailable, fill the center with `#071617`; do not render `B²` fallback text.

- [ ] **Step 5: Add mark sizing and clipping styles**

Add `.brainsquared-mark` and `.brainsquared-mark img` rules for a black rounded frame, hidden overflow, `object-fit: cover`, and centered positioning. Update old badge selectors so layout sizes remain stable without their text-color/font rules. Do not change the full wordmark in Living Thought or the sidebar footer.

- [ ] **Step 6: Verify compilation and existing behavior**

Run: `npm run test:ui`

Run: `npm run build`

Expected: all tests pass and Next.js compiles every modified component and canvas image branch.

- [ ] **Step 7: Commit Task 3**

```bash
git add public/brainsquared-mark.png src/components/BrandMark.tsx src/components/AppShell.tsx src/components/AskView.tsx src/components/ConversationView.tsx src/components/LibraryPanel.tsx src/components/MemoryMapView.tsx src/components/GraphView.tsx src/app/globals.css
git commit -m "feat: use the BrainSquared mark throughout"
```

### Task 4: Role selector and restricted navigation

**Files:**
- Modify: `src/app/page.tsx`
- Modify: `src/components/AppShell.tsx`
- Modify: `src/app/globals.css`

**Interfaces:**
- Consumes: `DemoRole`, `ROLE_STORAGE_KEY`, `normalizeDemoRole`, `getRoleCapabilities`, and `canAccessView` from Task 1.
- Produces: page-owned role state and `AppShell` props `role`, `pendingCount`, and `onRoleChange`.

- [ ] **Step 1: Own and restore the role in `page.tsx`**

Add `const [role, setRole] = useState<DemoRole>('employee')`. In a mount effect, read `ROLE_STORAGE_KEY`, normalize it, and set the result. Implement:

```ts
function changeRole(nextRole: DemoRole) {
  setRole(nextRole);
  try { window.localStorage.setItem(ROLE_STORAGE_KEY, nextRole); } catch { /* device preference is optional */ }
  if (!canAccessView(nextRole, view)) setView('ask');
}
```

Derive `pendingCount` from active asset nodes whose status is pending. Pass role, count, and callback to `AppShell`.

- [ ] **Step 2: Filter navigation from centralized capabilities**

Extend `AppShell` props with:

```ts
role: DemoRole;
pendingCount: number;
onRoleChange: (role: DemoRole) => void;
```

Filter `NAV_ITEMS` through `canAccessView(role, id)`. Use `pendingCount` as the AI librarians badge for C-Suite; retain the library knowledge count. Never render the restricted entry for Employee.

- [ ] **Step 3: Add the header role selector**

Render a `.role-switcher` labelled **Viewing as** with two buttons, Employee and C-Suite. Each button uses `aria-pressed`. The active C-Suite option includes a small **Management** caption on desktop. Clicking changes the role without navigation unless the current screen becomes restricted.

- [ ] **Step 4: Add responsive role-switch styles**

Keep the selector aligned with search and data-mode controls on desktop. Below 820px hide the **Viewing as** and **Management** helper labels but keep both role buttons and both role names visible. Below 560px reduce button padding and font size without removing either role label.

- [ ] **Step 5: Verify type and production compilation**

Run: `npm run test:ui`

Run: `npm run lint`

Run: `npm run build`

Expected: tests pass, lint reports zero errors, and both role branches compile.

- [ ] **Step 6: Commit Task 4**

```bash
git add src/app/page.tsx src/components/AppShell.tsx src/app/globals.css
git commit -m "feat: add the local workspace role switch"
```

### Task 5: Employee capture and C-Suite governance UI

**Files:**
- Create: `src/components/ApprovalQueue.tsx`
- Modify: `src/app/page.tsx`
- Modify: `src/components/CapturePanel.tsx`
- Modify: `src/components/CouncilLog.tsx`
- Modify: `src/components/MemoryMapView.tsx`
- Modify: `src/components/NodeDrawer.tsx`
- Modify: `src/app/globals.css`

**Interfaces:**
- Consumes: Task 1 capabilities and Task 2 graph transitions.
- Produces: page callbacks `onDemoCapture`, `onDemoEdit`, and `onDemoDecision`; `ApprovalQueueProps`; role-aware capture, edit, approval, and review behavior.

- [ ] **Step 1: Add page-owned demo mutation callbacks**

Create monotonic `demoIdCounter` state in a ref. Generate IDs as `demo-${Date.now()}-${counter}` and timestamps with `new Date().toISOString()`.

Implement synchronous callbacks:

```ts
onDemoCapture(input: { text: string; uploader: string; sourceKind: SourceKind }): string | null
onDemoEdit(input: { nodeId: string; content: string; context: string; editor: string }): string | null
onDemoDecision(nodeId: string, decision: 'approve' | 'needs_changes'): string | null
```

Each callback runs the corresponding pure transition against the current graph and updates page graph state on success. Capture and edit return the created ID or `null`. Decision returns `null` on success and the exact transition error string on failure. Do not store demo graph changes in local storage.

- [ ] **Step 2: Make Add Knowledge functional in demo mode**

Extend `CapturePanel` props with `dataMode` and `onDemoCapture`. In `submit`, validate current fields as before. When `dataMode !== 'live'`, call `onDemoCapture`, clear the text on success, and show local result copy: **Added to company memory and waiting for C-Suite approval.** Do not call `onDone` or `/api/ingest` in demo mode because the page callback already updated the graph and a refetch would erase session-only demo data. Live mode retains the existing request body, `onDone`, and result behavior.

- [ ] **Step 3: Create the approval queue**

Export:

```ts
export interface ApprovalQueueProps {
  pending: KGNode[];
  canDecide: boolean;
  dataMode: 'loading' | 'live' | 'demo';
  onDecision: (nodeId: string, decision: 'approve' | 'needs_changes') => string | null;
}
```

Render `<section id="approval-queue">` with heading **Waiting for approval**, a pending count, and cards containing type, team, label, and context/content. In demo mode with `canDecide`, render **Approve** and **Needs changes** buttons. In live mode, omit the buttons and render **Manual approval will be available after secure sign-in is connected.** Keep one local inline error string and clear it after a successful decision. Render **Nothing is waiting for approval.** for zero items.

- [ ] **Step 4: Integrate the queue and review action**

Extend `CouncilLog` with role, dataMode, and decision callback props. Derive capabilities, render `ApprovalQueue` above the librarian roles, and guard `runCouncil` with `canRunReview`. In demo mode, `runCouncil` calls `document.getElementById('approval-queue')?.scrollIntoView({ block: 'start' })` and does not fetch. In live mode, preserve the existing `POST /api/council` request and show an inline error when the response is not OK or throws.

- [ ] **Step 5: Gate and implement versioned editing**

Extend `MemoryMapView` and `NodeDrawer` props with role, dataMode, and `onDemoEdit`. In `NodeDrawer`, compute `canEdit` from the centralized capabilities. Employee receives the exact notice **C-Suite approval is required to edit company knowledge.** C-Suite receives **Improve this knowledge** for editable assets.

In `save`, demo mode calls `onDemoEdit` and jumps to the new ID. Live mode preserves `/api/edit`. Add one inline error state for blank inputs, failed demo transitions, non-OK live responses, and thrown live requests. Keep the old version visible and the new version pending.

- [ ] **Step 6: Wire all page props**

Pass role, dataMode, and callbacks from `page.tsx` to `CapturePanel`, `CouncilLog`, and `MemoryMapView`. Render `CouncilLog` only when `canAccessView(role, 'librarians')`; the role-change redirect prevents a stale restricted screen. Keep Ask, Library, Insights, highlighting, and data fetching unchanged.

- [ ] **Step 7: Add approval, notice, and mobile styles**

Add light-theme styles for the approval section, pending cards, count pill, approve and needs-changes buttons, Employee permission notice, live-mode note, and inline errors. At widths below 720px stack card content and actions, allow all text to wrap, and add `min-width: 0` to flex/grid children. Preserve visible focus and status text.

- [ ] **Step 8: Run the full automated suite**

Run: `npm run test:ui`

Run: `npm run lint`

Run: `npm run build`

Expected: all tests pass, ESLint reports no errors, and the production build completes.

- [ ] **Step 9: Commit Task 5**

```bash
git add src/components/ApprovalQueue.tsx src/app/page.tsx src/components/CapturePanel.tsx src/components/CouncilLog.tsx src/components/MemoryMapView.tsx src/components/NodeDrawer.tsx src/app/globals.css
git commit -m "feat: add local role-aware governance"
```

### Task 6: Localhost verification and handoff

**Files:**
- Modify only files required by issues found during verification.

**Interfaces:**
- Produces: a verified local-only role demonstration left running at `http://localhost:3000`.

- [ ] **Step 1: Run fresh automated verification**

Run: `npm run lint`

Run: `npm run test:ui`

Run: `npm run build`

Expected: lint exits zero, all tests pass with zero failures, and the build exits zero. On Windows, stop only the verified port-3000 development process before production build if it locks `.next`, then restart it afterward.

- [ ] **Step 2: Refresh the local development server**

Use the existing feature-worktree process if healthy. Otherwise start hidden `next dev` with `NEXT_PUBLIC_USE_FALLBACK=1` on port 3000 and retain it. Confirm port 3000 is listening before browser checks.

- [ ] **Step 3: Verify Employee default and brand marks**

Use the visible selector to choose Employee, reload, and verify Employee remains active. The pure access test proves Employee is also the default for absent or malformed storage. Confirm AI librarians is absent; Ask, Map, Library, Add Knowledge, and Insights remain. Inspect the sidebar, Ask input, conversation, library company tab, map company selector, and graph center for the supplied cyan brain mark with no `B²` text badge.

- [ ] **Step 4: Verify the local capture-to-approval flow**

As Employee, submit a short local note and verify **Added to company memory and waiting for C-Suite approval.** appears. Confirm the item is visible as pending in the library/map. Switch to C-Suite and verify AI librarians appears with pending count. Open it and approve the item; verify the pending count drops and its status becomes approved everywhere.

- [ ] **Step 5: Verify needs-changes and versioned edit**

Create a second demo item and mark it **Needs changes**; verify flagged status and no deletion. Open an approved asset as C-Suite, edit it, and verify the old item becomes superseded, the new version is pending, and a superseded-by connection exists. Approve the new version through the queue.

- [ ] **Step 6: Verify role restriction and persistence**

While on AI librarians, switch to Employee and verify Ask BrainSquared opens automatically. Open a knowledge detail and verify the Employee permission notice appears without an edit button. Reload and verify Employee remains selected. Switch to C-Suite, reload, and verify C-Suite remains selected while session-only demo graph mutations reset.

- [ ] **Step 7: Verify responsive layout and runtime health**

At a desktop viewport near 900 x 700 and mobile near 390 x 844, verify the role selector, pending cards, mark frames, drawers, and action buttons do not cause page-level horizontal overflow. Confirm one meaningful app, no Next.js error overlay, and no browser console error or warning. Reset temporary viewport overrides.

- [ ] **Step 8: Fix observed defects through the appropriate loop**

For access or graph-transition defects, add a failing case to the relevant pure test file, verify failure, make the smallest correction, and rerun the full suite. For visual-only defects, patch the responsible component/CSS and repeat the exact browser check that exposed the issue.

- [ ] **Step 9: Leave the local preview ready and record repository state**

Leave one deliverable tab open at `http://localhost:3000` in C-Suite approval-queue view with one pending item visible. Run `git diff --check` and `git status --short --branch`. Expected: no whitespace errors and a clean `feature/brainsquared-light` worktree after any final verification-fix commit.
