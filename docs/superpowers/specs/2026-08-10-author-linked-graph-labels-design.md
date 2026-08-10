# Author-linked graph nodes and persistent labels

## Goal

Make local demo capture behave like live ingestion: knowledge submitted under a person's name must create or reuse that Person node and connect the knowledge to them. Make every visible map node carry a readable label so people can understand the graph without hovering.

## Scope

- Keep the current required department selection.
- Keep project selection optional; this change does not add a project field to capture.
- Add the missing author relationship to local demo capture.
- Make item labels persistently visible in the graph while retaining the existing hover, selection, focus, and department emphasis.
- Do not change approval permissions, library grouping, live persistence, or the AI ingestion pipeline.

## Data model and capture flow

When a local demo submission succeeds:

1. Normalize the submitted name by trimming it and comparing it case-insensitively.
2. Reuse an existing Person node when its label matches that normalized name.
3. Otherwise create one approved Person node using the submitted display name and selected department. Its ID is derived from the unique capture ID so it cannot collide with another locally created node.
4. Create the pending knowledge node exactly as today.
5. Create one `authored_by` edge from the knowledge node to the Person node.
6. Return a new graph without mutating the previous node or edge arrays.

Repeated submissions by `Kyna Quek`, `kyna quek`, or names with surrounding whitespace reuse the same Person node. The first Person node keeps its existing display label and department; later submissions do not silently move that person between departments.

The graph continues to own explicit relationships rather than faking hierarchy in the UI. Department membership positions both nodes within the selected department, and the `authored_by` edge makes the connection visible and powers both drawers:

- Knowledge drawer: `Created by Kyna Quek`
- Person drawer: `Created <knowledge title>`

## Node labels

Every active item drawn on the memory-map canvas displays `node.label`:

- Person nodes show the person's name.
- Project nodes show the project name.
- Knowledge nodes show their knowledge title.
- Source and AI activity nodes show their descriptive label.

Labels remain zoom-aware: font size compensates for canvas zoom, long labels are truncated with an ellipsis, and inactive nodes inherit the same reduced opacity as their node. Hovered, selected, or focused labels use stronger weight, but labels are not otherwise hidden.

Synthetic department hubs retain their existing department name and item-count labels. The central BrainSquared mark remains icon-only.

## Error handling

Existing validation remains authoritative:

- Blank knowledge text is rejected.
- Blank uploader name is rejected.
- Missing department is rejected.
- Failed capture returns the original graph instance without partial Person or edge creation.

## Testing

Automated tests will prove that:

- A new local submission creates one pending knowledge node, one approved Person node, and one `authored_by` edge.
- An existing Person is reused case-insensitively without duplication.
- The original graph is not mutated.
- Failed validation produces no Person node or edge.
- The label visibility rule returns visible labels for every item type and stronger emphasis for hovered, selected, or focused nodes.

Live browser verification will confirm that a submitted name appears as a Person node, opening that person lists the new knowledge, opening the knowledge lists its creator, every visible node has a label, the browser console has no errors, and the page has no horizontal overflow.

## Out of scope

- Requiring or creating a Project for every submission.
- Changing existing seed relationships.
- Persisting local demo mutations across a full page reload.
- Publishing, merging, or pushing changes to GitHub.
