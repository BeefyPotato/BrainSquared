# BrainSquared Light Experience Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and launch a polished local BrainSquared demo with a 2.2-second Living Thought entry, a welcoming light dashboard, and a searchable, filterable, explainable knowledge map.

**Architecture:** Preserve the current Next.js client-side data and API contracts. Add focused presentation components around the existing panels, extract pure graph-view helpers for test-first development, and keep graph canvas rendering inside `GraphView`. Use the bundled fallback snapshot automatically whenever the live backend is unavailable so the localhost visual is complete without credentials.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, CSS, Canvas 2D, `react-force-graph-2d`, Node test runner through `tsx`.

## Global Constraints

- Use the exact entry copy: “BrainSquared will answer whatever is on your mind right now.”
- Auto-transition after approximately 2.2 seconds; click, tap, or keypress advances immediately.
- Respect `prefers-reduced-motion` and never use color as the only status cue.
- Preserve all existing API routes, Supabase contracts, graph types, and agent pipeline behavior.
- Show the bundled snapshot as “Demo data” when live services are absent or fail.
- Preserve required node status/type colors from `AGENTS.md`.
- Use plain-language, nontechnical interface copy.
- Keep the experience local-only; do not add hosting or external services.

---

## File Structure

- Create `src/lib/graph-ui.ts`: pure graph search, category, focus, and connection-trail helpers.
- Create `src/lib/graph-ui.test.ts`: behavior tests for all graph-view helpers.
- Create `src/components/LivingThoughtIntro.tsx`: timed and dismissible Canvas-based entry.
- Create `src/components/AppShell.tsx`: responsive navigation and page header.
- Create `src/components/AskView.tsx`: question-first home, suggestion cards, and recent device-local questions.
- Create `src/components/MemoryMapView.tsx`: map heading, search, filters, explanation, and node drawer composition.
- Create `src/components/ConnectionTrail.tsx`: plain-language relationship list for a selected node.
- Modify `src/components/GraphView.tsx`: controlled filters, focus behavior, zoom/fit/reset controls, and improved labeling.
- Modify `src/components/NodeDrawer.tsx`: include connection trails and friendly headings without changing edit behavior.
- Modify `src/components/theme.ts`: refined ivory/cyan tokens and component styles.
- Modify `src/app/page.tsx`: entry state, demo fallback, navigation, and new view composition.
- Modify `src/app/globals.css`: layout, animation, responsive, focus, and reduced-motion rules.
- Modify `src/app/layout.tsx`: corrected BrainSquared metadata and light color scheme.
- Modify `package.json`: add the focused UI test command.
- Add `public/brainsquared-logo.png`: supplied BrainSquared artwork.

---

### Task 1: Tested graph exploration helpers

**Files:**
- Create: `src/lib/graph-ui.test.ts`
- Create: `src/lib/graph-ui.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: `KGNode`, `KGEdge`, and `NodeType` from `src/lib/types.ts`.
- Produces: `GraphCategory`, `filterGraphNodes`, `getFocusIds`, and `buildConnectionTrail`.

- [ ] **Step 1: Add the failing graph-helper tests**

Create table-driven tests with real `KGNode`/`KGEdge` fixtures. The production changes these tests catch are: case-sensitive or content-blind search, incorrect category membership, missing neighbor IDs in focus mode, and unexplained provenance edges.

```ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildConnectionTrail, filterGraphNodes, getFocusIds } from './graph-ui';

test('search matches labels, context, authors, and teams without case sensitivity', () => {
  assert.deepEqual(filterGraphNodes(nodes, 'SENIOR REVIEW', ['knowledge']).map(n => n.id), ['wf-review']);
});

test('focus includes the selected node and both incoming and outgoing neighbors', () => {
  assert.deepEqual(getFocusIds('wf-review', edges).sort(), ['person-sarah', 'std-review', 'wf-review']);
});

