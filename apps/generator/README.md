# The toolkit web app

The part people use: a static site in English and Estonian (the **EN / ET** switch), built with React 19, Vite, Tailwind v4 and shadcn/ui. Looking for what it does, not how it is built? Start at the [main README](../../README.md).

## Sections

| Section | What is in it |
|---|---|
| **Home** | Search, "Continue" for unfinished work, a card for every section |
| **Content marketing** | Articles banners, image sliders, picture loop, responsive banner, header bar |
| **Video editor** | Clips, vertical 9:16, subtitles and cards, MP4 made in the browser |
| **Tools** | Image cropper, movie banner, gift card, email signature, tracking links, article scraper, picture link converter |
| **Brand manual** | Colours, logos, fonts, the brand eye |
| **Guide** | The new-employee handbook (Estonian) |

## Run it

```bash
yarn install
yarn dev            # http://localhost:5173
```

`yarn dev` first builds the banner runtime (`packages/banner-runtime`), because it is inlined into every banner. Before a merge run `yarn verify` from the repository root.

## Build and upload

```bash
yarn build          # writes apps/generator/dist/
```

Upload the **contents** of `apps/generator/dist/` to any static host over HTTPS: GitHub Pages ([DEPLOY.md](../../docs/DEPLOY.md)) or the company web server ([COMPANY-SERVER.md](../../docs/COMPANY-SERVER.md)).

## Where things are

```
src/App.tsx          the shell: which page, which draft, the address
src/pages/           Home, the editors, the tools, the video editor, the brand manual, the guide
src/components/      shared parts (editor/, video/, ui/)
src/lib/             one module per banner kind, saved work, zip, direct links, picture optimiser
src/content.*.ts     every interface text (en, et); the guide is guide-content.ts
test/                zip round trips and saved-work tests
```

Interface text: [LANGUAGES.md](../../docs/LANGUAGES.md). Guide text: [GUIDE.md](../../docs/GUIDE.md). How each tool works: the index in [docs/README.md](../../docs/README.md).

## Settings

None are required. Optional, set at build time and not secret (they end up in the build): `VITE_API_URL`, the address of the API (the default is the Worker in `lib/sync.ts`). The API must allow the site's address (`ALLOWED_ORIGINS` in `apps/api/wrangler.jsonc`). Article pictures are loaded from `p.ohtuleht.ee` by the banner itself.

## Open items

- Fetching an article by number needs a Worker route (#119, [CLOUDFLARE.md](../../docs/CLOUDFLARE.md)).
- Microsoft login ([AUTH-MICROSOFT.md](../../docs/AUTH-MICROSOFT.md)).
- The Estonian wording is a first draft: a native speaker should read it.
- Clean-up of the code in small steps: [REFACTOR.md](../../docs/REFACTOR.md).
