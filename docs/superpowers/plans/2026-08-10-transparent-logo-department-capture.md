# Transparent Logo and Department-Aware Capture Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Center the supplied transparent BrainSquared mark without a visible tile and require every new knowledge submission to carry one of the seven approved department owners.

**Architecture:** Keep department ownership in the existing pure demo-governance transition and reuse the shared `Department` type and metadata in the form. The page continues to own demo graph state, while live ingest receives an optional department for backward compatibility and normalizes omitted or invalid values at the API boundary. `BrandMark` and the graph canvas share the exact PNG and the same centered square crop of transparent margins.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, CSS, Node test runner through `tsx`, existing `react-force-graph-2d`, and the user-supplied transparent PNG.

## Global Constraints

- Keep all work local on `feature/brainsquared-light`; do not push, merge, deploy, or modify GitHub.
- Use the exact file `C:\Users\kynaq\AppData\Local\Temp\codex-clipboard-e1bc5125-30d9-4b9d-bdc3-4c2bb160c8ec.png` unchanged.
- Preserve the light theme, role switch, approval queue, versioned editing, inline answers, department library, and Living Thought intro.
- Use the existing departments in this order: Sales, Marketing, Operations, Customer, Intelligence, Deals, Back Office.
- Do not add dependencies, authentication, new departments, or persistent demo graph storage.
- No department is selected by default; submission requires an explicit choice.
- Newly submitted knowledge remains pending and follows the existing C-Suite approval flow.

---

### Task 1: Tested department ownership transition

**Files:**
- Modify: `src/lib/demo-governance.test.ts`
- Modify: `src/lib/demo-governance.ts`

**Interfaces:**
- Consumes: `Department` from `src/lib/departments.ts`.
- Produces: `DemoCaptureInput.department: Department | null` and `captureDemoKnowledge` results whose new node uses the selected department as `team`.

- [ ] **Step 1: Write the failing ownership tests**

Import `type Department` and replace the existing capture assertion with literal department cases:

```ts
for (const department of ['Sales', 'Marketing', 'Back Office'] as Department[]) {
  const captured = captureDemoKnowledge(graph, {
    id: `demo-${department}`,
    text: 'Customer handoff checklist\nConfirm the owner and next meeting.',
    uploader: 'Alex Employee',
    sourceKind: 'manual',
    department,
    createdAt: '2026-08-10T08:00:00.000Z',
  });

  assert.equal(captured.ok, true);
  assert.equal(captured.graph.nodes[1].team, department);
}
```

Keep the existing full-node contract test using `department: 'Customer'` and change its expected `team` to `Customer`. Extend the validation test with:

```ts
const missingDepartment = captureDemoKnowledge(graph, {
  ...base,
  text: 'Useful note',
  uploader: 'Alex',
  department: null,
});
assert.equal(missingDepartment.ok, false);
assert.equal(missingDepartment.error, 'Choose a department before adding this knowledge.');
assert.equal(missingDepartment.graph, graph);
```

Add `department: 'Sales'` to the existing missing-text and missing-uploader inputs.

- [ ] **Step 2: Run the governance test and verify the red failure**

Run:

```powershell
& 'C:\Users\kynaq\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' node_modules\tsx\dist\cli.mjs --test src\lib\demo-governance.test.ts
```

Expected: FAIL because `DemoCaptureInput` has no `department`, valid selections still produce Back Office, and the missing-department case succeeds.

- [ ] **Step 3: Implement the minimal ownership contract**

In `demo-governance.ts`, import the shared type and extend the input:

```ts
import type { Department } from './departments';

export interface DemoCaptureInput {
  id: string;
  text: string;
  uploader: string;
  sourceKind: SourceKind;
  department: Department | null;
  createdAt: string;
}
```

Validate after uploader validation:

```ts
if (!input.department) {
  return { ok: false, graph, error: 'Choose a department before adding this knowledge.' };
}
```

Set the new node owner with `team: input.department`.

- [ ] **Step 4: Run the complete UI test suite**

Run:

```powershell
& 'C:\Users\kynaq\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' node_modules\tsx\dist\cli.mjs --test src\lib\*.test.ts
```

Expected: all 25 existing tests plus the new ownership cases pass with zero failures.

- [ ] **Step 5: Commit Task 1**

```powershell
git add src/lib/demo-governance.ts src/lib/demo-governance.test.ts
git commit -m "test: require department ownership on capture"
```

### Task 2: Department picker and complete capture data flow

