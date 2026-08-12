# BrainSquared demo landing and login

## Goal

Add a clean light-themed entry page that makes the localhost demo feel like a complete product without presenting device-local state as real authentication.

## User flow

1. The existing Living Thought animation plays first and auto-completes on its current timing.
2. A signed-out visitor lands on the demo login page.
3. The visitor enters a display name and work email, then chooses Employee or C-Suite.
4. Submitting stores the demo identity on the current device and opens the existing dashboard with the selected role.
5. Returning visitors with a valid saved demo identity skip the login page after the intro.
6. A Sign out control in the sidebar clears the saved identity and returns to the login page.

## Login experience

The page uses the existing transparent BrainSquared mark, light palette, typography, rounded surfaces, and restrained teal/gold connection motif. It contains:

- BrainSquared mark and wordmark.
- Headline: `Your company’s memory, ready when you are.`
- Supporting copy explaining that BrainSquared connects people to proven prompts, workflows, and lessons.
- Display-name field.
- Work-email field.
- Two clear role cards: Employee and C-Suite.
- Primary action: `Enter BrainSquared`.
- Visible `Local demo` note explaining that no password or real account is created.

The form remains centred and immediately understandable on desktop and mobile. Motion is decorative, subtle, and disabled for reduced-motion users.

## Demo identity model

Create a focused client-side module that owns the storage contract:

```ts
type DemoIdentity = {
  name: string;
  email: string;
  role: DemoRole;
};
```

The module trims name and email, lowercases the stored email, accepts only a simple valid email shape, normalizes unknown roles to Employee, and rejects malformed stored JSON. The storage key is versioned so later changes can invalidate old demo sessions safely.

The existing role preference becomes part of the saved identity. Changing the role from the dashboard updates both the current role and the stored identity. Signing out clears both identity and role storage.

## Architecture

- `src/lib/demo-identity.ts`: pure normalization and validation helpers plus the storage key.
- `src/lib/demo-identity.test.ts`: tests valid input, invalid fields, malformed stored data, and role normalization.
- `src/components/DemoLogin.tsx`: accessible controlled form and visual entry page.
- `src/app/page.tsx`: owns the intro → login → dashboard state transition and storage effects.
- `src/components/AppShell.tsx`: receives an `onSignOut` callback and renders the sidebar action.
- `src/app/globals.css`: responsive login presentation and restrained decorative motion.

No authentication framework, API route, database table, password field, or server session is introduced.

## Validation and errors

- Name is required after trimming.
- Email is required and must contain a non-empty local part, `@`, and a dotted domain.
- Role always has an explicit default of Employee.
- Validation errors appear beside the relevant field and focus moves to the first invalid field.
- Storage failures do not block entry; the dashboard still opens for the current browser session.
- Malformed saved data is discarded and the login page is shown.

## Accessibility

- Use a real form with labels and a submit button.
- Role choices use accessible radio semantics.
- Error copy is connected to fields with `aria-describedby` and announced through an alert summary.
- Keyboard submission works from either field.
- Focus styles remain clearly visible.
- Decorative motion respects `prefers-reduced-motion`.

## Verification

Automated tests cover demo identity parsing and validation. Browser verification covers:

- Intro transitions to login when signed out.
- Invalid input stays on login and shows clear errors.
- Valid Employee and C-Suite entries open the dashboard with the correct permissions.
- Role changes update the saved identity.
- Reload skips login for a valid saved identity.
- Sign out returns to login and clears the saved identity.
- Desktop and narrow layouts have no horizontal overflow.
- The browser console has no warnings or errors.

## Out of scope

- Passwords, password reset, email verification, SSO, or OAuth.
- Server-side sessions or authorization.
- Persistent user profiles in Supabase.
- Deployment, GitHub push, or production security claims.
