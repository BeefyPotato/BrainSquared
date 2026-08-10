# Department Constellation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the demo’s three consulting teams with seven broad company departments and present the knowledge map as an approachable light radial constellation, with the library categorized by the same departments.

**Architecture:** Keep `KGNode.team` and all backend contracts unchanged, treating `team` as the department owner in the presentation layer. Add one pure department module for normalization, filtering, grouping, cross-department detection, summaries, and deterministic radial coordinates; use those helpers in `GraphView`, `MemoryMapView`, and `LibraryPanel`. Synthetic company and department hubs exist only in the graph renderer and are never sent to the API.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, CSS, Canvas 2D, `react-force-graph-2d`, Node test runner through `tsx`.

## Global Constraints

- Use exactly these seven departments: Sales, Marketing, Operations, Customer, Intelligence, Deals, and Back Office.
- “Shared” is a cross-department view, not an eighth owning department.
- Keep the experience light themed and understandable to nontechnical users.
- Preserve all existing API routes, Supabase contracts, graph types, and agent pipeline behavior.
- Preserve required node status/type colors while making department color the dominant grouping cue in the constellation.
- Respect `prefers-reduced-motion`; color must not be the only department or status cue.
- Keep the experience local-only; do not add hosting, authentication, database tables, or external services.
- Keep the approved Living Thought intro and exact entry copy unchanged.

---

## File Structure

- Create `src/lib/departments.ts`: department constants, metadata, normalization, selection, grouping, shared-node detection, summaries, and radial layout helpers.
- Create `src/lib/departments.test.ts`: pure behavior tests for department logic and layout stability.
- Modify `package.json`: run both graph and department test files from `test:ui`.
- Modify `data/seed.json`: assign every seeded node to one of the seven departments.
- Modify `public/fallback-snapshot.json`: mirror the seven-department assignments used by the local demo.
- Modify `src/components/GraphView.tsx`: render the company hub, department hubs, radial branches, department labels, and department-focused motion.
- Modify `src/components/MemoryMapView.tsx`: own the department selector, focus state, shared view, and department health strip.
- Modify `src/components/LibraryPanel.tsx`: add department tabs, grouped All view, Shared view, and department-scoped search.
- Modify `src/components/AskView.tsx`: replace the obsolete Strategy starter with a valid department question.
- Modify `src/app/globals.css`: style the constellation, department controls, health summaries, grouped library, responsive view, and reduced-motion behavior.

---

### Task 1: Tested department model and radial layout

**Files:**
- Create: `src/lib/departments.test.ts`
- Create: `src/lib/departments.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: `KGNode`, `KGEdge`, and `ASSET_TYPES` from `src/lib/types.ts`.
- Produces: `DEPARTMENTS`, `Department`, `DepartmentSelection`, `DEPARTMENT_META`, `normalizeDepartment`, `isSharedNode`, `filterByDepartment`, `groupAssetsByDepartment`, `getDepartmentSummaries`, and `buildConstellationLayout`.

- [ ] **Step 1: Extend the UI test command and write failing department tests**

Set the package script to:

```json
"test:ui": "tsx --test src/lib/*.test.ts"
```

Create fixtures with Sales, Marketing, Operations, Customer, Intelligence, Deals, Back Office, a null team, and one edge joining Sales to Marketing. Add these exact assertions:

```ts
assert.deepEqual(DEPARTMENTS, [
  'Sales', 'Marketing', 'Operations', 'Customer',
  'Intelligence', 'Deals', 'Back Office',
]);
assert.equal(normalizeDepartment(null), 'Back Office');
assert.equal(normalizeDepartment('Legacy Team'), 'Back Office');
assert.deepEqual(filterByDepartment(nodes, edges, 'Sales').map((node) => node.id), ['sales-note']);
assert.deepEqual(filterByDepartment(nodes, edges, 'shared').map((node) => node.id), ['sales-note', 'marketing-note']);
assert.deepEqual(Object.keys(groupAssetsByDepartment(nodes)), DEPARTMENTS);
```

Assert that `buildConstellationLayout(nodes)` creates one `company` hub at `{x: 0, y: 0}`, creates seven department hubs in `DEPARTMENTS` order, gives every real node finite coordinates, and returns the same coordinates on repeated calls.

- [ ] **Step 2: Run the tests and confirm the missing module failure**

Run: `npm run test:ui`

Expected: FAIL because `src/lib/departments.ts` does not exist.

- [ ] **Step 3: Implement the department constants and filtering helpers**

Use these public types and metadata:

```ts
export const DEPARTMENTS = [
  'Sales', 'Marketing', 'Operations', 'Customer',
  'Intelligence', 'Deals', 'Back Office',
] as const;

