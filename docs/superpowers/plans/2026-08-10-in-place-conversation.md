# In-Place Conversation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform Ask BrainSquared from a long landing page into an immediate ChatGPT-style conversation workspace where the submitted question, thinking state, answer, sources, and follow-up composer stay in the same viewport.

**Architecture:** Extract local answer ranking and transcript state transitions into a pure `conversation.ts` module, then render those entries through a focused `ConversationView` component. `AskView` remains the request orchestrator and switches between Landing and Conversation modes without changing `/api/task`, graph data, recent-question storage, or map-highlighting contracts.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, CSS, Node test runner through `tsx`.

## Global Constraints

- A typed question, suggestion, or recent question must enter Conversation mode immediately, before the answer resolves.
- The submitted question and thinking state must be visible without page scrolling.
- Only the message area may scroll; the conversation header and follow-up composer remain visible.
- Keep the existing `/api/task` request payload and response contract unchanged.
- Keep the existing live-to-local fallback behavior and graph connection actions.
- Follow-up requests remain independent; do not add server-side conversational memory.
- The transcript is in-memory only; recent-question storage continues to contain question text only.
- Progressive answer reveal is capped at 900 milliseconds and disabled by `prefers-reduced-motion: reduce`.
- Keep the light theme, plain-language copy, accessible labels, and mobile no-overflow requirement.
- Do not add Markdown, attachments, voice input, regeneration variants, message editing, dependencies, or database changes.

---

## File Structure

- Create `src/lib/conversation.ts`: conversation entry types, local answer ranking, begin/resolve/fail turn transitions, and progressive-reveal calculation.
- Create `src/lib/conversation.test.ts`: behavioral tests for recommendation ranking, transcript transitions, failure recovery, and reveal timing.
- Create `src/components/ConversationView.tsx`: fixed-height conversation workspace, messages, thinking state, source cards, retry action, New conversation, and follow-up composer.
- Modify `src/components/AskView.tsx`: landing/conversation mode orchestration, API execution, retries, transcript state, recent questions, and map highlighting.
- Modify `src/app/globals.css`: transition, chat layout, bubbles, thinking dots, progressive reveal, persistent composer, source row, mobile behavior, and reduced motion.

---

### Task 1: Tested conversation domain helpers

**Files:**
- Create: `src/lib/conversation.test.ts`
- Create: `src/lib/conversation.ts`

**Interfaces:**
- Consumes: `KGNode`, `KGEdge`, and `ASSET_TYPES` from `src/lib/types.ts`.
- Produces: `TaskResult`, `ConversationEntry`, `buildLocalTaskResult`, `beginConversationTurn`, `resolveConversationTurn`, `failConversationTurn`, and `getRevealWordCount`.

- [ ] **Step 1: Write failing tests for local answer ranking**

Create graph fixtures with approved Sales, Marketing, and Customer knowledge plus one pending item. Assert that content/team matches rank first, only approved asset types are returned, and the result contains at most three IDs:

```ts
assert.deepEqual(
  buildLocalTaskResult('customer handoff', graph).nodeIds,
  ['customer-handoff', 'customer-standard', 'marketing-brief'],
);
assert.equal(buildLocalTaskResult('customer handoff', graph).nodeIds.includes('pending-note'), false);
```

The literal fixture labels must make the expected tie-break order deterministic by label.

- [ ] **Step 2: Write failing transcript-transition tests**

Use the wished-for public API:

```ts
const started = beginConversationTurn([], 'turn-1', 'What should I reuse?');
assert.deepEqual(started, [
  { id: 'turn-1:user', role: 'user', state: 'ready', text: 'What should I reuse?', nodeIds: [] },
  { id: 'turn-1:assistant', role: 'assistant', state: 'thinking', text: 'Looking through company memory.', nodeIds: [], question: 'What should I reuse?' },
]);

const answered = resolveConversationTurn(started, 'turn-1', { answer: 'Reuse the approved workflow.', nodeIds: ['workflow-1'] });
assert.equal(answered[1].state, 'ready');
assert.equal(answered[1].text, 'Reuse the approved workflow.');
assert.deepEqual(answered[1].nodeIds, ['workflow-1']);

const failed = failConversationTurn(started, 'turn-1');
assert.equal(failed[1].state, 'error');
assert.equal(failed[1].question, 'What should I reuse?');
```

Add a second-turn case proving earlier entries remain unchanged and the new thinking entry is the transcript's final item.

- [ ] **Step 3: Write failing progressive-reveal tests**

Assert literal boundary behavior:

```ts
assert.equal(getRevealWordCount(12, 0, false), 0);
assert.equal(getRevealWordCount(12, 450, false), 6);
assert.equal(getRevealWordCount(12, 900, false), 12);
assert.equal(getRevealWordCount(12, 20, true), 12);
assert.equal(getRevealWordCount(0, 300, false), 0);
```

- [ ] **Step 4: Run tests and verify the missing module failure**

Run: `npm run test:ui`

Expected: FAIL because `src/lib/conversation.ts` does not exist.

