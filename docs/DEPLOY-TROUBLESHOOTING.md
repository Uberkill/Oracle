# Oracle Deployment Runbook

This runbook records Cloud Run, Vercel, and tunnel deployment steps for Oracle.

## 1. Cloud Run Status

- **Service URL:** `https://oracle-git-972569499488.asia-southeast1.run.app`
- **Project Number:** `972569499488`
- **Source Repo:** `https://github.com/Uberkill/Oracle` (`main` and `oracle` branches)
- **Build Target:** `Dockerfile` on port `8080`

## 2. Fix Developer Connect IAM `403` Error

When Cloud Build fails with `developerconnect.gitRepositoryLinks.fetchReadToken` denied (`IAM_PERMISSION_DENIED`), grant the read token role.

1. Open IAM for project `972569499488` in Google Cloud Console.
2. Enable **Include Google-provided role grants**.
3. Locate `972569499488@cloudbuild.gserviceaccount.com` or `972569499488-compute@developer.gserviceaccount.com`.
4. Add role **`Developer Connect Read Token Accessor`**.
5. Save changes and click **Retry** on the failed build in Cloud Build History.

> [!NOTE]
> Add `GEMINI_API_KEY` under **Variables & Secrets** in Cloud Run before verifying live vision calls.

## 3. Vercel Alternative

1. Open `https://vercel.com/new` and import `Uberkill/Oracle`.
2. Add `GEMINI_API_KEY` in Environment Variables.
3. Click **Deploy**. Vercel reads `vercel.json` automatically.

## 4. Cloudflare / Tailscale Permanent Tunnel

When deploying from the local Windows host without Cloud Run:

1. Enable Tailscale Funnel once at `https://login.tailscale.com/f/funnel?node=nrpiHggtr921CNTRL`.
2. Run `tailscale funnel --bg 8080` for a permanent HTTPS URL.
3. Or install `cloudflared` and point a Cloudflare Tunnel to `http://localhost:8080`.