export type Department = typeof DEPARTMENTS[number];
export type DepartmentSelection = 'all' | 'shared' | Department;

export const DEPARTMENT_META: Record<Department, {
  color: string;
  soft: string;
  description: string;
}> = {
  Sales: { color: '#6f63d9', soft: '#eeecff', description: 'How opportunities become revenue' },
  Marketing: { color: '#ef6f9a', soft: '#fff0f5', description: 'How the company reaches its market' },
  Operations: { color: '#04aeb4', soft: '#e6fafa', description: 'How work moves reliably' },
  Customer: { color: '#2f8fd8', soft: '#eaf5fd', description: 'How customers are supported and retained' },
  Intelligence: { color: '#8b6cc7', soft: '#f3effc', description: 'How evidence becomes insight' },
  Deals: { color: '#d65a9b', soft: '#fcecf5', description: 'How opportunities are assessed and closed' },
  'Back Office': { color: '#c5902e', soft: '#fff6df', description: 'How the company stays supported' },
};
```

`normalizeDepartment` returns an exact approved department or `Back Office`. `isSharedNode` returns true when a node has an edge to a node with a different normalized department. `filterByDepartment` returns all nodes for `all`, owner matches for a department, and cross-department nodes for `shared`. `groupAssetsByDepartment` returns a record with all seven keys in approved order and only active asset types.

- [ ] **Step 4: Implement summaries and deterministic coordinates**

Export these shapes:

```ts
export interface DepartmentSummary {
  department: Department;
  itemCount: number;
  approvedCount: number;
  sharedCount: number;
  recentCount: number;
  gapLabel: string;
}

