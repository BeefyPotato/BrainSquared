# Transparent Logo and Department-Aware Capture Design

## Goal

Use the supplied transparent BrainSquared brain mark throughout the local product without a visible logo tile, center it consistently, and require people to choose the owning department before adding knowledge.

## Scope

- Keep all changes local on `feature/brainsquared-light`; do not push, merge, or modify GitHub.
- Replace `public/brainsquared-mark.png` with the exact supplied PNG at `C:\Users\kynaq\AppData\Local\Temp\codex-clipboard-e1bc5125-30d9-4b9d-bdc3-4c2bb160c8ec.png`.
- Preserve the existing light theme, role demonstration, approval queue, versioned edits, inline answers, department library, and Living Thought intro.
- Do not add real authentication, new departments, dependencies, or persistent demo storage.

## Logo Treatment

The supplied image is a 1536 by 1024 PNG with transparent corners. The product will use the image unchanged.

`BrandMark` will keep a square layout frame but remove its black background. The image will use a centered square crop that removes only the transparent horizontal margins. The cyan brain and superscript 2 must remain fully visible and visually centered. No solid tile, black plate, or artificial redraw will appear behind the mark.

The same treatment applies to the sidebar, Ask input, conversation header and avatars, conversation composer, all-departments library tab, and company lens. The knowledge-graph company hub will draw the transparent PNG over its existing light hub/glow, crop only the transparent margins, and never render a text fallback.

## Department Selection

The Add Knowledge form will include a clearly labelled **Which department owns this?** section containing seven colour-coded buttons in the approved order:

1. Sales
2. Marketing
3. Operations
4. Customer
5. Intelligence
6. Deals
7. Back Office

The buttons reuse the department colours and soft backgrounds already used by the knowledge map and library. Each button uses `aria-pressed` and has visible keyboard focus.

No department is selected by default. The primary submission button remains disabled until the person provides knowledge text, their name, and a department. If submission is triggered without a department through another interaction path, the form shows **Choose a department before adding this knowledge.** No graph mutation or live request occurs.

After a successful local or live submission, the text and department selection clear. The uploader name and source-kind choice remain available for the next submission.

## Data Flow

The shared department type remains the existing `Department` type from `src/lib/departments.ts`.

`DemoCaptureInput` gains `department: Department`. `captureDemoKnowledge` stores that value in `KGNode.team`; it no longer assigns Back Office automatically. The page-owned `onDemoCapture` callback and `CapturePanel` prop carry the selected department without redefining the department union.

For demo mode, the pure governance transition updates only the in-memory graph as before. For live mode, the form includes the selected department in the ingest request. The ingest route and pipeline will accept that optional field and use it for captured asset ownership while preserving the current endpoint shape for callers that omit it. Existing live callers therefore remain compatible.

Approval behavior does not change: newly submitted knowledge is pending regardless of department, and C-Suite can approve or request changes from the existing queue.

## Error Handling

- Missing department returns a specific validation error and the original graph object.
- Invalid department values at API boundaries normalize to Back Office for backward compatibility; the local typed UI only submits one of the seven approved values.
- Failed demo submissions do not clear any form values.
- Failed live requests preserve the department and text so the person can retry.

## Responsive and Accessible Behavior

Department buttons use a responsive grid: multiple columns on desktop and two columns on narrow screens. Labels never disappear. The group has an accessible name, selected state is not conveyed by colour alone, and no button or label causes page-level horizontal overflow.

The transparent mark retains an empty alt attribute wherever adjacent text already says BrainSquared. Standalone marks use `alt="BrainSquared"`.

## Testing and Verification

- Extend the pure governance tests to prove a selected department is written to `node.team` and missing department fails without mutation.
- Test at least Sales, Marketing, and Back Office as literal cases so a hard-coded fallback is caught.
- Run the complete UI tests, lint, and production build.
- In localhost, submit Employee knowledge to a non-Back-Office department, confirm it appears there as pending, switch to C-Suite, and confirm the approval queue shows the chosen department.
- Inspect the sidebar, Ask screen, conversation, library, company lens, and graph hub for the centered transparent mark with no black tile.
- Confirm no browser error or warning and no horizontal overflow at the current desktop viewport and a narrow responsive viewport when supported by the browser surface.