**Files:**
- Modify: `src/components/CapturePanel.tsx`
- Modify: `src/app/page.tsx`
- Modify: `src/lib/types.ts`
- Modify: `src/app/api/ingest/route.ts`
- Modify: `src/lib/agents/scribe.ts`
- Modify: `src/app/globals.css`

**Interfaces:**
- Consumes: `Department`, `DEPARTMENTS`, and `DEPARTMENT_META` from `src/lib/departments.ts`, plus Task 1 `DemoCaptureInput.department`.
- Produces: `CapturePanel.onDemoCapture(input: { text: string; uploader: string; sourceKind: SourceKind; department: Department }): string | null`; live `IngestInput.department?: string`.

- [ ] **Step 1: Carry the selected department through page state**

Import `type Department` in `page.tsx` and change the callback signature:

```ts
function onDemoCapture(input: {
  text: string;
  uploader: string;
  sourceKind: SourceKind;
  department: Department;
}): string | null {
```

The existing spread into `captureDemoKnowledge` then carries the selected department without a second mapping.

- [ ] **Step 2: Add the required form state and validation**

In `CapturePanel.tsx`, import `DEPARTMENTS`, `DEPARTMENT_META`, and `type Department`. Extend the callback prop with `department: Department` and add:

```ts
const [department, setDepartment] = useState<Department | null>(null);
```

At the start of `submit`, preserve the existing text/name guard and add:

```ts
if (!department) {
  setLocalResult({ ok: false, message: 'Choose a department before adding this knowledge.' });
  return;
}
```

Pass `department` to `onDemoCapture` and the live request body. After either successful path, call `setDepartment(null)`. Do not clear it after failures.

- [ ] **Step 3: Render the seven-button department picker**

Directly above the name field, render:

```tsx
<fieldset className="capture-department-fieldset">
  <legend>Which department owns this?</legend>
  <p>Choose where this knowledge should appear in the library and memory map.</p>
  <div className="capture-department-grid">
    {DEPARTMENTS.map((name) => {
      const selected = department === name;
      const meta = DEPARTMENT_META[name];
      return (
        <button
          key={name}
          type="button"
          aria-pressed={selected}
          className={selected ? 'is-selected' : ''}
          style={{ '--department-color': meta.color, '--department-soft': meta.soft } as React.CSSProperties}
          onClick={() => {
            setDepartment(name);
            setLocalResult(null);
          }}
        >
          <span aria-hidden="true" />
          {name}
          {selected && <small>Selected</small>}
        </button>
      );
    })}
  </div>
</fieldset>
```

Set the primary action to `disabled={busy || !text.trim() || !uploader.trim() || !department}` and pass the same boolean to `primaryButtonStyle`.

- [ ] **Step 4: Style the picker responsively**

Add light-theme styles for `.capture-department-fieldset`, its legend/help text, `.capture-department-grid`, selected buttons, dots, and Selected text. Use four columns on wide screens, three below 900px, and two below 560px. Add `min-width: 0`, `overflow-wrap: anywhere`, and a visible selected border plus check-independent text so selection is not colour-only.

- [ ] **Step 5: Preserve department ownership in live ingest**

Extend `IngestInput` in `src/lib/types.ts`:

```ts
department?: string;
```

In the ingest route, import `normalizeDepartment` and pass:

```ts
department: normalizeDepartment(body.department),
```

In `runScribe`, import `normalizeDepartment`, compute `const department = normalizeDepartment(input.department);`, and assign `team: department` to each generated asset. Keep current person/source ownership unchanged so the selected department affects the knowledge asset, not a person’s permanent team identity.

- [ ] **Step 6: Run automated verification**

Run:

```powershell
& 'C:\Users\kynaq\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' node_modules\tsx\dist\cli.mjs --test src\lib\*.test.ts
& 'C:\Users\kynaq\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' node_modules\eslint\bin\eslint.js .
& 'C:\Users\kynaq\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' node_modules\next\dist\bin\next build
```

Expected: tests pass, ESLint exits zero, and the production build completes.

- [ ] **Step 7: Commit Task 2**

```powershell
git add src/components/CapturePanel.tsx src/app/page.tsx src/lib/types.ts src/app/api/ingest/route.ts src/lib/agents/scribe.ts src/app/globals.css
git commit -m "feat: choose department when adding knowledge"
```

### Task 3: Centered transparent mark everywhere

**Files:**
- Replace: `public/brainsquared-mark.png`
- Modify: `src/components/BrandMark.tsx`
- Modify: `src/components/GraphView.tsx`
- Modify: `src/app/globals.css`