test('connection trail translates graph edges into plain language', () => {
  assert.deepEqual(buildConnectionTrail('wf-review', nodes, edges).map(item => item.label), [
    'Created by Sarah Chen',
    'Checked against Senior review standard',
  ]);
});
```

- [ ] **Step 2: Verify the tests fail for the missing module**

Run: `npm run test:ui`

Expected: FAIL because `src/lib/graph-ui.ts` does not exist.

- [ ] **Step 3: Implement the pure helpers**

Implement exact category membership:

```ts
export type GraphCategory = 'all' | 'knowledge' | 'people' | 'projects' | 'sources' | 'activity';

const CATEGORY_TYPES: Record<Exclude<GraphCategory, 'all'>, NodeType[]> = {
  knowledge: ['prompt', 'workflow', 'agent_config', 'lesson', 'decision', 'standard'],
  people: ['person'],
  projects: ['project'],
  sources: ['source'],
  activity: ['agent_action'],
};
```

Search across `label`, `content`, `context`, `author`, and `team`. Filtering accepts multiple categories and treats an empty category array as `all`. `getFocusIds` returns the selected node plus every one-hop edge endpoint. `buildConnectionTrail` returns `{id, relatedNodeId, label, edgeType}` items with friendly verbs for all eight edge types and de-duplicates repeated relationships.

- [ ] **Step 4: Verify graph-helper tests pass**

Run: `npm run test:ui`

Expected: PASS with zero failures.

- [ ] **Step 5: Commit Task 1**

```bash
git add package.json package-lock.json src/lib/graph-ui.ts src/lib/graph-ui.test.ts
git commit -m "test: define knowledge map exploration behavior"
```

### Task 2: Living Thought entry and brand asset

**Files:**
- Create: `src/components/LivingThoughtIntro.tsx`
- Add: `public/brainsquared-logo.png`
- Modify: `src/app/globals.css`

**Interfaces:**
- Consumes: `onComplete: () => void`.
- Produces: an accessible full-screen brand transition that completes once.

- [ ] **Step 1: Add the Living Thought component**

Use a Canvas 2D animation with three cubic waves (turquoise, coral, gold), soft radial glows, and six white/cyan nodes. Overlay sentence fragments with CSS animation delays so they assemble into the exact required sentence. Use `requestAnimationFrame`, a 2200 ms timeout, and a single guarded `complete()` callback. Register `pointerdown` and `keydown` listeners for immediate advance and clean up all listeners, frames, and timeout on unmount.

- [ ] **Step 2: Add reduced-motion and transition styles**

Add `.living-thought`, `.living-word`, `.living-canvas`, `.intro-exit`, and dashboard entrance classes. Under `prefers-reduced-motion: reduce`, hide the canvas travel and show the full sentence immediately before a short opacity transition.

- [ ] **Step 3: Add the supplied logo asset**

Copy `C:\Users\kynaq\Downloads\brainsquared logo.png` to `public/brainsquared-logo.png`. Render it through `next/image` inside a dark rounded brand capsule on the intro so the supplied white wordmark stays legible.

- [ ] **Step 4: Build-check the component in isolation through Next.js compilation**

Run: `npm run build`

Expected: successful TypeScript and production compilation.

- [ ] **Step 5: Commit Task 2**

```bash
git add public/brainsquared-logo.png src/components/LivingThoughtIntro.tsx src/app/globals.css
git commit -m "feat: add Living Thought brand entry"
```

### Task 3: Light application shell and Ask BrainSquared home

**Files:**
- Create: `src/components/AppShell.tsx`
- Create: `src/components/AskView.tsx`
- Modify: `src/app/page.tsx`
- Modify: `src/components/theme.ts`
- Modify: `src/app/globals.css`
- Modify: `src/app/layout.tsx`

**Interfaces:**
- `AppShell` consumes `activeView`, `onViewChange`, `counts`, `dataMode`, and `children`.
- `AskView` consumes the graph and `onHighlight(ids: string[])`; it uses the existing `/api/task` payload unchanged.
- `page.tsx` produces the single shared graph state and view navigation.

- [ ] **Step 1: Implement the responsive light shell**

Replace the dark sidebar with an ivory surface, small turquoise B² mark, clear six-item navigation, and active cyan pill. Use the existing icon set. The header shows the active section, a `⌘ K`-style search affordance, knowledge count, and either “Live memory” or “Demo data.” At narrow widths, collapse navigation behind an accessible menu button.

- [ ] **Step 2: Implement Ask BrainSquared**

Compose a centered greeting, large rounded input, four realistic question starters, and the existing recommendation response behavior. Use these starters:

```ts
[
  'What should I reuse for a retail market-entry study?',
  'Which workflows need a senior review?',
  'What has the Strategy team learned recently?',
  'Show me the most trusted client research prompt.',
]
```

Store only the last five submitted question strings in `localStorage` under `brainsquared:recent-questions`. Guard browser storage access in `useEffect` to avoid hydration differences. Include a Clear action.

- [ ] **Step 3: Recompose the page and fallback behavior**

Show `LivingThoughtIntro` until completion, then render `AppShell`. Default to Ask BrainSquared. If `NEXT_PUBLIC_USE_FALLBACK=1`, use the snapshot directly. Otherwise attempt `getGraph()`; on failure or an empty result, load `/fallback-snapshot.json` and set `dataMode='demo'`. Preserve the realtime subscription only in live mode.

- [ ] **Step 4: Refine theme and metadata**

Set warm ivory `#f7faf9`, white surfaces, ink `#10292b`, muted `#5b7272`, turquoise `#08aeb1`, pale cyan `#e5f8f7`, and subtle blue-green shadows while retaining all required graph status colors. Update metadata title to `BrainSquared — Ask your company memory` and description to plain-language product copy.

