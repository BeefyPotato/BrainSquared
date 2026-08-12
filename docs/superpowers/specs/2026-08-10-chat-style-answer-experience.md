# BrainSquared In-Place Conversation Experience

**Date:** 2026-08-10  
**Status:** Approved interaction direction; implementation pending  
**Product:** BrainSquared organizational AI memory

## 1. Objective

Replace the current below-the-fold answer treatment with a ChatGPT-style conversation workspace that appears immediately where the user is already looking. Submitting a question must transform the Ask BrainSquared landing screen into the conversation instead of adding an answer beneath the suggestion cards or moving the user down the page.

The redesign is visual and interaction-focused. It preserves the existing `/api/task` request contract, fallback answer logic, knowledge recommendations, map highlighting, local recent-question storage, and all other application views.

## 2. Selected interaction

The Ask view has two explicit modes:

1. **Landing mode:** the existing welcome headline, large composer, suggestion cards, and recent questions.
2. **Conversation mode:** a viewport-height chat workspace containing the conversation, answer sources, and a persistent follow-up composer.

When a user submits either typed text, a suggestion, or a recent question, the Ask view switches to Conversation mode immediately. The landing headline and suggestions fade and move upward while the question becomes the first visible user message. The transition lasts approximately 240 milliseconds and never waits for the API response.

The first answer must be visible in the same viewport without page scrolling. The browser page remains fixed at the top of the Ask view; only the message area may scroll when the transcript becomes longer than its available space.

## 3. Conversation layout

Conversation mode uses a three-row layout inside the available application viewport:

- **Conversation header:** BrainSquared mark, the plain title “Conversation,” a compact “Company memory” status, and a “New conversation” button.
- **Message area:** the current user question, BrainSquared thinking or answer state, and related knowledge cards. This is the only vertically scrollable region.
- **Persistent composer:** a rounded input and send button anchored to the bottom of the conversation workspace, followed by the existing trust copy about knowledge and connections.

User messages are compact right-aligned bubbles with a pale neutral background. BrainSquared messages are left-aligned and begin with the turquoise B² mark. The answer itself is presented as readable prose rather than a dashboard panel. Supporting knowledge appears as compact source cards immediately beneath the answer, with department, knowledge type, status, and “Show connections.”

The first question and first lines of the answer must fit together at common desktop heights of 700 pixels or more. On shorter displays, the message area scrolls internally while the header and composer remain visible.

## 4. Answer behavior

Submission follows this sequence:

1. Add the user message to the transcript and enter Conversation mode immediately.
2. Show a BrainSquared thinking row with three animated dots and the copy “Looking through company memory.”
3. Resolve the answer through the existing live API or local fallback path.
4. Replace the thinking row with the answer and related knowledge cards.
5. Reveal answer text with a brief progressive text effect capped at 900 milliseconds. Under reduced motion, reveal the complete answer immediately.
6. Keep keyboard focus available to the persistent composer for an optional follow-up.

Follow-up questions append to the same in-memory transcript and repeat the same thinking/answer sequence. Each request continues to use the existing `description` payload and is independently answered; this change does not introduce server-side conversational memory. The transcript lasts only while the Ask view remains mounted and is not written to local storage. The existing recent-question list continues to store only submitted question text.

“New conversation” clears the in-memory transcript, current answer state, and composer, then returns to Landing mode with a short reverse transition. Navigating to another product section and returning also begins in Landing mode because the current application unmounts the Ask view when its section changes.

## 5. Loading, failure, and empty states

Only one answer request may run at a time. While BrainSquared is thinking, the composer remains visible but its send button is disabled. The user may edit the next question without submitting it until the current answer finishes.

If the live request fails, the existing local fallback answer is used. If both live and fallback answer construction fail unexpectedly, show a BrainSquared message reading “I couldn’t finish that answer. Your company memory is still here.” with a “Try again” action that resubmits the failed question. The conversation view remains intact and never returns to the landing screen automatically.

If a recommended node is unavailable, omit that source card while keeping the answer. An answer with no valid source cards displays “No connected knowledge was available for this answer yet” beneath the prose.

## 6. Responsive behavior

On desktop, conversation content is centered with a readable maximum width while the composer spans the same column. On mobile, the header becomes more compact, user bubbles may use up to 88% of the width, knowledge cards become a single horizontal snap row, and the composer remains above the bottom safe area.

The conversation workspace must not create page-level horizontal overflow. The message region uses `min-width: 0`, source cards use internal horizontal scrolling on narrow screens, and long question text wraps without expanding the viewport.

## 7. Accessibility

- The conversation transcript uses `role="log"` with `aria-live="polite"` and does not repeatedly announce previously rendered messages.
- Thinking state uses an accessible text label; animated dots are decorative.
- The composer retains its visible label through `aria-label="Ask BrainSquared"` and submits with Enter.
- Shift+Enter is not introduced because the existing input remains single-line.
- “New conversation,” “Try again,” and “Show connections” are keyboard-operable buttons with visible focus states.
- Progressive answer reveal is disabled when `prefers-reduced-motion: reduce` is active.

## 8. Component boundaries

- `AskView` owns Landing versus Conversation mode, transcript state, existing request execution, recent questions, and map highlighting.
- `ConversationView` owns the three-row conversation layout, transcript rendering, thinking state, source cards, retry action, and persistent composer.
- A pure `buildLocalTaskResult` helper owns local recommendation ranking so its current behavior can be covered independently from React rendering.
- A pure `appendConversationTurn` helper creates stable user/thinking/answer message transitions for test-first implementation.

No global state library is added. No API route, graph type, Supabase contract, or database schema changes are required.

## 9. Verification

Implementation is complete when:

1. Typed questions, suggestion cards, and recent questions all switch immediately to Conversation mode.
2. The submitted question and thinking state are visible without page scrolling.
3. The resolved answer replaces the thinking state and its connected source cards render beneath it.
4. The composer stays visible at the bottom and supports follow-up questions.
5. “New conversation” clears the transcript and restores the landing screen.
6. “Show connections” continues to open the selected knowledge neighborhood in the Memory map.
7. Live request failure falls back locally; unrecoverable failure produces the inline retry message.
8. Reduced-motion mode skips progressive text animation.
9. Desktop and mobile browser checks show no page-level overflow, framework overlay, or console error.
10. Existing graph and department tests, new conversation helper tests, lint, and production build all pass.

## 10. Out of scope

- Server-side conversation history or long-term chat persistence.
- Changing LLM prompts, models, or `/api/task` response shapes.
- Markdown authoring, file attachments, voice input, regeneration variants, or message editing.
- Replacing the current recent-question storage behavior.