- [ ] **Step 5: Implement the conversation types and transitions**

Use these exact public shapes:

```ts
export interface TaskResult {
  answer: string;
  nodeIds: string[];
}

export interface ConversationEntry {
  id: string;
  role: 'user' | 'assistant';
  state: 'thinking' | 'ready' | 'error';
  text: string;
  nodeIds: string[];
  question?: string;
}
```

`beginConversationTurn` trims the question and appends one user entry plus one assistant thinking entry. `resolveConversationTurn` replaces only `${turnId}:assistant` with a ready answer. `failConversationTurn` replaces that entry with the exact copy "I couldn't finish that answer. Your company memory is still here." while preserving its original `question` for Retry. All transitions return new arrays without mutating prior entries.

Move the current `localResult` ranking behavior into `buildLocalTaskResult`. Search across label, content, context, and team; use approved assets only; sort by descending match score and then label; return the first three node IDs and the existing friendly fallback prose.

- [ ] **Step 6: Implement reveal timing**

`getRevealWordCount(totalWords, elapsedMs, reducedMotion)` returns every word immediately for reduced motion, otherwise clamps `elapsedMs / 900` between zero and one and returns `Math.ceil(totalWords * progress)`, except zero elapsed returns zero.

- [ ] **Step 7: Run all UI tests**

Run: `npm run test:ui`

Expected: all graph, department, and conversation tests PASS with zero failures.

- [ ] **Step 8: Commit Task 1**

```bash
git add src/lib/conversation.ts src/lib/conversation.test.ts
git commit -m "test: define conversation answer behavior"
```

### Task 2: Conversation workspace component

**Files:**
- Create: `src/components/ConversationView.tsx`
- Modify: `src/app/globals.css`

**Interfaces:**
- Consumes: `entries: ConversationEntry[]`, `graph`, `draft`, `busy`, `knowledgeCount`, `onDraftChange`, `onSubmit`, `onRetry`, `onNewConversation`, and `onShowConnections`.
- Produces: a viewport-contained conversation interface with no request or local-storage logic.

- [ ] **Step 1: Create the controlled conversation component**

Export this props contract:

```ts
export interface ConversationViewProps {
  entries: ConversationEntry[];
  graph: { nodes: KGNode[]; edges: KGEdge[] };
  draft: string;
  busy: boolean;
  knowledgeCount: number;
  onDraftChange: (value: string) => void;
  onSubmit: () => void;
  onRetry: (question: string) => void;
  onNewConversation: () => void;
  onShowConnections: (id: string) => void;
}
```

Render a `.conversation-workspace` with header, `role="log"` message area, and persistent composer. User entries are right-aligned bubbles. Thinking entries show three decorative dots plus visible text. Error entries show the failure copy and a Retry button using `entry.question`. Ready assistant entries render prose and only source cards whose IDs resolve to graph nodes; when none resolve, render "No connected knowledge was available for this answer yet."

- [ ] **Step 2: Add progressive answer reveal**

Create a small internal `ProgressiveAnswer` component. Split answer text on whitespace, record its mount time, and use `requestAnimationFrame` to update elapsed time until 900ms. Call `getRevealWordCount` for the visible slice. Use `useSyncExternalStore` with `matchMedia('(prefers-reduced-motion: reduce)')` so server rendering has a stable `false` snapshot and reduced-motion users receive the full text immediately. Cancel the animation frame on cleanup.

- [ ] **Step 3: Keep the latest turn visible inside the message region**

Attach a ref to the final entry and call `scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' })` only when `entries.length` changes. The scroll container is `.conversation-messages`, so this moves the internal transcript without scrolling the page.

- [ ] **Step 4: Add the conversation visual system**

Implement a three-row grid with `height: calc(100vh - 68px)`, `min-height: 520px`, and `overflow: hidden`. Center the message column at 820px. Style user bubbles, assistant rows, thinking dots, source cards, retry/new-conversation actions, and a bottom composer with a soft top fade. Source cards form a three-column grid on desktop.

Add `.ask-page.is-conversation` and entry transition classes so landing content fades upward over 240ms while the conversation workspace fades in. The mode switch must not use `window.scrollTo`.

- [ ] **Step 5: Add responsive and reduced-motion styles**

Below 720px, reduce header padding, let user bubbles occupy up to 88%, make source cards a horizontal snap row with `overflow-x: auto`, and keep the composer above `env(safe-area-inset-bottom)`. Add `min-width: 0` to every grid/flex child that contains text. Under `prefers-reduced-motion: reduce`, disable mode transitions, thinking-dot movement, smooth scrolling, and answer reveal animation.

- [ ] **Step 6: Verify tests and production compilation**

Run: `npm run test:ui`

Run: `npm run build`

Expected: all tests pass and Next.js completes TypeScript and production compilation.

- [ ] **Step 7: Commit Task 2**

```bash
git add src/components/ConversationView.tsx src/app/globals.css
git commit -m "feat: add the in-place conversation workspace"
```

### Task 3: Ask flow integration and retry behavior