- [ ] **Step 5: Verify helper tests and compilation**

Run: `npm run test:ui`

Expected: PASS.

Run: `npm run build`

Expected: successful production build.

- [ ] **Step 6: Commit Task 3**

```bash
git add src/app/page.tsx src/app/layout.tsx src/app/globals.css src/components/AppShell.tsx src/components/AskView.tsx src/components/theme.ts
git commit -m "feat: redesign BrainSquared home and navigation"
```

### Task 4: Searchable, filterable, explainable knowledge map

**Files:**
- Create: `src/components/MemoryMapView.tsx`
- Create: `src/components/ConnectionTrail.tsx`
- Modify: `src/components/GraphView.tsx`
- Modify: `src/components/NodeDrawer.tsx`
- Modify: `src/app/globals.css`

**Interfaces:**
- `MemoryMapView` consumes `graph`, `selectedNodeId`, `onSelectNode`, and `initialHighlightIds`.
- `GraphView` continues to consume graph data and node-click behavior, and adds `focusIds?: string[]`.
- `ConnectionTrail` consumes `nodeId`, `nodes`, `edges`, and `onJump`.

- [ ] **Step 1: Build the map frame and filtering controls**

Add a plain heading (“Explore how your company thinks”), explanatory copy, search field, six category chips, a collapsible “How to read this map” card, and an accessible results list. Use `filterGraphNodes` to derive visible nodes and keep only edges whose endpoints are visible.

- [ ] **Step 2: Add focus mode and connection trails**

When a node is selected, compute `getFocusIds` and dim unrelated nodes. Provide “Focus on this” and “Show everything” actions. Render `ConnectionTrail` inside the drawer using `buildConnectionTrail`; clicking a related item selects that node.

- [ ] **Step 3: Improve canvas controls and labels**

Add buttons that call `zoom`, `zoomToFit`, and `centerAt` through the existing force-graph ref. Increase label priority for selected, focused, knowledge, and person nodes; show small nodes without permanent labels until hover. Keep arrows off and use fine curved links to avoid visual noise. Add `aria-label` values to every map control.

