# Author-linked Graph Labels Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make local demo submissions create or reuse their author as a Person node, connect the knowledge to that person, and render a readable label for every graph item.

**Architecture:** Bring `captureDemoKnowledge` into parity with the live Scribe by returning a Person node plus an `authored_by` edge in the immutable graph mutation. Move item-label presentation into a pure graph UI helper so the canvas renderer can label every item and the zoom/emphasis behaviour can be unit tested. Keep projects optional and preserve all existing approval and department behaviour.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, `react-force-graph-2d`, Node test runner through `tsx`, ESLint.

## Global Constraints

- Keep the current required department selection.
- Do not require or create a Project for every submission.
- Reuse Person nodes by trimmed, case-insensitive name matching.
- Preserve the first matching Person node's display label and department.
- Keep failed captures atomic and immutable.
- Label every item node with its own `label`; keep the central mark icon-only.
- Do not change approval permissions, library grouping, live persistence, or the AI ingestion pipeline.
- Do not push or merge changes to GitHub.

---

### Task 1: Create and connect local authors

**Files:**
- Modify: `src/lib/demo-governance.test.ts`
- Modify: `src/lib/demo-governance.ts`

**Interfaces:**
- Consumes: `captureDemoKnowledge(graph: KnowledgeGraph, input: DemoCaptureInput): DemoMutationResult`
- Produces: a graph containing the pending knowledge, one reused or newly created Person, and one `authored_by` edge from knowledge to Person.

- [ ] **Step 1: Write failing tests for new and reused people**

Replace the first capture assertion with ID-based lookup and require this relationship:

```ts
const knowledge = captured.graph.nodes.find((node) => node.id === 'demo-capture-1');
const person = captured.graph.nodes.find((node) => node.type === 'person' && node.label === 'Alex Employee');

assert.deepEqual(knowledge, {
  id: 'demo-capture-1',
  type: 'lesson',
  label: 'Customer handoff checklist',
  content: 'Customer handoff checklist\nConfirm the owner and next meeting.',
  context: 'Submitted by Alex Employee and waiting for C-Suite approval.',
  status: 'pending',
  author: 'Alex Employee',
  source: { kind: 'manual', name: 'Local demo submission' },
  team: 'Customer',
  created_at: '2026-08-10T08:00:00.000Z',
});
assert.deepEqual(person, {
  id: 'demo-person:demo-capture-1',
  type: 'person',
  label: 'Alex Employee',
  content: '',
  context: '',
  status: 'approved',
  author: null,
  source: null,
  team: 'Customer',
  created_at: '2026-08-10T08:00:00.000Z',
});
assert.deepEqual(captured.graph.edges, [{
  id: 'demo-author:demo-capture-1:demo-person:demo-capture-1',
  from_node: 'demo-capture-1',
  to_node: 'demo-person:demo-capture-1',
  type: 'authored_by',
}]);
```

Add a separate test that starts with an approved Person named `Alex Employee`, submits as `  alex employee  `, and asserts that there is still exactly one Person node, the existing ID is the edge target, and the existing label and team are unchanged.

- [ ] **Step 2: Run the governance tests and verify RED**

Run:

```powershell
npm run test:ui -- src/lib/demo-governance.test.ts
```

Expected: FAIL because demo capture currently creates no Person node or `authored_by` edge.

- [ ] **Step 3: Implement the minimal immutable graph mutation**

In `captureDemoKnowledge`, after validation and before returning:

```ts
const existingPerson = graph.nodes.find((candidate) => (
  candidate.type === 'person'
  && candidate.label.trim().toLocaleLowerCase() === uploader.toLocaleLowerCase()
));
const person: KGNode = existingPerson ?? {
  id: `demo-person:${input.id}`,
  type: 'person',
  label: uploader,
  content: '',
  context: '',
  status: 'approved',
  author: null,
  source: null,
  team: input.department,
  created_at: input.createdAt,
};
const authorEdge: KGEdge = {
  id: `demo-author:${node.id}:${person.id}`,
  from_node: node.id,
  to_node: person.id,
  type: 'authored_by',
};
```

Return `nodes: existingPerson ? [...graph.nodes, node] : [...graph.nodes, person, node]` and `edges: [...graph.edges, authorEdge]`.

- [ ] **Step 4: Run the governance tests and verify GREEN**

Run:

```powershell
npm run test:ui -- src/lib/demo-governance.test.ts
```

Expected: all governance tests PASS, including atomic validation and immutability assertions.

- [ ] **Step 5: Commit the author relationship**

```powershell
git add src/lib/demo-governance.ts src/lib/demo-governance.test.ts
git commit -m "fix: connect demo knowledge to its author"
```

---

### Task 2: Render a label for every graph item

**Files:**
- Modify: `src/lib/graph-ui.ts`
- Modify: `src/lib/graph-ui.test.ts`
- Modify: `src/components/GraphView.tsx`

**Interfaces:**
- Produces: `getGraphNodeLabelPresentation(node: KGNode, globalScale: number, emphasized: boolean): { text: string; fontSize: number; fontWeight: 560 | 700 }`
- Consumed by: the item-node canvas branch in `GraphView`.