**Files:**
- Modify: `src/components/AskView.tsx`
- Modify: `src/app/globals.css`

**Interfaces:**
- Consumes: helpers from `src/lib/conversation.ts` and `ConversationViewProps` from Task 2.
- Preserves: existing `graph`, `dataMode`, `onHighlight`, `/api/task`, recent-question key, and map connection behavior.

- [ ] **Step 1: Replace single-result state with transcript state**

Remove the local `TaskResult`, `localResult`, and `result` state from `AskView`. Add:

```ts
const [entries, setEntries] = useState<ConversationEntry[]>([]);
const [question, setQuestion] = useState('');
const turnCounter = useRef(0);
const conversationMode = entries.length > 0;
```

Keep `busy`, `recent`, `knowledgeCount`, `remember`, `clearRecent`, and `showConnections` behavior.

- [ ] **Step 2: Enter Conversation mode before requesting**

At the beginning of `ask(value)`, trim the question, increment `turnCounter.current`, create `turnId = 'turn-' + turnCounter.current`, append `beginConversationTurn(current, turnId, clean)`, clear the composer with `setQuestion('')`, set busy, and remember the question. This state update must happen before the first `await` or local timeout.

In demo mode, retain the 420ms delay, then call `resolveConversationTurn(current, turnId, buildLocalTaskResult(clean, graph))`. In live mode, call the existing `/api/task` route and resolve with `json.ok ? json : buildLocalTaskResult(clean, graph)`. On request failure, resolve with the local result. Wrap local result construction so an unexpected failure calls `failConversationTurn`.

- [ ] **Step 3: Add Retry and New conversation actions**

`retry(question)` keeps the failed turn visible for context and invokes `ask(question)` as a new transcript turn. `newConversation()` clears entries, question, and busy state and resets `turnCounter.current = 0`. The recent-question list remains unchanged.

- [ ] **Step 4: Render mutually exclusive modes**

When `conversationMode` is false, render the existing hero, suggestions, and recent questions only. When true, render `ConversationView` only. Pass the controlled question state as its `draft`, use `ask()` for follow-up submission, and pass existing connection behavior unchanged.

- [ ] **Step 5: Verify the full automated suite**

Run: `npm run test:ui`

Run: `npm run lint`

Run: `npm run build`

Expected: all tests pass, ESLint reports zero errors, and the production build completes successfully.

- [ ] **Step 6: Commit Task 3**

```bash
git add src/components/AskView.tsx src/app/globals.css
git commit -m "feat: transform questions into conversations"
```

### Task 4: Localhost browser verification and handoff

**Files:**
- Modify only files required by issues found during verification.

**Interfaces:**
- Produces: a verified `http://localhost:3000` conversation experience left open for the user.

- [ ] **Step 1: Run final automated verification**

Run: `npm run lint`

Run: `npm run test:ui`

Run: `npm run build`

Expected: lint exits cleanly, all tests pass, and the production build exits successfully.

- [ ] **Step 2: Refresh the existing localhost server**

Use the already-running feature-worktree development process when healthy. If it is absent, start `next dev` with `NEXT_PUBLIC_USE_FALLBACK=1` on port 3000 and retain the process.

- [ ] **Step 3: Verify the immediate desktop transition**

Open Ask BrainSquared at a desktop viewport of at least 900 x 700. Submit a suggestion and verify, before the 420ms local answer delay completes, that the landing headline and suggestion cards are gone, the user bubble and thinking row are visible, `window.scrollY === 0`, and the composer is visible. After resolution, verify the answer text and source cards appear in the same viewport.

- [ ] **Step 4: Verify follow-up, sources, and reset**

Submit a follow-up from the persistent composer and verify a second user/thinking/answer turn appends inside the message area. Click a source card's Show connections action and verify Memory map opens with the expected selected neighborhood. Return to Ask BrainSquared, start another question, click New conversation, and verify the landing mode returns with the suggestion cards.

- [ ] **Step 5: Verify mobile and reduced-motion behavior**

At a mobile viewport near 390 x 844, submit a question and verify no page-level horizontal overflow, the composer remains visible, long question text wraps, and source cards scroll horizontally within their row. With reduced motion enabled where browser tooling permits, verify the answer appears without progressive reveal; otherwise verify the reduced-motion CSS and media-query branch through code review plus production compilation.

- [ ] **Step 6: Check browser errors and final state**

Confirm meaningful content, one conversation workspace, no Next.js error overlay, and no console error or warning. Reset temporary viewport overrides and leave the deliverable tab open on a completed answer.

- [ ] **Step 7: Fix observed defects through the appropriate loop**

For ranking, transcript, retry, or reveal-timing defects, add a failing case to `conversation.test.ts`, confirm failure, implement the smallest fix, and rerun all tests. For visual-only issues, patch the responsible component/CSS, then repeat the exact browser check that exposed the issue.

- [ ] **Step 8: Record the final repository state**

Run: `git diff --check`

Run: `git status --short --branch`

Expected: no whitespace errors and no uncommitted implementation files after the final verification-fix commit.
