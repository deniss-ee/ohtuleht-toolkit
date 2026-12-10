# Roadmap

What is done and what is left. Status as of **2026-12-10**. There are no open issues: what is left is listed here, and an issue is opened when work on it starts.

## At a glance

| Phase | State |
|---|---|
| 0 Foundation | **Done**: tests, lint, type check (`yarn verify`), releases. No automatic checks on GitHub (the free plan does not run them) |
| 0b Brand manual | **Done**: colours, logos, fonts, brand eye |
| 1 Static generators and tools | **Done**: all banner kinds, the video editor, the tools, the guide |
| Refactor | **Done** ([REFACTOR.md](REFACTOR.md)) |
| 2 API on Cloudflare | A small Worker for the private guide values. The rest waits (see below) |
| 3 Login and hosting | Waits for IT |
| 4 Banner request and Task tracker | **Dropped** (2026-11-16): another in-house app does this. Code kept in the tag `archive/request-tracker` |

## Left: needs IT

1. **Company web server** ([COMPANY-SERVER.md](COMPANY-SERVER.md) is ready).
2. **Handover** ([TRANSFER.md](TRANSFER.md)): the repository and the Cloudflare account, revoke the author's tokens, turn on branch protection.
3. **Microsoft login** and the Worker's token check ([AUTH-MICROSOFT.md](AUTH-MICROSOFT.md)).

## Left: later, after login and an agreed address

| Idea | Was issue |
|---|---|
| The Worker reads an article by its number or link (title, picture); "paste article link" in the generator | #40, #42, #119 |
| A feed from the site's RSS, with a static file as fallback | #41 |
| Hosted banners served by a link; campaigns saved for everyone | #44, #45 |

## Left: content

1. Fill the **Guide**: screenshots ([GUIDE-SCREENSHOTS.md](GUIDE-SCREENSHOTS.md)) and the private values.
2. A native speaker reads the Estonian interface text (`content.et.ts`).

## Ideas (not planned)

| Idea | Notes |
|---|---|
| Header bar: typed text with a chosen brand font | Today the header is a picture, a colour or a logo (was issue #64) |
| Story split builder | The old `tools/legacy/two-article-generator` |
| CapCut template generator | The old `tools/legacy/capcut-template-generator` |
| Banner QA checker | Upload a zip; report size, ClickTag use, console errors, dark mode |
| Visual regression screenshots | One per template in CI |
| Campaign report | Impressions and clicks from an ad-server export |
| Chart and data embeds | Light inline SVG charts from CSV |
| Release notes from pull request titles | |

## Open questions

1. Visibility, hosting and the final addresses ([TRANSFER.md](TRANSFER.md#decisions-it-has-to-make)).
2. Which fonts are final (the list lives in `brand.json`).
3. Bookmarks: a hosted loader may be blocked by the site's content security policy, so the bookmark holds its own code.