**Interfaces:**
- Consumes: the exact 1536 by 1024 transparent PNG supplied by the user.
- Produces: the existing `BrandMarkProps` interface with a transparent centered crop, and the canvas company hub using the same image.

- [ ] **Step 1: Copy and verify the exact asset**

Run:

```powershell
Copy-Item -LiteralPath 'C:\Users\kynaq\AppData\Local\Temp\codex-clipboard-e1bc5125-30d9-4b9d-bdc3-4c2bb160c8ec.png' -Destination 'public\brainsquared-mark.png' -Force
$source = Get-FileHash -LiteralPath 'C:\Users\kynaq\AppData\Local\Temp\codex-clipboard-e1bc5125-30d9-4b9d-bdc3-4c2bb160c8ec.png'
$destination = Get-FileHash -LiteralPath 'public\brainsquared-mark.png'
if ($source.Hash -ne $destination.Hash) { throw 'Logo copy did not match the supplied file.' }
```

- [ ] **Step 2: Remove the DOM tile treatment**

Keep the existing `BrandMark` fill image and centered `objectFit: 'cover'` crop. In CSS, set `.brainsquared-mark` to `background: transparent`, `border-radius: 0`, and remove square shadows from `.brand-mark` and the conversation mark group. Retain explicit width/height frames so layout does not shift.

Add `isolation: isolate` and ensure the image remains centered with `object-position: center`. Do not add a replacement plate, border, or coloured square.

- [ ] **Step 3: Remove the dark canvas hub and center the transparent artwork**

In the company branch of `GraphView`, retain the teal radial glow but remove the `#071617` circle fill, white circular border, and circular clip. Use the existing centered square source crop and draw it directly:

```ts
const drawSize = radius * 2.15;
context.drawImage(
  companyMark,
  sourceX,
  sourceY,
  sourceSize,
  sourceSize,
  x - drawSize / 2,
  y - drawSize / 2,
  drawSize,
  drawSize,
);
```

When the image is unavailable, leave only the glow; never draw `B²` or a dark fallback tile.

- [ ] **Step 4: Run compilation and visual regression checks**

Run the complete tests, lint, and build commands from Task 2 Step 6. Expected: zero test failures, zero lint errors, and a successful build.

- [ ] **Step 5: Commit Task 3**

```powershell
git add public/brainsquared-mark.png src/components/BrandMark.tsx src/components/GraphView.tsx src/app/globals.css
git commit -m "feat: center the transparent BrainSquared mark"
```

### Task 4: Localhost end-to-end verification

**Files:**
- Modify only files required by defects found during verification.

**Interfaces:**
- Produces: a verified local preview left running at `http://localhost:3000` with one non-Back-Office item waiting in the C-Suite approval queue.

- [ ] **Step 1: Run the final automated gate**

Run tests, lint, and build exactly as in Task 2 Step 6. Run `git diff --check`. Every command must exit zero.

- [ ] **Step 2: Confirm localhost health**

Confirm exactly one verified port-3000 development process serves HTTP 200. If it is missing, start the worktree’s Next.js development server hidden with `NEXT_PUBLIC_USE_FALLBACK=1` and the bundled Node executable.

- [ ] **Step 3: Verify required department selection**

Open Add Knowledge as Employee. Confirm all seven department buttons are visible and none is pressed. Confirm the primary action is disabled before department, name, and text are complete. Choose Marketing, enter a name and note, submit, and verify the success message appears.

- [ ] **Step 4: Verify ownership across the product**

Open the Knowledge library and confirm the pending item appears under Marketing rather than Back Office. Open the Memory map, choose Marketing, and confirm the item is available there. Switch to C-Suite, open AI librarians, and confirm the queue card says Marketing.

- [ ] **Step 5: Verify the new logo treatment**

Inspect the sidebar, Ask input, inline conversation, library all-departments tab, company lens, and graph company hub. Confirm the cyan brain is centered, the superscript 2 is visible, and no black or coloured square appears behind it. Confirm no `B²` text badge remains.

- [ ] **Step 6: Verify runtime and responsive health**

Confirm `document.documentElement.scrollWidth === document.documentElement.clientWidth` at the current desktop viewport. Inspect a narrow responsive viewport when supported by the browser surface. Confirm browser logs contain no errors or warnings caused by the app.

- [ ] **Step 7: Leave the preview ready and record state**

Leave one local browser tab open on the C-Suite approval queue with the Marketing submission visible. Run `git status --short --branch` and confirm the worktree is clean on `feature/brainsquared-light`. Do not merge, push, or remove the worktree.
