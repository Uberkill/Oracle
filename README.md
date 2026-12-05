# Merch Oracle

Merch Oracle is a creator-to-factory workbench built for JustBuildLah (Gemini 4 + Google Cloud Run).

## What It Does

1. Upload a product photo, sketch, or artwork from desktop or mobile.
2. Record casual voice constraints (Gemini Audio) or type goals without manufacturing jargon.
3. Compute deterministic unit cost, tooling amortization, and regional shipping (`SG/MY`, `SEA`, `China`).
4. Preview artwork on a 2D packaging canvas, rotate a Three.js 3D box, and download a parametric SVG dieline.
5. Copy a manufacturer-ready RFQ in English, Mandarin, Bahasa Melayu, or Bahasa Indonesia.

## Architecture

- **Cloud Run BFF (`src/server.js`):** Holds `GEMINI_API_KEY` in server environment variables and validates Gemini JSON output with `zod`.
- **Metering & Circuit Breaker (`src/ai-guard.js`):** Enforces per-IP rate limits, a daily call cap, an optional `DEMO_ACCESS_CODE`, and `?demo=1` fixtures.
- **Deterministic Cost Engine (`src/cost-engine.js`):** Computes MOQ tiers (`100 / 300 / 500 / 1000`) and preflight warnings without LLM price guessing.

## Run Locally

```bash
cp .env.example .env
npm install
npm test
npm start
```

Open `http://localhost:8080`. Add `?demo=1` to run offline fixtures without calling Gemini.
