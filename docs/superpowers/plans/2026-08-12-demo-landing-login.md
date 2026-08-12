# BrainSquared Demo Landing and Login Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a polished local-demo login between the Living Thought intro and dashboard, remember the demo identity on-device, and provide sign-out.

**Architecture:** Keep authentication explicitly client-side and demo-only. A pure `demo-identity` module validates and parses stored identity data; `DemoLogin` owns accessible form interaction; `page.tsx` owns the intro/login/dashboard state machine; `AppShell` exposes sign-out without changing authorization boundaries.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, CSS, Node test runner through `tsx`, browser local storage.

## Global Constraints

- Flow is Living Thought intro → demo login → dashboard.
- Name, work email, and Employee/C-Suite role are captured.
- Valid saved identity skips login after the intro.
- This is a `Local demo`; do not add passwords or claim real authentication/security.
- Existing role capabilities and dashboard behavior remain unchanged.
- Sign out clears identity and role storage and returns to login.
- The page stays light-themed, responsive, keyboard accessible, and reduced-motion aware.
- Do not add dependencies, deployment, GitHub push, or backend persistence.

---

### Task 1: Demo identity contract

**Files:**
- Create: `src/lib/demo-identity.ts`
- Create: `src/lib/demo-identity.test.ts`

**Interfaces:**
- Consumes: `DemoRole` and `normalizeDemoRole` from `src/lib/access.ts`.
- Produces: `DEMO_IDENTITY_STORAGE_KEY`, `DemoIdentity`, `validateDemoIdentityInput`, and `parseStoredDemoIdentity`.

- [ ] **Step 1: Write failing identity tests**

Create literal tests that require trimming, email normalization, invalid-field messages, safe malformed JSON handling, and unknown-role fallback:

```ts
test('valid identity input is trimmed and normalized', () => {
  assert.deepEqual(validateDemoIdentityInput({
    name: '  Kyna Quek  ', email: '  KYNA@Example.COM ', role: 'executive',
  }), {
    ok: true,
    identity: { name: 'Kyna Quek', email: 'kyna@example.com', role: 'executive' },
    errors: {},
  });
});

test('invalid identity input returns field errors', () => {
  assert.deepEqual(validateDemoIdentityInput({ name: ' ', email: 'kyna@localhost', role: 'employee' }), {
    ok: false,
    errors: { name: 'Enter your name.', email: 'Enter a valid work email.' },
  });
});

test('stored identity parsing rejects malformed data and normalizes role', () => {
  assert.equal(parseStoredDemoIdentity('{broken'), null);
  assert.equal(parseStoredDemoIdentity(JSON.stringify({ name: '', email: 'a@b.com', role: 'employee' })), null);
  assert.deepEqual(
    parseStoredDemoIdentity(JSON.stringify({ name: 'Alex', email: 'ALEX@EXAMPLE.COM', role: 'admin' })),
    { name: 'Alex', email: 'alex@example.com', role: 'employee' },
  );
});
```

- [ ] **Step 2: Run the test and verify RED**

Run the identity test directly with the bundled Node runtime and `tsx`. Expected: FAIL because `demo-identity.ts` does not exist.

- [ ] **Step 3: Implement validation and parsing**

Implement:

```ts
export const DEMO_IDENTITY_STORAGE_KEY = 'brainsquared:demo-identity:v1';
export type DemoIdentity = { name: string; email: string; role: DemoRole };
export type DemoIdentityErrors = Partial<Record<'name' | 'email', string>>;

const SIMPLE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
```

`validateDemoIdentityInput` trims values, lowercases email, returns exact field errors, and returns a normalized identity when valid. `parseStoredDemoIdentity` catches JSON errors, checks for a record, validates the stored values, normalizes unknown roles with `normalizeDemoRole`, and returns `null` for invalid data.

- [ ] **Step 4: Run the identity tests and verify GREEN**

