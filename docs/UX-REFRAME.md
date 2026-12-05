# Oracle UI/UX Reframe

This specification reframes Oracle from a static five-card form into a progressive three-stage workbench.

## Problem Statement

The current interface displays all five panels simultaneously on one grid. Creators see empty outputs before entering an idea.

## Reframed Flow: Idea-First Workbench

```
[Stage 1: Start With an Idea] --> [Stage 2: Design Studio] --> [Stage 3: Factory & RFQ]
```

### Stage 1: Start With an Idea

Present one focused entry canvas when the Creator opens Oracle.

- **Path A (Visual):** Drop a sketch, upload artwork, or capture a photo.
- **Path B (Voice or Text):** Record voice constraints or type a plain-English goal.
- **Path C (Starter Preset):** Pick a prebuilt preset (`keychain_pin`, `print_book`, or `boxed_merch`).

When the Creator submits an idea, Oracle generates the initial Spec and transitions to Stage 2.

### Stage 2: Design Studio

Focus the viewport on live visual iteration.

- Keep artwork preview, box color picker, finish selector, and dimensions in one left control rail.
- Display the 2D packaging canvas and interactive 3D Three.js box side by side.
- Update the SVG Dieline and three-point DFM preflight warnings on every control change.

### Stage 3: Factory & RFQ

Present deterministic numbers and export actions once the design is ready.

- Show unit landed cost, tooling setup cost, and MOQ comparison table (`100 / 300 / 500 / 1000`).
- Provide one-click SVG Dieline download and four-language RFQ copy (`en`, `zh`, `ms`, `id`).

> [!TIP]
> Keep a persistent top stepper (`1. Idea` | `2. Design` | `3. Factory`) so Creators can jump between stages without losing state.
