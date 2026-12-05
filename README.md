# Oracle

Oracle is an idea-to-factory workbench built for Cloud Run and the Gemini API.

## What Oracle Does

1. Captures an artwork upload, product photo, or voice constraint from a Creator.
2. Extracts a validated JSON Spec through the Cloud Run backend.
3. Computes deterministic MOQ tiers, tooling amortization, and regional shipping (`SG/MY`, `SEA`, `China`).
4. Renders a 2D packaging canvas, a 3D Three.js box, and a parametric SVG Dieline.
5. Generates a factory-ready RFQ in English, Mandarin, Bahasa Melayu, or Bahasa Indonesia.

## Documentation

- [Design Bible](docs/DESIGN-BIBLE.md) — Pop Studio tokens, typography, motion, onboarding, and responsive rules.
- [Workflow Guide](docs/WORKFLOW.md) — Creator journey, branch rules, and Cloud Run deployment steps.
- [UI/UX Reframe](docs/UX-REFRAME.md) — Three-stage Idea-First Workbench plan for the next design pass.
- [Architecture](docs/ARCHITECTURE.md) — Backend modules, safety guards, and canonical terms.

## Run Locally

```bash
cp .env.example .env
npm install
npm run lint
npm test
npm start
```

Open `http://localhost:8080` in a browser. When testing without an API key, append `?demo=1`.

> [!NOTE]
> The local directory remains `merch-oracle` to preserve active preview tunnels while all commits target the `oracle` branch.
