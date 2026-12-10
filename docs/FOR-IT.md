# For IT and contributors

**Taking over this repository?** Start with [TRANSFER.md](TRANSFER.md). The people who only use the toolkit need nothing from this page: they start at the [README](../README.md).

## How it fits together

```mermaid
flowchart LR
  user([Browser]) --> app["Web app (static files)<br/>React + Vite"]
  app --> pages[("GitHub Pages<br/>branch gh-pages")]
  app --> company[("Company web server<br/>same files")]
  app -. guide values .-> api["Cloudflare Worker<br/>+ D1 database"]
  app --> banners["Banner zips<br/>no dependencies"]
  banners --> ads([Ad server])
```

| Part | Technology | Notes |
|---|---|---|
| Web app, `apps/generator` | React 19, TypeScript, Vite, Tailwind v4, shadcn/ui | Banners, video (WebCodecs with Mediabunny) and pictures are all made in the browser |
| API, `apps/api` | Cloudflare Worker + D1 | **Test mode, no login.** Keeps the guide's values; the briefs and clients routes are no longer used |
| Slider script, `packages/banner-runtime` | Plain JavaScript | Inside the banners, budget 3 KB gzip |
| Templates, `packages/templates` | TypeScript | Banner HTML and CSS, colour rules, validation, gift card PDF writer |
| Brand, `packages/brand` | `brand.json` and SVG | One source for colours, logos and fonts |

## Status and limits

- In daily use. A behaviour-preserving clean-up is under way: [REFACTOR.md](REFACTOR.md). Longer view: [ROADMAP.md](ROADMAP.md).
- The site and the repository are **public**. Never commit secrets, customer material or personal data: [SECURITY.md](../SECURITY.md).
- **Not built:** Microsoft login and sending mail ([plan](AUTH-MICROSOFT.md)), publishing on merge.

## Run it locally

You need Node.js 20 or newer and Yarn 1. Use Yarn only, never `npm` or `npx`. On Windows, Yarn installs with `winget install Yarn.Yarn`.

```bash
yarn install
yarn dev        # http://localhost:5173
```

| Command | What it does |
|---|---|
| `yarn verify` | Everything to run before a merge: lint, types, tests, build, size limits, doc links. On a fresh clone run `yarn workspace @ohtuleht/banner-runtime build` first |
| `yarn test` | Golden banner files, rule tests, zip round trips |
| `yarn build` | Builds the app into `apps/generator/dist/` |
| `yarn workspace @ohtuleht/banner-runtime dev` | Slider test page, port 5174 |
| `yarn guide:docs` | Regenerates the guide's screenshot and value lists in `docs/` |
| `cd apps/api && yarn wrangler dev` | The API locally (no account needed) |

## Publish

Two hosts can serve the same build.

```bash
bash tools/publish.sh        # GitHub Pages, the live site (run on develop)
bash tools/publish.sh v2     # a test copy at /v2/, next to the live site
```

- GitHub Pages, other hosts, the custom domain: [DEPLOY.md](DEPLOY.md).
- The company web server (steps, settings, check list): [COMPANY-SERVER.md](COMPANY-SERVER.md).
- A release (version number, notes): [RELEASES.md](RELEASES.md). The API: [CLOUDFLARE.md](CLOUDFLARE.md).

## Repository layout

```
apps/generator/            the web app
apps/api/                  Cloudflare Worker and database migrations
packages/banner-runtime/   the script inside the banners
packages/templates/        banner templates and rules
packages/brand/            colours, logos, fonts
tools/                     publishing, doc scripts, bookmarks, archived old tools
docs/                      documentation
```

## Links that open a place directly

Add these to the site address.

| Add | Opens |
|---|---|
| `?section=content&make=header-bar` | A new banner (`articles-1250x400`, `articles-mobile`, `image-slider-1250x400`, `image-slider-600x500`, `frame-banner`, `responsive-banner`, `header-bar`) |
| `?section=video` | The video editor (old links `?section=tools&tool=video-subtitles` still work) |
| `?section=tools&tool=image-cropper` | A tool (`image-cropper`, `movie-banner`, `gift-card`, `email-signature`, `utm-builder`, `article-scraper`, `picture-converter`) |
| `?section=brand&tab=colours` | Brand manual (`colours`, `logos`, `fonts`, `eye`) |
| `?section=guide&topic=esimene-paev&step=3` | A step in the guide |
| `&lang=et` or `&lang=en` | The language |

## How we work

Issue, branch from `develop`, pull request into `develop`, squash merge. `main` is for releases. See [CONTRIBUTING.md](../CONTRIBUTING.md), [WORKFLOW.md](WORKFLOW.md) and the [index of all documents](README.md).

Built with an AI assistant (Claude Code); its rules are in [CLAUDE.md](../CLAUDE.md). You do not need it to work on the code ([AI-ASSISTANT.md](AI-ASSISTANT.md)).
