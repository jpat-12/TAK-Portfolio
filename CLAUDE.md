# CLAUDE.md: TAK-Portfolio

Facts the code can't show. Layout, data fields and deploy details: README.md.

## Framework
Work here follows the TAK-Template-AgentWorkspace framework (its root CLAUDE.md). Run the
template's secret-scan preflight and stage files by name before every commit. Pull requests
go into `dev`, never `master`. Branch names: `feat/`, `fix/`, `bug/`, `sec/` or `req/` plus
1 to 4 words.

## Shape
- Static site: no build step, no packages, no automated tests.
- Preview: `python3 -m http.server 8080` from the repo root. Opening the HTML files directly
  fails because the pages fetch JSON.
- The live site deploys only from `master`, the default branch. A push to `dev` refreshes the
  `/dev/` preview. Keep paths relative so pages work at both. Never delete `dev`.
- Project list edits go in both `data/details.json` (the source) and `data/projects.json`
  (what the pages read). The deploy regenerates the second one but never commits it back.
- `node scripts/sync-projects.mjs` overwrites `data/projects.json` from GitHub. It needs a
  `GITHUB_TOKEN` in the environment to avoid the rate limit. Review the diff before keeping it.
- Case studies are separate text: `CASES` in `index.html`. Update them too when facts change.

## Content rules
- The repo is public. Never name a private repository or add personal data.
- Don't invent or round up numbers, dates or outcomes. Ask Jon if a claim has no source.

## Versioning
- None: no version number, tags or releases.

## Never run without Jon asking
- Anything that pushes, merges `dev` into `master` (that puts it live), or starts a deploy.
- Changes to `CNAME` or `.github/workflows/`.

## Done means
- All three pages (`/`, `/projects/`, `/constellation/`) checked in a browser at phone and
  desktop width, with no console errors. Say so if that wasn't done.
- `node --check scripts/sync-projects.mjs` passes and both data files are valid JSON.
- Secret-scan preflight clean.
