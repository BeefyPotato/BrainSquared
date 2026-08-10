# BrainSquared Light Experience Redesign

**Date:** 2026-08-10  
**Status:** Approved visual direction and department constellation; implementation pending  
**Product:** BrainSquared organizational AI memory

## 1. Objective

Redesign the existing BrainSquared interface as a polished, light-themed local demo that feels approachable to nontechnical users. Preserve the repository's working knowledge capture, Council, recommendation, library, analytics, and graph functionality while making the first-run experience memorable and the knowledge map substantially easier to understand.

The product promise shown on entry is:

> BrainSquared will answer whatever is on your mind right now.

The demo must run locally and remain useful without Supabase or OpenAI credentials by loading the repository's existing fallback graph snapshot.

## 2. Experience principles

- **Plain before powerful:** describe outcomes in everyday language; technical concepts remain visible only when they help explain trust or provenance.
- **Quiet confidence:** use warm whites, soft cyan and turquoise, restrained gradients, fine borders, and deliberate motion rather than dense dashboard chrome.
- **The map is a story:** the graph should reveal understandable connections and provenance, not present an unexplained cloud of nodes.
- **Fast entry:** the opening is a brief brand transition, not a barrier.
- **Progressive disclosure:** begin with one question field and a small set of suggestions; expose detailed tools through clear navigation.

## 3. Living Thought entry

The app initially shows a full-viewport warm-white stage. A small BrainSquared brand mark appears while three softly glowing thought waves travel from left to right. Key words join the waves in sequence to form the sentence “BrainSquared will answer whatever is on your mind right now.” Small nodes appear at the sentence beats and connect into a miniature knowledge graph.

After approximately 2.2 seconds, the miniature graph expands and dissolves into the main application. The handoff uses shared colors and node positions so it feels like the thought becomes the company's memory. No persistent Skip button is shown because the sequence is intentionally short. Clicking, tapping, or pressing a key advances immediately. With reduced motion enabled, the sentence fades in and the dashboard appears without traveling waves or zoom effects.

The supplied logo is adapted for the light background: the original high-contrast lockup can be shown inside a compact dark pill where appropriate, while the dashboard uses a small turquoise brain/B² mark and dark wordmark treatment for legibility.

## 4. Dashboard information architecture

The main application uses a slim light sidebar and a spacious content canvas.

Primary navigation:

1. **Ask BrainSquared** — default destination and primary question experience.
2. **Memory map** — the interactive knowledge graph.
3. **Knowledge library** — browse and edit reusable knowledge.
4. **Add knowledge** — capture conversations, notes, or files.
5. **AI librarians** — the existing Council activity and governance controls.
6. **Insights** — capability growth, reuse, duplication, and gaps.

The default view opens with a welcoming question, a large natural-language input, and four useful suggestion cards based on the product's seeded consulting data. The existing “Start a task” API remains the answer mechanism. When a user submits a question, the response appears in a calm reading panel with recommended knowledge cards and visible “Show connections” actions. Those actions open the relevant nodes in the map.

The top bar shows the current section, a compact searchable command field, the count of saved knowledge items, and a plain-language sync state. Technical node and edge counts move to the Memory map view rather than occupying every page.

## 5. Memory map

The map is the visual centerpiece. It uses a light **Department Constellation** layout inspired by the supplied radial reference: BrainSquared is the central company-memory hub, seven department hubs form a balanced ring around it, and knowledge branches outward from its owning department. The department set is fixed for the demo:

1. Sales
2. Marketing
3. Operations
4. Customer
5. Intelligence
6. Deals
7. Back Office

“Shared knowledge” is a cross-department filter and visual bridge, not an eighth department. Knowledge connected to multiple departments appears under its primary owner while visible links connect it to the other relevant department hubs.

The constellation occupies a large rounded canvas with a subtle dot grid, warm-white background, restrained cyan glow, and a distinct accessible accent for each department. Large department names sit outside the graph ring, with a short item count beneath each label. The graph preserves existing node types and statuses, but department color becomes the dominant grouping cue.

The primary interaction is a department lens. Hovering or focusing a department gently expands its branch and fades unrelated branches. Clicking a department holds that focus, fits its knowledge into view, and updates the supporting summary. Clicking the central BrainSquared hub returns to the complete company view. Motion remains calm and respects reduced-motion preferences.

The interaction layer includes:

- a search field that finds nodes by label, content, context, author, or team;
- friendly filter chips for Knowledge, People, Projects, Sources, and AI activity;
- zoom in, zoom out, fit-to-screen, and reset controls;
- a “Focus on this” action that highlights the selected node and its immediate relationships;
- a connection trail panel that translates edges into sentences such as “Created by Sarah,” “Came from Q2 research conversation,” and “Checked against Client review standard”;
- readable labels on important nodes, with less relevant labels appearing on hover or focus;
- a small “How to read this map” guide rather than a dense technical legend;
- keyboard-operable search results and controls, with a list fallback for users who cannot operate the canvas precisely.

A compact department health strip complements the graph with recent activity, frequently reused knowledge, and possible gaps. These are presented as helpful summaries rather than performance scores. On small screens, the same departments appear in a horizontal selector above a simplified focused branch, avoiding an unreadable compressed radial graph.