export interface ConstellationPosition {
  id: string;
  department: Department | 'company';
  kind: 'company' | 'department' | 'item';
  x: number;
  y: number;
}
```

`getDepartmentSummaries` counts active assets, approved assets, and shared items; `recentCount` uses `created_at` only when present and within 30 days of the newest graph timestamp, avoiding `Date.now()` so demo output is stable. `gapLabel` is `No saved knowledge yet` for zero items, `A good place to add more` for one or two, and `Knowledge is taking shape` otherwise.

`buildConstellationLayout` places the company at the origin, department hubs on a radius of 190 beginning at -90 degrees, and each department’s items along three deterministic branch rays inside that department’s 360/7-degree sector. Sort items by `id` before assigning rays, use radii 265, 330, and 395, and never use random values.

- [ ] **Step 5: Run the department and existing graph tests**

Run: `npm run test:ui`

Expected: all graph and department tests PASS with zero failures.

- [ ] **Step 6: Commit the department model**

```bash
git add package.json src/lib/departments.ts src/lib/departments.test.ts
git commit -m "test: define department constellation behavior"
```

### Task 2: Seven-department demo content

**Files:**
- Modify: `data/seed.json`
- Modify: `public/fallback-snapshot.json`
- Modify: `src/lib/departments.test.ts`
- Modify: `src/components/AskView.tsx`

**Interfaces:**
- Consumes: the approved `Department` values from Task 1.
- Produces: local seed and fallback datasets in which every node has a valid department and each department owns at least one reusable knowledge item.

- [ ] **Step 1: Add failing dataset validation tests**

Load both JSON files with `readFileSync` and assert:

```ts
for (const graph of [seedGraph, fallbackGraph]) {
  assert.equal(graph.nodes.every((node) => DEPARTMENTS.includes(node.team as Department)), true);
  const assetDepartments = new Set(
    graph.nodes.filter((node) => ASSET_TYPES.includes(node.type)).map((node) => node.team),
  );
  assert.deepEqual([...DEPARTMENTS].filter((department) => !assetDepartments.has(department)), []);
}
```

Run: `npm run test:ui`

Expected: FAIL because the current datasets use Strategy, Diligence, and Digital.

- [ ] **Step 2: Remap the seeded nodes by business meaning**

Apply this exact ownership mapping to both JSON files:

```ts
const departmentByNodeId = {
  'p-antran': 'Back Office', 'p-minhle': 'Sales', 'p-sarahchen': 'Deals',
  'p-davidosei': 'Operations', 'p-linhpham': 'Customer', 'p-priyanair': 'Marketing',
  'proj-falcon': 'Marketing', 'proj-harbor': 'Deals',
  'pr-client-research': 'Marketing', 'pr-proposal-draft': 'Sales',
  'pr-interview-synth': 'Intelligence', 'pr-swot-gen': 'Marketing',
  'wf-fasttrack': 'Operations', 'wf-dd-datapack': 'Deals',
  'wf-content-qa': 'Operations', 'ac-extraction-agent': 'Intelligence',
  'ls-registry-hallucination': 'Intelligence', 'ls-old-market-data': 'Marketing',
  'ls-translation-tone': 'Customer', 'ls-agent-context-limit': 'Intelligence',
  'st-no-client-names': 'Customer', 'st-cite-sources': 'Intelligence',
  'st-approved-data': 'Deals', 'dc-default-model': 'Back Office',
  'dc-proposal-template': 'Sales', 'dc-ai-disclosure': 'Customer',
  'src-falcon-chat': 'Marketing',
} satisfies Record<string, Department>;
```

Do not change node IDs or edges. Preserve `created_at` values in the fallback snapshot.

- [ ] **Step 3: Replace obsolete department copy**

In `AskView.tsx`, replace `What has the Strategy team learned recently?` with `What has the Customer team learned recently?`.

- [ ] **Step 4: Verify dataset tests**

Run: `npm run test:ui`

Expected: all tests PASS, including seven valid asset departments in both JSON files.

- [ ] **Step 5: Commit the demo data**

```bash
git add data/seed.json public/fallback-snapshot.json src/lib/departments.test.ts src/components/AskView.tsx
git commit -m "feat: organize demo knowledge by department"
```

### Task 3: Light radial constellation renderer

**Files:**
- Modify: `src/components/GraphView.tsx`
- Modify: `src/app/globals.css`

**Interfaces:**
- Consumes: `buildConstellationLayout`, `DEPARTMENT_META`, `Department`, graph data, `activeDepartment`, and existing highlight/focus IDs.
- Produces: `onDepartmentSelect(department: Department | 'all')`; synthetic hub clicks never call `onNodeClick`.

- [ ] **Step 1: Extend the controlled graph interface**

Add props:

```ts
activeDepartment: DepartmentSelection;
onDepartmentSelect: (department: DepartmentSelection) => void;
```

Define an internal `ConstellationNode` with `kind: 'company' | 'department' | 'item'`, `department`, `fx`, and `fy`. Build graph data from the pure layout positions. Add one synthetic company hub, seven department hubs, one company-to-department link per department, and one department-to-item link per real node; retain existing real edges as lighter secondary links.

- [ ] **Step 2: Render the hierarchy clearly on the canvas**

Render the company hub as a 23px turquoise circle with a white `B²` label. Render department hubs as 9px rings using `DEPARTMENT_META[department].color` and a small icon-free dot at the center. Render real items at the existing type-based radii but color their outer halo with their department color and their inner dot with the existing status/type color.

Draw department names outside the ring in uppercase 12px semibold text, with `${count} items` below in 9px muted text. Use text labels as well as color so every branch remains identifiable without color perception.

- [ ] **Step 3: Add department lens behavior**

When `activeDepartment` is a department, show its items and shared cross-department links at full opacity and render unrelated branches at 0.08 opacity. When it is `shared`, emphasize only cross-department real edges and their endpoint nodes. Clicking a department hub calls `onDepartmentSelect(department)` and animates `centerAt` plus `zoom(1.35, 420)`; clicking the company hub calls `onDepartmentSelect('all')`, centers, and fits the full constellation.

Keep real-node selection, search highlighting, focus IDs, zoom controls, and NodeDrawer behavior intact. Add visible title tooltips: `Open Sales department` for hubs and the existing type/label text for real nodes.

- [ ] **Step 4: Stabilize and reduce motion**

Set `warmupTicks={0}` and `cooldownTicks={0}` because every node has fixed coordinates. In CSS, use a 180ms opacity transition for department chips and summary panels; under `prefers-reduced-motion: reduce`, disable smooth canvas zoom by passing zero duration and remove decorative pulsing from the company hub.

- [ ] **Step 5: Verify compilation and tests**

Run: `npm run test:ui`

Expected: all tests PASS.

Run: `npm run build`

Expected: successful TypeScript and production compilation.

- [ ] **Step 6: Commit the renderer**

```bash
git add src/components/GraphView.tsx src/app/globals.css
git commit -m "feat: render the department constellation"
```

### Task 4: Department controls and knowledge health

**Files:**
- Modify: `src/components/MemoryMapView.tsx`
- Modify: `src/app/globals.css`

**Interfaces:**
- Consumes: `DepartmentSelection`, `DEPARTMENTS`, `DEPARTMENT_META`, `filterByDepartment`, `getDepartmentSummaries`, and the controlled GraphView interface from Task 3.
- Produces: one selected department shared by the selector, result count, graph, and summary strip.

- [ ] **Step 1: Add the department selector**

Create `const [department, setDepartment] = useState<DepartmentSelection>('all')`. Render horizontally scrollable controls in this order: Company view, Sales, Marketing, Operations, Customer, Intelligence, Deals, Back Office, Shared. Each department button includes a colored dot, department name, and item count; Shared uses an overlapping-circle icon and the text label.

Apply department filtering before the existing text/type filtering. When a department is selected, retain contextual person/project/source nodes only when connected to a matching asset. When search is non-empty, search remains the strongest filter but preserves the selected department scope.

- [ ] **Step 2: Connect the graph lens and plain-language summary**

Pass `activeDepartment={department}` and `onDepartmentSelect={setDepartment}` to `GraphView`. Replace the generic result count with:

```tsx
<strong>{visibleAssets}</strong> pieces of knowledge in <strong>{departmentLabel}</strong>
```

Use `Company view` as the all-department label and `Shared across departments` for shared.

- [ ] **Step 3: Add the department health strip**

Below the selector, render the active summary with three cards: `Saved knowledge`, `Ready to reuse`, and `Shared with other teams`. Add the tested `gapLabel` as a short friendly sentence. For Company view, show seven compact department cards with their counts; selecting a card focuses that branch.

- [ ] **Step 4: Add responsive behavior**

Above 900px keep the complete radial graph and outer labels. Below 900px default to Sales if no department has been selected, show a focused branch, keep the department controls horizontally scrollable, and move the health cards beneath the graph. Do not shrink outer labels into collisions.

- [ ] **Step 5: Verify tests, lint, and build**

Run: `npm run test:ui`

Run: `npm run lint`

Run: `npm run build`

Expected: all commands exit successfully with zero failures.

- [ ] **Step 6: Commit the department map experience**

```bash
git add src/components/MemoryMapView.tsx src/app/globals.css
git commit -m "feat: add department lenses and health summaries"
```

### Task 5: Department-organized knowledge library

**Files:**
- Modify: `src/components/LibraryPanel.tsx`
- Modify: `src/app/globals.css`

**Interfaces:**
- Consumes: `DepartmentSelection`, `DEPARTMENTS`, `DEPARTMENT_META`, `filterByDepartment`, `groupAssetsByDepartment`, and existing `graph`/`onSelect` props.
- Produces: department-scoped library navigation while preserving type filtering and node selection.

- [ ] **Step 1: Add department tabs and counts**

Add `department` state defaulting to `all`. Render tabs in this order: All departments, the seven departments, Shared. Counts reflect active non-superseded asset nodes before text/type filtering so they remain stable while searching. Keep the existing type chips as a secondary row labeled `Knowledge type`.

- [ ] **Step 2: Scope search and render grouped results**

Filter in this order: active assets, department/shared selection, type selection, then search over label, content, context, author, and team. In All departments, call `groupAssetsByDepartment` and render seven sections in approved order. Each section heading shows its department color, description, and visible count; omit empty sections only after search/type filters are applied. In a specific department or Shared view, render one ungrouped grid with a plain-language heading.

- [ ] **Step 3: Add department identity to every knowledge card**

Place a department badge before the existing type and status badges. For Shared items, add a `Shared connection` badge without replacing the owner badge. Keep author text and NodeDrawer selection unchanged.

- [ ] **Step 4: Add empty and mobile states**

Use `No saved knowledge in this department yet` when the selected department has no assets and `Nothing in this department matches that search` when query/type filtering removes all results. On small screens, keep department tabs horizontally scrollable and render one card column.

- [ ] **Step 5: Verify tests, lint, and build**

Run: `npm run test:ui`

Run: `npm run lint`

Run: `npm run build`

Expected: all commands exit successfully with zero failures.

- [ ] **Step 6: Commit the categorized library**

```bash
git add src/components/LibraryPanel.tsx src/app/globals.css
git commit -m "feat: categorize the knowledge library by department"
```

### Task 6: Local relaunch and end-to-end verification

**Files:**
- Modify only files required by issues found during verification.

**Interfaces:**
- Produces: a healthy `http://localhost:3000` showing the approved department experience.