Expected: all new tests PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/demo-identity.ts src/lib/demo-identity.test.ts
git commit -m "feat: add local demo identity contract"
```

---

### Task 2: Login component and page state flow

**Files:**
- Create: `src/components/DemoLogin.tsx`
- Modify: `src/app/page.tsx`
- Modify: `src/components/AppShell.tsx`
- Modify: `src/app/globals.css`

**Interfaces:**
- `DemoLogin({ initialRole, onSubmit })`, where `onSubmit(identity: DemoIdentity): void`.
- `AppShell` gains `identity: DemoIdentity` and `onSignOut(): void`.
- `Home` owns `identity: DemoIdentity | null`, storage loading, login, role synchronization, and sign-out.

- [ ] **Step 1: Build the accessible controlled login form**

Create a real `<form>` with labelled name/email inputs, radio-semantic role cards, inline errors, alert summary, and `Enter BrainSquared`. Call `validateDemoIdentityInput` before `onSubmit`. Focus the name field first when invalid; otherwise focus email.

Use exact page copy from the spec and include the visible note:

```text
Local demo · No password or real account is created.
```

- [ ] **Step 2: Add the intro → login → dashboard state machine**

In `page.tsx`:

- initialize `identity` to `null` and `identityReady` to `false`;
- read `DEMO_IDENTITY_STORAGE_KEY` in the existing mount effect;
- set role from the parsed identity, falling back to the existing role storage;
- render `DemoLogin` after the intro when identity is absent;
- store the identity and role on successful login;
- update stored identity whenever the dashboard role selector changes;
- clear identity and role storage on sign-out, reset restricted view state, and return to login.

Do not fetch or show the dashboard before identity readiness is known; the intro covers the initial client-side storage read.

- [ ] **Step 3: Add identity and sign-out to the shell**

Show the signed-in name and role near the bottom of the sidebar, followed by a quiet `Sign out` button. On mobile, the action closes the sidebar through the existing navigation state before signing out.

- [ ] **Step 4: Add responsive light-theme styling**

Add `.demo-login-*` styles with:

- full-viewport soft radial background;
- centred two-column surface on wide screens and one column below 820px;
- transparent logo, teal accents, subtle connection-line decoration, and no dark logo tile;
- visible focus rings and clear error states;
- role cards with readable Employee/C-Suite descriptions;
- reduced-motion overrides in the existing media block;
- no horizontal overflow at 360px width.

- [ ] **Step 5: Run automated checks and fix only failures caused by this task**

Run all UI tests, ESLint, and the Next.js production build. Expected: all exit 0.

- [ ] **Step 6: Commit**

```powershell
git add src/components/DemoLogin.tsx src/app/page.tsx src/components/AppShell.tsx src/app/globals.css
git commit -m "feat: add demo landing login"
```

---

### Task 3: Browser verification and localhost handoff

**Files:**
- No tracked source changes expected unless verification reveals a defect.

**Interfaces:**
- Consumes the completed demo login and the existing localhost server.
- Produces a verified browser state left open for the user.

- [ ] **Step 1: Clear only BrainSquared demo identity keys**

Use the controlled browser page to remove `brainsquared:demo-identity:v1` and `brainsquared:demo-role:v1`, then reload. Do not inspect unrelated browser storage.

- [ ] **Step 2: Verify signed-out entry**

Confirm the Living Thought intro transitions automatically to the login page, the logo is transparent, and the local-demo disclosure is visible.

- [ ] **Step 3: Verify validation and Employee entry**

Submit invalid values and confirm both field errors. Submit a valid Employee identity and confirm the dashboard opens with Employee permissions and no AI Librarians navigation.

- [ ] **Step 4: Verify role persistence and returning entry**

Switch to C-Suite, reload, wait for the intro, and confirm the dashboard opens without login and shows the C-Suite role.

- [ ] **Step 5: Verify sign-out and narrow layout**

Sign out and confirm login returns. Verify no horizontal overflow and no console warnings/errors. Use available viewport controls if supported; otherwise verify responsive CSS and report the browser limitation without claiming a visual narrow-screen test.

- [ ] **Step 6: Run final verification and report**

Run the full test suite, ESLint, production build, `git diff --check`, `git status --short`, and an HTTP request to localhost. Leave the finished login page open and report the localhost link, changes, checks, branch, and that nothing was pushed.
