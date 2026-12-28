# TAK-Portfolio

Source for Jonathan Pattara's portfolio site at <https://jonathan.pattara.us> (set by `CNAME`).
It is a static site with no build step. Each page is a single HTML file with inline CSS and
JS, published by GitHub Pages from this repo.

**Just want to see the projects?** Go to <https://jonathan.pattara.us>. You don't need anything from this page. The rest
is for people who want to change the site or see how it works.

**Run it on your computer:** you need git and Python 3.

```bash
git clone https://github.com/jpat-12/TAK-Portfolio.git
cd TAK-Portfolio
python3 -m http.server 8080    # then open http://localhost:8080/
```

Opening `index.html` directly doesn't work, because the pages load the project list over HTTP.

## What it looks like

![The Field index on the home page: a searchable list of projects with filters above it](docs/images/home-field-index.png)

The Field index on the home page, filled from `data/projects.json`.

<img src="docs/images/home-phone.png" width="300" alt="The home page on a phone, with the first case study card">

The top of the home page on a phone.

## Layout

| Path | What it is |
|---|---|
| `index.html` | Home page. Its Field index section lists projects from `data/projects.json`. |
| `projects/index.html` | Searchable project list (Fuse.js). It reads `../data/projects.json`. |
| `constellation/index.html` | Interactive map of how the repositories relate. The home page also embeds it (`constellation/?embed`). It reads `data/projects.json` and `constellation/nodes.json` when it loads. |
| `constellation/nodes.json` | What the map needs that the project list doesn't have, see below. |
| `data/projects.json` | The project list every live page reads. **Generated**, see below. |
| `data/details.json` | Hand-written text for each project, keyed by repo name. |
| `scripts/sync-projects.mjs` | Builds `data/projects.json` from GitHub and `data/details.json`. |
| `assets/` | Photos and case-study images. |
| `robots.txt`, `sitemap.xml` | Help search engines find every page. Add new pages to the sitemap. |
| `google0544c1808ee2e281.html` | Proves to Google Search Console that Jonathan owns the site. Don't edit or delete it. |
| `.github/workflows/pages.yml` | Syncs the project list, then deploys to Pages. |

## How `data/projects.json` drives the site

The pages don't hard-code the project list. They fetch `data/projects.json` at load time
(with a cache-busting query string) and render cards from it, sorted by `order`, then by
`status`. Each entry has `id`, `name`, `description`, `highlight`, `context`, `role`, `year`,
`status` (`active` | `wip` | `legacy` | `docs` | `archived`), `url`, `demo`, `platforms`,
`tags` and `order`.

`scripts/sync-projects.mjs` writes the file. A repo is listed only if it is public, owned by
`jpat-12`, not a fork and not archived, **and** it opts in. A repo opts in with the
`portfolio` topic or a `.portfolio.json` file in its root. A `.portfolio.json` with
`{"hidden": true}` removes the repo from the list. For each field, the script uses the repo's
`.portfolio.json` first, then `data/details.json`, then the repo's GitHub metadata. Entries in
`data/details.json` marked `"manual": true` are listed even without a public repo, and they
get no source link. If no repo opts in, the committed `data/projects.json` is left unchanged.

To change how a project is described, edit `data/details.json` (or that repo's
`.portfolio.json`). A hand edit to `data/projects.json` is overwritten on the next sync.

Local run (the token is optional, but without one GitHub's rate limits apply):

```bash
GITHUB_TOKEN=<token> node scripts/sync-projects.mjs
```

## The constellation

The map's text, status and links come from `data/projects.json`, so they are written once. A
project with no `url` there is private and is left off the map. `constellation/nodes.json` adds a
line per project with its short name (`n`), category (`cat`), platform label (`plat`) and the
shared systems it links to (`hubs`, ids from `HUBS` in `constellation/index.html`):

```json
{"id": "my-plugin", "n": "My Plugin", "cat": "ATAK Plugin", "plat": "Java", "hubs": ["tak", "cap"]}
```

A project without a line still appears, in the category "Other" with no links. For a public
repository that isn't in the project list, leave out `id` and also give `st` (`live`, `active`,
`plan`, `docs` or `arch`), `tags`, `url` and `d` (description). This repo is public: never name a
private repository in `nodes.json`.

## How it deploys

`.github/workflows/pages.yml` runs on every push to `master`, once a day (09:17 UTC), and on
manual dispatch. It has two jobs:

1. **build** (read-only token): checks out the repo, runs `scripts/sync-projects.mjs`, and
   uploads the whole repo as the Pages artifact. The synced `data/projects.json` is
   deployed but not committed back.
2. **deploy**: publishes that artifact to GitHub Pages. This is the only job with
   `pages: write` and `id-token: write`.

The actions are pinned to commit SHAs. To upgrade one, look up the new tag's SHA (for example
`git ls-remote https://github.com/actions/checkout refs/tags/v4.4.0`) and update the SHA and
the comment together.

## Dev preview at `/dev/`

The `dev` branch is published at <https://jonathan.pattara.us/dev/>, so a change can be checked
on a real phone before it goes live.

- Work branches (`feat/...`, `fix/...`) merge into `dev`. A push to `dev` runs
  `.github/workflows/dev-preview.yml`, which starts the Pages deploy on `master`.
- `pages.yml` always builds from `master`. It checks out `dev` too, runs the sync script in
  both, and copies the `dev` branch into `/dev/` (without `CNAME`, with a `noindex` tag).
  The `github-pages` environment therefore only ever deploys from `master`.
- When `/dev/` looks right, merge `dev` into `master` to put it live.

Pages paths are relative, so a page works the same at `/` and at `/dev/`.

## Third-party assets

- Fuse.js `6.6.2` is loaded from jsDelivr's npm mirror with a Subresource Integrity hash. To
  upgrade, run `npm pack fuse.js@<ver>`, then
  `openssl dgst -sha384 -binary package/dist/fuse.min.js | openssl base64 -A`, and update
  the URL and `integrity` in `projects/index.html`.
- Google Fonts stylesheets can't take an SRI hash because Google builds the CSS for each
  browser. They are fonts only, not scripts.