- [ ] **Step 4: Add map-responsive styling**

Use a large rounded canvas with a subtle CSS dot grid, a floating white control rail, and bottom category/help treatment. On mobile sizes, place search and chips above the canvas and controls in a horizontal bottom bar.

- [ ] **Step 5: Verify graph helpers and production build**

Run: `npm run test:ui`

Expected: PASS.

Run: `npm run build`

Expected: successful compilation with no type errors.

- [ ] **Step 6: Commit Task 4**

```bash
git add src/components/MemoryMapView.tsx src/components/ConnectionTrail.tsx src/components/GraphView.tsx src/components/NodeDrawer.tsx src/app/globals.css
git commit -m "feat: make the company memory map easy to explore"
```

### Task 5: Supporting view polish and plain-language copy

**Files:**
- Modify: `src/components/CapturePanel.tsx`
- Modify: `src/components/CouncilLog.tsx`
- Modify: `src/components/LibraryPanel.tsx`
- Modify: `src/components/AnalyticsPanel.tsx`
- Modify: `src/app/page.tsx`
- Modify: `src/app/globals.css`

**Interfaces:**
- Preserve all current panel props and network payloads.
- `page.tsx` maps navigation labels to the existing panels.

- [ ] **Step 1: Rename and reframe the supporting destinations**

Use “Add knowledge,” “AI librarians,” and “Insights” in navigation and headings while retaining backend names in code. Add one-sentence, nontechnical explanations to every view.

- [ ] **Step 2: Apply the shared light card language**

Unify borders, radii, shadows, spacing, empty states, status chips, and buttons. Keep existing edit, upload, review, and analytics behaviors unchanged. On AI librarians, present Scribe, Curator, and Auditor as role cards and label the main action “Review company memory.”

- [ ] **Step 3: Verify lint, tests, and build**

Run: `npm run lint`

Expected: zero ESLint errors.

Run: `npm run test:ui`

Expected: PASS.

Run: `npm run build`

Expected: successful production build.

- [ ] **Step 4: Commit Task 5**

```bash
git add src/app/page.tsx src/app/globals.css src/components/CapturePanel.tsx src/components/CouncilLog.tsx src/components/LibraryPanel.tsx src/components/AnalyticsPanel.tsx
git commit -m "style: polish BrainSquared supporting views"
```

### Task 6: Local launch and browser verification

**Files:**
- Modify only files required by issues found during verification.

**Interfaces:**
- Produces a healthy local URL and verified user journey.

- [ ] **Step 1: Start the local demo in fallback mode**

Run the development server with `NEXT_PUBLIC_USE_FALLBACK=1` using the repository's existing `npm run dev` command and retain the process.

Expected: a healthy localhost URL printed by Next.js.

- [ ] **Step 2: Inspect the complete desktop journey in the browser**

Verify the exact entry sentence, automatic transition, immediate click/key advance, default Ask view, each navigation destination, suggestion-to-answer interaction state, map search, category chips, focus mode, connection trail, zoom/fit/reset controls, and selected-node drawer. Check the browser console for runtime errors.

- [ ] **Step 3: Inspect responsive and reduced-motion layouts**

Verify a mobile-sized viewport, sidebar/menu behavior, single-column cards, map toolbar wrapping, visible focus states, and reduced-motion behavior.

- [ ] **Step 4: Fix any observed issue with a failing test when it affects pure behavior**

For graph filtering, focus, or connection trail bugs, add a failing case to `graph-ui.test.ts`, confirm the failure, implement the fix, and confirm the test passes. For visual-only issues, patch the smallest component or CSS rule and repeat the browser check.

- [ ] **Step 5: Run final verification**

Run: `npm run lint`

Run: `npm run test:ui`

Run: `npm run build`

Expected: all commands exit successfully with zero failures.

- [ ] **Step 6: Record final state**

Run: `git status --short` and `git diff --check`.

Expected: no uncommitted implementation files and no whitespace errors.

