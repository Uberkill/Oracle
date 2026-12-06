# Oracle Studio (Merch Oracle)

Oracle Studio is an idea-to-factory workbench built for indie creators and small merch brands.

## What Oracle Studio Does

1. Captures a base product photo, transparent artwork, and plain-English voice or text goals.
2. Extracts a validated JSON Spec through Gemini with optional OpenAI fallback.
3. Renders an un-skewed Three.js 3D preview, physical finishes, multi-layer art controls, and an SVG dieline.
4. Computes deterministic MOQ tiers (`100`, `300`, `500`, `1000`), tooling amortization, and regional shipping (`SG/MY`, `SEA`, `China`).
5. Fetches live wholesale market leads and exports factory RFQs in English, Mandarin, Bahasa Melayu, or Bahasa Indonesia.

## Project Deliverables

- [Pitch Deck (PDF)](docs/Oracle-Studio-Pitch-Deck.pdf) — Eight-slide 16:9 presentation for the Prompt Builders track.
- [Demo Video (MP4)](docs/Oracle-Studio-Demo.mp4) — Walkthrough video (`2:08`, `1920x1080`) with Gemini TTS voiceover.
- [Pitch Script](docs/PITCH-SCRIPT.md) — Timed narration script aligned to the slides and live demo.

## Documentation

- [Design Bible](docs/DESIGN-BIBLE.md) — Pop Studio tokens, typography, motion, onboarding, and responsive rules.
- [Workflow Guide](docs/WORKFLOW.md) — Creator journey, branch rules, and deployment steps.
- [UI/UX Reframe](docs/UX-REFRAME.md) — Three-stage Idea-First Workbench design.
- [Architecture](docs/ARCHITECTURE.md) — Backend modules, safety guards, and canonical terms.
- [Deployment Runbook](docs/DEPLOY-TROUBLESHOOTING.md) — Cloud Run, Vercel, and Cloudflare Tunnel setup.

## Run Locally

```bash
cp .env.example .env
npm install
npm run lint
npm test
npm run test:e2e
npm start
```

Open `http://localhost:8080` in a browser. Append `?demo=1` when testing without an API key.

## Hosting on Cloudflare

Oracle Studio runs as a Node.js Express server (`npm start` on port `8080`) to keep `GEMINI_API_KEY` and `OPENAI_API_KEY` private. Point a named Cloudflare Tunnel (`cloudflared`) or Cloudflare Container at `src/server.js` using the included [Dockerfile](Dockerfile).