- [ ] **Step 1: Write the failing label-presentation test**

Add a table-driven test with Person, Project, Lesson, Source, and Agent Action nodes:

```ts
test('every graph item gets a readable zoom-aware label', () => {
  const cases = [
    { ...nodes[1], type: 'person' as const, label: 'Kyna Quek' },
    { ...nodes[1], type: 'project' as const, label: 'Project Atlas' },
    { ...nodes[0], type: 'lesson' as const, label: 'Customer handoff checklist' },
    { ...nodes[1], type: 'source' as const, label: 'Local demo submission' },
    { ...nodes[1], type: 'agent_action' as const, label: 'Scribe captured lesson' },
  ];

  assert.deepEqual(
    cases.map((node) => getGraphNodeLabelPresentation(node, 2, false).text),
    ['Kyna Quek', 'Project Atlas', 'Customer handoff checkl…', 'Local demo submission', 'Scribe captured lesson'],
  );
  assert.equal(getGraphNodeLabelPresentation(cases[0], 2, false).fontWeight, 560);
  assert.equal(getGraphNodeLabelPresentation(cases[0], 2, true).fontWeight, 700);
  assert.equal(getGraphNodeLabelPresentation(cases[0], 2, false).fontSize, 5.25);
});
```

- [ ] **Step 2: Run the graph UI tests and verify RED**

Run:

```powershell
npm run test:ui -- src/lib/graph-ui.test.ts
```

Expected: FAIL because `getGraphNodeLabelPresentation` does not exist.

- [ ] **Step 3: Implement the pure presentation helper**

Add to `src/lib/graph-ui.ts`:

```ts
export function getGraphNodeLabelPresentation(
  node: KGNode,
  globalScale: number,
  emphasized: boolean,
): { text: string; fontSize: number; fontWeight: 560 | 700 } {
  const maxLength = 24;
  return {
    text: node.label.length > maxLength ? `${node.label.slice(0, maxLength - 1)}…` : node.label,
    fontSize: Math.max(4.2, 10.5 / globalScale),
    fontWeight: emphasized ? 700 : 560,
  };
}
```

- [ ] **Step 4: Make GraphView draw all item labels**

Import the helper and replace the conditional `important` label block with an unconditional item label draw:

```ts
const emphasized = hoveredId === node.id || activeIds.has(node.id);
const label = getGraphNodeLabelPresentation(node, globalScale, emphasized);
context.font = `${label.fontWeight} ${label.fontSize}px Inter, ui-sans-serif, system-ui, sans-serif`;
context.textAlign = 'center';
context.textBaseline = 'top';
context.fillStyle = '#29484a';
context.fillText(label.text, x, y + radius + 3);
```

The surrounding `context.globalAlpha = opacity` remains active so inactive labels fade with inactive nodes.

- [ ] **Step 5: Run graph UI tests and verify GREEN**

Run:

```powershell
npm run test:ui -- src/lib/graph-ui.test.ts
```

Expected: all graph UI tests PASS.

- [ ] **Step 6: Commit persistent graph labels**

```powershell
git add src/lib/graph-ui.ts src/lib/graph-ui.test.ts src/components/GraphView.tsx
git commit -m "feat: label every knowledge graph node"
```

---

### Task 3: Verify the full flow and package the source

**Files:**
- No tracked source changes expected.
- Create outside Git tracking: `C:/Users/kynaq/OneDrive/Documents/My brain/BrainSquared-friend-handoff.zip`

**Interfaces:**
- Consumes: the committed `feature/brainsquared-light` branch.
- Produces: a clean source ZIP generated from tracked files only.

- [ ] **Step 1: Run all automated checks**

Run:

```powershell
npm run test:ui
npm run lint
npm run build
git diff --check
```

Expected: all tests PASS, lint exits 0, production build succeeds, and `git diff --check` prints no errors.

- [ ] **Step 2: Verify the user flow in localhost**

In `http://localhost:3000/`:

1. Open **Add knowledge**.
2. Choose **Marketing**.
3. Enter `Kyna Quek` and a uniquely named knowledge item.
4. Submit and open **Memory map**.
5. Search for `Kyna Quek`, open the Person node, and confirm the connection reads `Created <knowledge title>`.
6. Open the knowledge node and confirm the reverse connection reads `Created by Kyna Quek`.
7. Confirm Person, Project, knowledge, Source, and activity nodes show labels without hovering.
8. Confirm no console warnings/errors and no horizontal overflow.

- [ ] **Step 3: Commit any verification-only corrections**

If browser verification required a correction, rerun Step 1 and commit only that correction. Otherwise, make no extra commit.

- [ ] **Step 4: Create the friend handoff archive**

Run from the worktree after all commits:

```powershell
git archive --format=zip --output="C:/Users/kynaq/OneDrive/Documents/My brain/BrainSquared-friend-handoff.zip" HEAD
```

Expected: the ZIP exists, excludes `.git`, `.next`, `node_modules`, and local secrets, and contains the complete tracked source at the verified commit.

- [ ] **Step 5: Report the local handoff**

Report the localhost URL, ZIP path, verification results, current branch and commit, and state explicitly that nothing was pushed or merged.
