# Orca Console

Static frontend prototype for the Orca Systems AI compute-management platform. A client-side dashboard with no backend and no real hardware integration — all values are simulated for demonstration.

Configured for GitHub Pages deployment via GitHub Actions. The site is available after the first successful Pages workflow run on `main`.

## Tech stack

- React 19 + TypeScript (strict)
- Vite (production build)
- Recharts (time-series visualisation)

## Local development

Requires Node.js 20 or newer and npm (CI uses Node.js 24).

1. Install dependencies: `npm install`
2. Start the dev server: `npm run dev`
3. Open `http://localhost:5173/orca-console/`

No environment variables, backend or API keys are needed. All data comes from the bundled mock dataset in `src/lib/mock/`. Workload actions are simulated in memory and reset on reload. Settings are stored only in this browser's `localStorage`.

## Build

`npm run build` runs the strict TypeScript check (`tsc --noEmit`) first, then builds the static site into `dist/` (ignored by git).

To check the production build locally, run `npm run preview` and open `http://localhost:4173/orca-console/`. `npm run lint` runs the type-check only; no test runner is installed.

## Deployment (GitHub Pages)

| Item | Value |
|------|-------|
| Repository | `ORCA-Systems/orca-console` |
| Deploy branch | `main` |
| Expected Pages URL | `https://orca-systems.github.io/orca-console/` |
| Vite base path | `/orca-console/` |
| Routing | Hash-based (`#/overview`, `#/compute`, `#/workloads`, `#/activity`, `#/settings`) |
| Build output | `dist/` (ignored by git) |
| Workflow | `.github/workflows/deploy.yml` |

Hash-based routing needs no server rewrites or `404.html`, so client-side navigation works under the repository subpath on GitHub Pages.

### Required GitHub repository settings

1. Open **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Open **Settings → Environments → `github-pages`** (GitHub creates it on the first deployment). Optionally add a deployment branch rule so only `main` can deploy.
4. Keep **Actions** enabled. No repository secrets or personal access tokens are required. The workflow uses the built-in `GITHUB_TOKEN` with least-privilege permissions declared in the workflow file.

### Publishing steps

1. Push or merge the changes to `main`.
2. In **Actions**, select **Deploy to GitHub Pages** and wait for both the `build` and `deploy` jobs to pass.
3. Open `https://orca-systems.github.io/orca-console/` and confirm the page, orca icon and navigation load.

The workflow runs automatically on pushes to `main` and can also be started manually with **Run workflow** on `main`.

### If the repository name or URL changes

Update the base path in both places:

- `vite.config.ts` (`base`, default `/orca-console/`)
- `VITE_BASE` in `.github/workflows/ci.yml` and `.github/workflows/deploy.yml`

## Scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` | Start Vite dev server at `http://localhost:5173/orca-console/` |
| `npm run build` | Type-check then build static files to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Run TypeScript type-check only |
