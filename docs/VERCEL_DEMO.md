# Public static demo (local simulation)

No deployment or Vercel project is needed for the checks below. The repository root is the build context. Vite resolves frontend/src imports into shared/ including the road network, Dijkstra worker, allocation, analytics and local insights. Only frontend/dist is published. Keep the repository private unless the owner has explicitly reviewed sharing it.

## Reproduce locally

Node 22.17 or newer on the Node 22 line, npm, from the repository root:

```powershell
npm.cmd ci --prefix frontend
npm.cmd --prefix frontend run build:demo
npm.cmd --prefix frontend run preview -- --host localhost --port 4173 --strictPort
```

Use http://localhost:4173/ locally. The static files need no running backend. Test fresh loads and refreshes on /dashboard, /simulator, /optimization, /fleet, /packages, /analytics and /insights. Legacy paths /winter-simulator, /route-optimization, /fleet-management, /package-tracking and /ai-insights are supported. /cloud and /auth/callback show a local-only notice. Use navigation links to preserve the in-memory shift. Refresh starts a new shift. Named analytics snapshots use local storage per browser and origin. CSV and PDF files download locally.

## Future Vercel settings

**Stop before import or deployment during preparation.** Connecting a repository can trigger a real build or subsequent automatic deployments. After separate publication approval, confirm [Hobby plan eligibility](https://vercel.com/docs/plans/hobby) and [fair use](https://vercel.com/docs/limits/fair-use-guidelines) for the student project, repository ownership, intended usage and quotas. Stop on any payment, trial or upgrade prompt. Do not import private credentials, backend environment settings or Vercel integrations.

1. Using the approved personal project scope, open Add New → Project. Select the reviewed repository and revision only after the owner authorizes publishing. Do not authorize unrelated repositories.
2. Use the following settings. The checked-in root vercel.json sets the build commands and [Vite SPA rewrite](https://vercel.com/docs/frameworks/frontend/vite). Leave clean URLs disabled. Confirm the configuration matches the repository in Project Settings → Build and Deployment.

| Field | Value |
|---|---|
| Project name | frostroute-ai-demo (subject to availability) |
| Root Directory | repository root, ./ |
| Framework Preset | Other |
| Node.js | 22.x |
| Install Command | npm ci --prefix frontend |
| Build Command | npm --prefix frontend run build:demo |
| Output Directory | frontend/dist |
| Environment variables | none, including preview builds |
| Backend or functions | none |
| Domain | included vercel.app hostname only |

3. Do not change the root to frontend. The sibling shared/ modules and root rewrite configuration must remain visible. No outside-root setting is needed. The public demo mode ignores dotenv and VITE variables, removes the cloud page from its import graph and scans dist for common secret patterns, cloud endpoints, source maps and missing worker/PDF chunks. This is a guardrail, not a guarantee against arbitrary confidential text. Review frontend/public and the generated files before release. Never put secrets in public files, VITE variables or frontend code. The normal npm run build remains available for the separately configured cloud application.
4. After a future authorized release, repeat refresh tests on the real hostname, check static JS MIME types and the Network panel, test allocation, route search, assistant and export, then inspect usage. Vite preview approximates browser behavior but cannot prove Vercel routing, account eligibility or CDN performance.

The base map and terrain use public OpenFreeMap and elevation tiles over HTTPS. The elevation source uses a public third-party S3 hostname. It uses no project AWS credentials or project bucket. Internet connectivity, third-party tile availability, WebGL2 support and provider usage terms matter. Retain [map attribution](../frontend/MAP_SOURCES.md). A zero-cost requirement means no paid hosting, custom domain, serverless functions or AWS stack. If free hosting eligibility is uncertain, use the local preview.