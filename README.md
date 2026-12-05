# Oracle

Oracle is an idea-to-factory workbench built for Cloud Run and the Gemini API.

## What Oracle Does

1. Captures an artwork upload, product photo, or voice constraint from a Creator.
2. Extracts a validated JSON Spec through the Cloud Run backend.
3. Computes deterministic MOQ tiers, tooling amortization, and regional shipping (`SG/MY`, `SEA`, `China`).
4. Renders a 2D dieline canvas, a touchscreen Three.js preview, and a shape-aware SVG Dieline.
5. Generates a factory-ready RFQ with material specs, print rules, and supplier links.

## Documentation

- [Design Bible](docs/DESIGN-BIBLE.md) — Pop Studio tokens, typography, motion, onboarding, and responsive rules.
- [Workflow Guide](docs/WORKFLOW.md) — Creator journey, branch rules, and Cloud Run deployment steps.
- [UI/UX Reframe](docs/UX-REFRAME.md) — Three-stage Idea-First Workbench plan.
- [Architecture](docs/ARCHITECTURE.md) — Backend modules, safety guards, and canonical terms.
- [Deployment Runbook](docs/DEPLOY-TROUBLESHOOTING.md) — Cloud Run IAM, Vercel config, and HTTPS tunnel setup.

## Run Locally

```bash
cp .env.example .env
npm install
npm run lint
npm test
npm run test:e2e
npm start
```

Open `http://localhost:8080` in a browser. When testing without an API key, append `?demo=1`.

> [!NOTE]
> The local directory remains `merch-oracle` to preserve active preview tunnels while all commits target the `oracle` branch.