Selecting a node opens a side panel containing a plain summary, why it matters, author/source information, status, and related knowledge. Existing versioned editing and provenance behavior remain intact.

## 6. Supporting views

**Knowledge library:** organize every item by the same seven departments used in the graph. A department tab row provides All departments, Sales, Marketing, Operations, Customer, Intelligence, Deals, and Back Office, followed by a separate Shared filter. Each tab shows its item count. The default All view groups cards under department headings; selecting a department removes the grouping and shows that department’s items directly. Search applies within the selected department, and every card shows its department badge, status, author, and a short “why this matters” preview. Items without a valid department are assigned to Back Office in the bundled demo data so the library never exposes an uncategorized bucket.

**Add knowledge:** an inviting drop zone and paste field with a three-step explanation: add what you already have, BrainSquared finds reusable ideas, and the AI librarians check and connect them.

**AI librarians:** rename the on-screen Council terminology where possible without changing backend contracts. Show Scribe, Curator, and Auditor as three approachable roles with their latest activity, reasoning, and affected knowledge. Keep “Run Council” as the secondary technical label only where required; prefer “Review company memory.”

**Insights:** retain current analytics but lead with human conclusions, including “What is growing,” “What teams reuse,” and “Where knowledge is missing.” Charts remain lightweight and are paired with short explanatory copy.

## 7. Added features

The redesign introduces a small set of UI-only features that make the existing product easier to explore without expanding backend scope:

- **Question starters:** realistic one-click prompts for first-time users.
- **Connection trails:** plain-language explanations of graph relationships.
- **Map focus mode:** isolates one knowledge item and its local neighborhood.
- **Map search and category filters:** makes a large graph navigable.
- **How to read the map:** a concise onboarding guide embedded in the graph view.
- **Recent questions:** device-local history for quick revisiting; it stores question text only and can be cleared.
- **Department lens:** one interaction filters and focuses both the constellation and its summary.
- **Department health:** lightweight activity, reuse, and gap summaries for each department.
- **Shared knowledge bridges:** cross-department items visibly connect teams without duplicating the underlying knowledge.

No new authentication, database tables, external services, or production deployment are introduced.

## 8. Data and failure behavior

The UI continues to use the existing `getGraph`, Supabase realtime subscription, fallback snapshot, and API routes. If required environment variables are absent or a live graph request fails, the app automatically presents the bundled fallback snapshot and labels it “Demo data” rather than remaining stuck on “Connecting.” Question submission and mutating controls show helpful messages when live AI services are unavailable; browsing the map, library, and seeded insights continues to work.

Loading states use lightweight skeletons or progress copy. Empty states explain what the user can do next. Errors remain inside the relevant panel and never replace the entire page.

## 9. Responsive and accessibility behavior

On wide screens, the sidebar remains visible and the map uses the available canvas. Below tablet width, navigation becomes a compact top bar with a menu and map controls wrap into a bottom toolbar. Content cards become a single column. Touch targets are at least 44 pixels where practical.

Color is never the only status indicator. Text contrast targets WCAG AA. All buttons and form fields have accessible names, visible focus states, and useful keyboard order. Motion respects `prefers-reduced-motion`, and the entry can always be dismissed with user input.

## 10. Component boundaries

- `LivingThoughtIntro` owns only entry timing, input-to-advance, and the animated brand stage.
- `AppShell` owns navigation, compact header, responsive menu, and section selection.
- `AskView` composes the existing task recommendation behavior with suggestions and local question history.
- `MemoryMapView` owns map framing, help, filters, and controls.
- `GraphView` remains responsible for graph rendering and canvas interaction, including deterministic department hub placement and branch highlighting.
- `LibraryPanel` owns department tabs, grouped All-departments rendering, and department-scoped search.
- Existing panels continue to own their current API behavior and are restyled or wrapped rather than rewritten without need.

Shared design tokens live in `theme.ts` and global motion/responsive rules live in `globals.css`. No new state-management library is required.

## 11. Verification

Implementation is complete when:

1. The entry sentence is exact, the animation auto-transitions in about 2.2 seconds, and click/tap/keypress advances immediately.
2. Reduced-motion mode avoids traveling and zooming effects.
3. The default Ask view, map, library, capture, librarians, and insights views can all be reached on desktop and mobile-sized layouts.
4. The bundled snapshot renders without external credentials.
5. Map search, category filters, focus mode, fit/reset controls, and connection trails work with the snapshot data.
6. Existing node detail, recommendation trace, capture, Council, library editing, and analytics contracts are preserved.
7. Production build and lint complete successfully.
8. Browser verification confirms the entry transition, navigation, question suggestion flow, map interactions, selected-node drawer, and responsive layout.
9. The map presents the seven approved departments around the central BrainSquared hub, and department focus expands one branch while de-emphasizing the others.
10. The library uses the same seven departments, groups the All view by department, supports department-scoped search, and exposes Shared knowledge separately.

## 12. Out of scope

- Changing the agent pipeline, database schema, or LLM prompts.
- Adding authentication, multiplayer collaboration, or cloud deployment.
- Replacing the graph library or building a 3D visualization.
- Persisting question history to the server.
- Making AI answers work without the existing OpenAI-backed API.
