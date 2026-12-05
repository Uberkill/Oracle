# Oracle Workflow

This document defines the Creator workflow, the repository branch workflow, and the Cloud Run deployment steps.

## 1. Creator Workflow

Oracle guides a Creator from a rough idea to a factory-ready RFQ in three stages.

1. **Idea Capture:** Pick an onboarding starter, upload transparent PNG/SVG art, snap a photo, or record voice constraints.
2. **Design and Spec:** Adjust dimensions (`mm`), print DPI, 2D placement, finish, 3D shape, quantity, and shipping region.
3. **Factory Output:** Export the shape-aware SVG Dieline, copy the localized RFQ, and open supplier sourcing links.

## 2. Repository Workflow

1. Keep the local working directory at `C:\Users\oob\.gemini\antigravity\scratch\merch-oracle`.
2. Commit all Oracle features, docs, and UI updates to the `oracle` and `main` branches.
3. Push updates to `https://github.com/Uberkill/Oracle`.
4. Run `npm run lint`, `npm test`, and `npm run test:e2e` before every push.

> [!IMPORTANT]
> Never commit `.env` files or API keys to any branch.

## 3. Cloud Run Deployment Workflow

When deploying updates to Cloud Run, connect the service to `Uberkill/Oracle`.

1. Open Cloud Run in Google Cloud Console.
2. Select continuous deployment from GitHub repository `Uberkill/Oracle`.
3. Set the target branch to `oracle` (or merge `oracle` into `main` first).
4. Set the build type to `Dockerfile` on port `8080`.
5. Add `GEMINI_API_KEY` as a runtime environment variable in Cloud Run.
6. See [Deployment Runbook](DEPLOY-TROUBLESHOOTING.md) for Developer Connect IAM fixes, Vercel, and tunnel options.
