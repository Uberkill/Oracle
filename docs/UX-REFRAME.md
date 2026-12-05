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

- **Path A (Visual):** Snap or upload one base item photo (`Image 1`), or add an optional graphic overlay (`Image 2`).
- **Path B (Sample Gallery):** Load a sample bottle, pin base, or artist graphic directly into the canvas.
- **Path C (Voice or Text):** Record voice dictation, type plain-English goals, or pick a quick starter preset.

When the Creator submits an idea, Oracle identifies `detectedObject` and `printZone` and transitions to Stage 2.

### Stage 2: Design Studio

Focus the viewport on live visual iteration and shape-aware 3D rendering.

- Display the AI-generated product render (`#generatedMockupBox`), 2D canvas, and shape-aware Three.js mesh (`bottle`, `pin`, `print`, `box`).
- Provide controls for quantity, region, finish, body color, **3D Item Shape**, and **Graphic Scale**.
- Update the SVG Dieline and three-point DFM preflight warnings on every control change.

### Stage 3: Factory & RFQ

Present deterministic numbers and export actions once the design is ready.

- Show unit landed cost, tooling setup cost, and MOQ comparison table (`100 / 300 / 500 / 1000`).
- Provide one-click SVG Dieline download and four-language RFQ copy (`en`, `zh`, `ms`, `id`).

> [!TIP]
> Keep a persistent top stepper (`1. Idea` | `2. Design` | `3. Factory`) so Creators can jump between stages without losing state.
