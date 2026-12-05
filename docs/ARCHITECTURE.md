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
| `src/server.js` | Serves static assets and handles `/api/health`, `/api/cost`, `/api/analyze`, and `/api/onboard-recommend`. |
| `src/ai-guard.js` | Enforces per-IP hourly limits, daily call caps, and `?demo=1` fixture fallback. |
| `src/cost-engine.js` | Computes deterministic MOQ tiers, tooling amortization, and DFM preflight checks. |
| `src/rfq-templates.js` | Renders localized RFQ text in `en`, `zh`, `ms`, and `id`. |
| `src/fixtures.js` | Provides offline demo Spec payloads for `keychain_pin`, `print_book`, and `boxed_merch`. |
| `public/index.html` | Defines the four-slide onboarding, three-stage workbench, and Tailwind integration. |
| `public/css/styles.css` | Defines Pop Studio color tokens, button physics, spinner, and motion rules. |
| `public/js/app.js` | Manages two-image compression, `MediaRecorder` dictation, 2D canvas, and shape-aware Three.js meshes. |
| `public/js/onboarding.js` | Manages Splash-to-Welcome intro, dot progress, Voice Walkthrough, and Decision API calls. |
| `public/js/mascot.js` | Renders and animates the Pinpuff SVG mascot across onboarding and stages. |
| `public/js/sfx.js` | Synthesizes Web Audio feedback across buttons, lyrics, and exports. |

## Gemini Model Routing

1. Vision reasoning and Spec extraction use `gemini-2.5-flash` with `gemini-3-flash-preview` fallback on non-200 responses.
2. Product image generation cascades through `gemini-3.1-flash-lite-image`, `gemini-3.1-flash-image`, and `gemini-2.5-flash-image`.
3. When image models hit `429` limits, `src/server.js` generates a shape-aware SVG composite fallback.

## Safety and Cost Controls

1. `src/server.js` reads `GEMINI_API_KEY` from environment variables and never exposes it to clients.
2. When `ai-guard` detects rate limits or `?demo=1`, Oracle serves deterministic fixtures from `src/fixtures.js`.
3. `src/cost-engine.js` computes all currency figures mathematically instead of relying on LLM estimates.
