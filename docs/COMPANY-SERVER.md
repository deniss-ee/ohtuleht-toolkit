# Putting the toolkit on the company web server

**For IT.** The toolkit is a static site. The same build can run on the company web server **next to** GitHub Pages: both stay in use, nothing is switched off. This page is the hand-over. The general options are in [DEPLOY.md](DEPLOY.md) (this is its option C).

## What you need

| | |
|---|---|
| A place | A folder on the web server, or the root of a (sub)domain. Both work: the build uses relative paths |
| HTTPS | Required. The ad server and the bookmarks need it |
| A way to upload | SFTP, the hosting file manager, or a deploy job |
| Nothing else | No database, no Node.js and no PHP on the server. The site is only files |

## Put it online

1. On a computer with Node.js 20 and Yarn 1: `yarn install`, then `yarn build`.
2. Upload the **contents** of `apps/generator/dist/` (not the folder itself) to the place above.
3. Open the address and check the list below.

To update, repeat steps 1 and 2. Every release has a new set of files in `assets/` (their names carry a hash), so upload everything and remove the old `assets/` files afterwards.

> A ready-made build can also be taken from the live site's branch (`gh-pages`) instead of building it: it holds exactly what is published on GitHub Pages.

## Server settings

| File | Cache |
|---|---|
| `index.html` | `no-cache` (so people get the new version at once) |
| `assets/*` (names with a hash) | `max-age=31536000, immutable` |

All other files (`fonts/`, `logos/`, icons) can be cached for a day. No special rewrite rule is needed: the site has one page and uses the address query (`?section=...`) for direct links.

## Check list after upload

- [ ] Home opens and shows the cards, in English and Estonian (the **EN / ET** switch).
- [ ] A direct link opens the right place: `?section=content&make=header-bar`, `?section=video`, `?section=brand&tab=colours`.
- [ ] Reload and `Ctrl+F5`: no blank page, console free of red errors.
- [ ] A banner can be made and its zip downloaded.
- [ ] The video editor opens a short clip (Chrome or Edge).
- [ ] The browser offers **Install** ([INSTALL-APP.md](INSTALL-APP.md)).

## What still points at GitHub Pages

These keep working as they are. Change them only when the company address is the one people should use.

| Where | What it does | When the new address is final |
|---|---|---|
| `apps/generator/src/lib/bookmarklet.ts`, `LIVE_URL` | The two bookmarks open this address | Change it, build, publish. **People must drag the bookmarks in again** |
| `apps/generator/src/lib/signature.ts`, `LOGO_URL` | The e-mail signature logo is loaded from this address (follows `LIVE_URL`) | Follows `LIVE_URL`. Signatures already sent keep the old address, so keep GitHub Pages online while they are in use |
| `apps/api/wrangler.jsonc`, `ALLOWED_ORIGINS` | Which addresses may call the API | Add the new address **next to** the old one |
| The documents | Links in README and docs | Search the repository for `deniss-ee.github.io` |

## Good to know

- **Saved work belongs to one address.** The browser keeps "Continue" per address, so on the company address it starts empty. People can open a zip they downloaded before to carry on.
- **Both addresses show the same version only if both are updated.** Decide who uploads after each release ([RELEASES.md](RELEASES.md)).
- The repository and GitHub Pages are **public**. If the site must be internal only, put the company server behind single sign-on ([AUTH-MICROSOFT.md](AUTH-MICROSOFT.md)) and take GitHub Pages down.

## To decide with IT

1. The address (a subdomain such as `toolkit.<domain>` is the simplest) and whether it is a sub-folder or a root.
2. Who uploads, and how often (by hand after each release, or a deploy job).
3. Whether GitHub Pages stays as a public copy or is switched off once everyone has moved.
