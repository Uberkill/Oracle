# Oracle Design Bible

This specification defines the visual tokens, motion rules, onboarding architecture, and responsive behavior for Oracle.

## 1. Visual Tokens: Pop Studio

Oracle pairs high-contrast ink with strong pastel surfaces to maintain a `>= 4.5:1` text contrast ratio.

| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-cream` | `#FFFBF2` | Primary application canvas and modal backdrop. |
| `--ink` | `#18181B` | Body text, `2px` borders, and offset shadows. |
| `--mint` | `#7CE8B5` | Primary actions, live status, and pass indicators. |
| `--peach` | `#FF9F89` | Voice capture, urgent warnings, and active highlights. |
| `--butter` | `#FFE373` | Active stage pills, step badges, and table highlights. |
| `--sky` | `#9BB7FF` | Dieline export, setup trigger, and 3D stage accents. |

> [!IMPORTANT]
> Never use emojis in code, buttons, or documentation. Use clean inline SVG icons exclusively.

## 2. Typography and Concentric Surfaces

1. Apply `text-wrap: balance` to headings and `text-wrap: pretty` to body paragraphs.
2. Apply `tabular-nums` to all cost cards and MOQ tables to prevent column jitter.
3. Match concentric radii (`innerRadius = outerRadius - padding`) using `rounded-lg` inside `rounded-2xl` cards.
4. Keep `.pop-btn:active` at `scale(0.96)` with explicit `focus-visible` `2px` ink outlines.

## 3. Motion and Accessibility

- Use one-shot staged entrances (`cubic-bezier(0.22, 1, 0.36, 1)`) for logos and cards instead of infinite loops.
- When `prefers-reduced-motion: reduce` is active, disable keyframe animations immediately.
- Mark `#onboardingOverlay` with `role="dialog"` and `aria-modal="true"` and close it on `Escape`.

## 4. Onboarding and Interactive Audio

Oracle launches a full-screen four-slide onboarding experience on first visit (`oracle_onboarded !== "1"`).

1. **Slide 1 (Splash to Welcome):** Centers Pinpuff with `Oracle`, then reveals `Welcome to Oracle`.
2. **Slide 2 (Visual Studio):** Demonstrates snapping an object photo plus optional graphic to produce a mockup and Dieline.
3. **Slide 3 (Quick Recommender):** Plays a synced Voice Walkthrough (`#lyricsBox`) and calls `POST /api/onboard-recommend`.
4. **Slide 4 (Workspace Setup):** Saves Creator name, Builder Mode (`guided` or `pro`), and optional access code.

Keep the onboarding top bar minimal with four pastel progress dots (`#onboardDots`) and a **Skip** button. Control global sound effects from `#headerSfxBtn` in the main header.

> [!NOTE]
> Use `AbortController` with a 4-second timeout on Decision requests so fast navigation never overwrites later state.

## 5. Responsive and Rotation Rules

1. Detect `mobile` (`< 768px`) versus `desktop` and `portrait` versus `landscape` on `resize` and `orientationchange`.
2. When `mobile` is active, show `#mobileBottomNav` for thumb navigation and widen the Three.js camera distance.
3. When `desktop` is active, hide `#mobileBottomNav` and use the top navigation bar.
4. Initialize Three.js lazily on Stage 2 entry and observe container size with `ResizeObserver`.

## 6. Verification Checklist

Run these checks before pushing any UI or backend change to `oracle`:

1. Run `npm run lint` to validate syntax across all JavaScript modules.
2. Run `npm test` to verify `src/cost-engine.js` and edge-case assertions.
3. Run `node tests/combine-images.test.js` to verify live one-photo and two-photo vision reasoning.
4. Verify Stage 1 to Stage 3 transitions, onboarding reset, and mobile rotation in Chrome DevTools.