- [ ] **Step 1: Run final automated verification**

Run: `npm run lint`

Run: `npm run test:ui`

Run: `npm run build`

Expected: ESLint exits with zero errors, all tests pass, and Next.js completes the production build.

- [ ] **Step 2: Relaunch the fallback demo**

Stop only the existing BrainSquared development process if it is stale, then run `npm run dev` with `NEXT_PUBLIC_USE_FALLBACK=1` from this worktree. Keep the process running.

Expected: Next.js reports a healthy local URL at `http://localhost:3000`.

- [ ] **Step 3: Verify the desktop constellation in the browser**

Confirm the Living Thought intro still transitions, then open Memory map. Verify one central BrainSquared hub, seven named department hubs, visible item counts, outward branches, light styling, stable coordinates, Sales focus, Shared focus, company reset, node selection, search, type chips, zoom controls, and the NodeDrawer. Confirm no browser-console error or error overlay.

- [ ] **Step 4: Verify the library journey**

Open Knowledge library and verify All departments shows seven ordered groups; select Customer and confirm only Customer-owned assets remain; select Shared and confirm only cross-department connected assets appear; search within Deals and verify no other department leaks into results; open an item and verify the existing details drawer still works.

- [ ] **Step 5: Verify responsive and reduced-motion behavior**

At a mobile-sized viewport, verify scrollable department controls, readable focused graph labels, health cards below the graph, and one-column library cards. Enable reduced motion and verify the intro and graph focus avoid traveling/zoom animation.

- [ ] **Step 6: Fix and recheck any observed issue**

For department filtering, grouping, shared detection, summaries, or layout bugs, add a failing case to `departments.test.ts`, run it to confirm failure, implement the smallest fix, and run all UI tests again. For visual-only defects, change only the responsible component/CSS and repeat the browser check.

- [ ] **Step 7: Record the verified final state**

Run: `git diff --check`

Run: `git status --short --branch`

Expected: no whitespace errors and no uncommitted implementation files after the final fix commit.
