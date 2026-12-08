<div align="center">

<img src="packages/brand/logos/wordmark-red.svg" alt="Õhtuleht" width="260">

# Toolkit

**Banners, video subtitles, pictures and the brand, all in one place.**<br>
For the Õhtuleht newsroom, ad sales and marketing. Runs in the browser, in English and Estonian.

### [**Open the toolkit →**](https://deniss-ee.github.io/ohtuleht-toolkit/)

[For colleagues](#for-colleagues) · [What's new](#whats-new) · [For IT](#for-it) · [All documents](docs/README.md)

<br>

<img src="docs/images/home.jpg" alt="The Home page: search, open an earlier banner, and a card for every section" width="800">

</div>

---

## For colleagues

No installing and no account. Open the link, pick what you want to make, download the file.

### What do you want to do?

| I want to... | Use | What you get |
|---|---|---|
| 📰 Advertise articles | [Articles banner](https://deniss-ee.github.io/ohtuleht-toolkit/?section=content&make=articles-1250x400) (also [mobile](https://deniss-ee.github.io/ohtuleht-toolkit/?section=content&make=articles-mobile)) | A zip for the ad server |
| 🖼️ Show a client's pictures | Image slider: [desktop](https://deniss-ee.github.io/ohtuleht-toolkit/?section=content&make=image-slider-1250x400), [mobile](https://deniss-ee.github.io/ohtuleht-toolkit/?section=content&make=image-slider-600x500) | A zip for the ad server |
| 🔁 Replace a heavy GIF | [Picture loop](https://deniss-ee.github.io/ohtuleht-toolkit/?section=content&make=frame-banner) | A much lighter banner |
| 📐 Make a 200 px high banner | [Responsive banner](https://deniss-ee.github.io/ohtuleht-toolkit/?section=content&make=responsive-banner) | Small and large version |
| 🎯 Head a theme page | [Header bar](https://deniss-ee.github.io/ohtuleht-toolkit/?section=content&make=header-bar) | The bar for the page |
| 💬 Subtitle a short video | [Video editor](https://deniss-ee.github.io/ohtuleht-toolkit/?section=video) | MP4 with the text in the picture, or a subtitle file |
| 🎬 Put a video on a picture | [Movie banner](https://deniss-ee.github.io/ohtuleht-toolkit/?section=tools&tool=movie-banner) | Two zips |
| ✂️ Fit a picture to 1920×1080 | [Image cropper](https://deniss-ee.github.io/ohtuleht-toolkit/?section=tools&tool=image-cropper) | A JPG |
| 🎁 Sell a subscription as a gift | [Gift card](https://deniss-ee.github.io/ohtuleht-toolkit/?section=tools&tool=gift-card) | A4 PDF and an e-mail picture |
| ✍️ Make my e-mail signature | [Email signature](https://deniss-ee.github.io/ohtuleht-toolkit/?section=tools&tool=email-signature) | Ready for Outlook |
| 🔗 Track where visitors came from | [Tracking links](https://deniss-ee.github.io/ohtuleht-toolkit/?section=tools&tool=utm-builder) | Links with UTM labels |
| 📋 Copy an article's title and picture | [Article scraper](https://deniss-ee.github.io/ohtuleht-toolkit/?section=tools&tool=article-scraper), [Picture link converter](https://deniss-ee.github.io/ohtuleht-toolkit/?section=tools&tool=picture-converter) | Text and links to paste |
| 🎨 Find a colour, logo or font | [Brand manual](https://deniss-ee.github.io/ohtuleht-toolkit/?section=brand&tab=colours) | Colour codes, SVG, PNG, fonts, logos of our titles |
| 👋 Get started as a new employee | [Guide](https://deniss-ee.github.io/ohtuleht-toolkit/?section=guide) (Estonian, still being written) | First-days checklist |

<div align="center">
<img src="docs/images/tools.jpg" alt="The Tools page with a picture tile for each tool" width="600">
&nbsp;
<img src="docs/images/phone.jpg" alt="The Tools page on a phone" width="170">
</div>

### Subtitles in five steps

1. Drop your video on the page (several clips work too).
2. Press **Add subtitle** where someone starts speaking, and type. **Enter** starts the next one.
3. Add a **card** for a person's name or a title. A name alone is enough.
4. Check it in the preview. Drag a card to move it.
5. Press **Download MP4**.

The video never leaves your computer. Use Chrome or Edge on a computer. [More about the video editor](docs/VIDEO-EDITOR.md).

### Good to know

- **Your work is saved in this browser.** Come back and press **Continue**. It is not shared with other computers.
- **To edit an old banner**, open the zip you downloaded earlier.
- **Share a page** by copying its address.
- **Shortcuts:** `/` searches on Home, `Ctrl+S` downloads when the top bar says it is ready.
- **Make it an app** with its own icon, on a computer or phone: [how to install](docs/INSTALL-APP.md).
- **Something looks old?** Press `Ctrl+F5` (Mac: `Cmd+Shift+R`).

---

## What's new

**Latest fixes**

- Video subtitles: a card with only a name can be downloaded, and the timeline shows the name.
- Video subtitles: cards left blank disappear by themselves.
- Phones: the pictures on the tool tiles look like on a computer.
- Video subtitles: **Remove the sound** switch.

**Version 0.5.0** (December 2026)

- 🎬 Video subtitles grew into a simple **video editor**: several clips, fades, trimming, plain subtitles and design cards, text edited right on the video.
- 📱 The toolkit can be **installed as an app**.
- 🏷️ **Logos of our titles** in the brand manual, also as print PDFs.
- ✨ Editors use the whole screen, and everything works on the smallest phones.

Every change: [CHANGELOG.md](CHANGELOG.md).

---

## For IT

**Taking over this repository?** Start with [docs/TRANSFER.md](docs/TRANSFER.md).

### How it fits together

```mermaid
flowchart LR
  user([Browser]) --> app["Web app (static files)<br/>React + Vite"]
  app --> pages[("GitHub Pages<br/>branch gh-pages")]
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

### Status and limits

- In daily use. A behaviour-preserving clean-up is under way: [docs/REFACTOR.md](docs/REFACTOR.md). Longer view: [docs/ROADMAP.md](docs/ROADMAP.md).
- The site and this repository are **public**. Never commit secrets, customer material or personal data: [SECURITY.md](SECURITY.md).
- **Not built:** Microsoft login and sending mail ([plan](docs/AUTH-MICROSOFT.md)), CI and lint, a final home for the site.

### Run it locally

You need Node.js 20 or newer and Yarn 1. Use Yarn only, never `npm` or `npx`. On Windows, Yarn installs with `winget install Yarn.Yarn`.

```bash
yarn install
yarn dev        # http://localhost:5173
```

| Command | What it does |
|---|---|
| `yarn verify` | Everything to run before a merge: types, tests, build, size limits, doc links. On a fresh clone run `yarn workspace @ohtuleht/banner-runtime build` first |
| `yarn test` | Golden banner files, rule tests, zip round trips |
| `yarn build` | Builds the app into `apps/generator/dist/` |
| `yarn workspace @ohtuleht/banner-runtime dev` | Slider test page, port 5174 |
| `yarn guide:docs` | Regenerates the guide's screenshot and value lists in `docs/` |
| `cd apps/api && yarn wrangler dev` | The API locally (no account needed) |

### Publish

The site is published by hand from `develop` to the `gh-pages` branch:

```bash
bash tools/publish.sh        # the live site
bash tools/publish.sh v2     # a test copy at /v2/, next to the live site
```

Details, other hosts and the custom domain: [docs/DEPLOY.md](docs/DEPLOY.md). The API: [docs/CLOUDFLARE.md](docs/CLOUDFLARE.md).

### Repository layout

```
apps/generator/            the web app
apps/api/                  Cloudflare Worker and database migrations
packages/banner-runtime/   the script inside the banners
packages/templates/        banner templates and rules
packages/brand/            colours, logos, fonts
tools/                     publishing, doc scripts, bookmarks, archived old tools
docs/                      documentation
```

### Links that open a place directly

| Add to the site address | Opens |
|---|---|
| `?section=content&make=header-bar` | A new banner (`articles-1250x400`, `articles-mobile`, `image-slider-1250x400`, `image-slider-600x500`, `frame-banner`, `responsive-banner`, `header-bar`) |
| `?section=video` | The video editor (old links `?section=tools&tool=video-subtitles` still work) |
| `?section=tools&tool=image-cropper` | A tool (`image-cropper`, `movie-banner`, `gift-card`, `email-signature`, `utm-builder`, `article-scraper`, `picture-converter`) |
| `?section=brand&tab=colours` | Brand manual (`colours`, `logos`, `fonts`, `eye`) |
| `?section=guide&topic=esimene-paev&step=3` | A step in the guide |
| `&lang=et` or `&lang=en` | The language |

### How we work

Issue, branch from `develop`, pull request into `develop`, squash merge. `main` is for releases. See [CONTRIBUTING.md](CONTRIBUTING.md), [docs/WORKFLOW.md](docs/WORKFLOW.md) and the [index of all documents](docs/README.md).

Built with an AI assistant (Claude Code); its rules are in [CLAUDE.md](CLAUDE.md). You do not need it to work on the code ([docs/AI-ASSISTANT.md](docs/AI-ASSISTANT.md)).
