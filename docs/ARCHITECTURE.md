# Oracle Architecture

Oracle uses a single-container Cloud Run Backend-for-Frontend (`BFF`) with deterministic pricing and strict schema validation.

## Canonical Domain Terms

- **Oracle:** The web application and backend service.
- **Creator:** The user designing merchandise and exporting factory specs.
- **Spec:** The `zod`-validated JSON object describing product dimensions, materials, finish, and budget.
- **Dieline:** The downloadable parametric SVG packaging template.
- **RFQ:** The localized Request for Quotation generated for manufacturers.

## Module Map

| File | Responsibility |
| :--- | :--- |
| `src/server.js` | Serves static assets and handles `/api/health`, `/api/cost`, `/api/analyze`, `/api/onboard-recommend`, and `/api/tts`. |
| `src/ai-guard.js` | Enforces per-IP hourly limits, daily call caps, and `?demo=1` fixture fallback. |
| `src/cost-engine.js` | Computes dimension-aware MOQ tiers, `FINISH_SPECS`, `CATEGORY_PRINT_SPECS`, and DFM preflight checks. |
| `src/rfq-templates.js` | Renders localized RFQ text with substrate, print method, bleed, and color profile in `en`, `zh`, `ms`, and `id`. |
| `src/fixtures.js` | Provides offline demo Spec payloads for `keychain_pin`, `print_book`, and `boxed_merch`. |
| `public/index.html` | Defines four-slide onboarding, Settings bar, three-stage workbench, and responsive controls. |
| `public/css/styles.css` | Defines Pop Studio tokens, button physics, touch isolation, and reduced-motion rules. |
| `public/js/app.js` | Manages transparent PNG/SVG uploads, 2D size/DPI/drag canvas, touchscreen Three.js meshes, and sourcing links. |
| `public/js/onboarding.js` | Manages Splash intro, six-card starter hydration, Gemini TTS walkthrough, and Decision API calls. |
| `public/js/mascot.js` | Renders and animates the Pinpuff SVG mascot with idle patrol and click-to-jump tips. |
| `public/js/sfx.js` | Synthesizes Web Audio feedback across buttons, lyrics, and exports. |
| `tests/cost-engine.test.js` | Verifies MOQ math, dimension scaling, preflight rules, and localized RFQ output. |
| `tests/e2e.test.js` | Runs Playwright E2E journeys across desktop, mobile, SVG upload, and `503` fault injection. |

## Gemini Model Routing

1. Vision reasoning and Spec extraction use `gemini-2.5-flash` with a `350ms` retry on `503`/`429` and `gemini-3-flash-preview` fallback.
2. Product image generation cascades through `gemini-3.1-flash-lite-image`, `gemini-3.1-flash-image`, and `gemini-2.5-flash-image` with a `6s` timeout.
3. When image models fail or hit `429` limits, `src/server.js` generates a shape-aware SVG composite fallback.
4. Onboarding Voice Walkthrough calls `gemini-3.8-flash-lite-tts` (`Kore` voice) with an in-memory WAV cache and browser fallback.

## Safety and Cost Controls

1. `src/server.js` reads `GEMINI_API_KEY` from environment variables and never exposes it to clients.
2. When `ai-guard` detects rate limits or `?demo=1`, Oracle serves deterministic fixtures from `src/fixtures.js`.
3. `src/cost-engine.js` computes all currency figures mathematically instead of relying on LLM estimates.
