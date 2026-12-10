# Design note: one draft model (refactor phase 2)

Status: **agreed (2026-12-08).** All five pull requests built; the table below shows the file names from before the move to `formats/<kind>/`. Plan: `docs/REFACTOR.md`, phase 2. Written 2026-12-08 against `develop`.

## Today

There are five kinds of work. Each one has its own draft shape, zip reader and saved shape:

| Kind (`Work.kind`) | Draft today | Files | Zip id | Reader |
|---|---|---|---|---|
| `banner` (articles desktop, mobile) | `Draft` in `lib/banner.ts` | `headerFile`, `adFile`, `logoFile`, `articleFiles{}` | `ol-banner` | `lib/zip.ts` + `legacy*.ts` (old banners) |
| `header` (header bar) | `HeaderDraft` | `picture`, `logo`, plus `embedUrl` (app only, not in the zip) | `ol-header` | `lib/header.ts` |
| `slider` (image slider 1250×400, 600×500) | `SliderDraft` | `files{}` | `ol-banner`, `kind: "image-slider"` | `lib/slider.ts` + `legacySlider.ts` |
| `frames` (picture loop) | `FrameDraft` | `files{}` | `ol-banner`, `kind: "frame-banner"` | `lib/frames.ts` |
| `responsive` | `ResponsiveDraft` | `files{}` | `ol-banner`, `kind: "responsive-banner"` | `lib/responsive.ts` |

Three kinds already share one shape, `{ config, files }`. The articles banner and the header bar are the odd ones. Because of them:
- `storage.ts` has five branches for saving and five for loading, and a separate "is it empty" test for each kind;
- `work.ts` tries the five zip readers one after another;
- `App.tsx` chooses the editor through a five-step `kind ===` chain.

## 1. The draft type

```ts
type Kind = "banner" | "header" | "slider" | "frames" | "responsive";   // the names stay: saved work keeps working

interface FileEntry { name: string; bytes: Uint8Array; dataUrl: string; avg?: string }   // today's HeaderFile, renamed

interface Work<K extends Kind = Kind> {
  kind: K;
  config: Configs[K];                  // unchanged: exactly what goes into the zip
  files: Record<string, FileEntry>;    // pictures, logos, videos (keys: see the mapping below)
  local?: { embedUrl?: string };       // settings that stay in the app and never go into the zip
}
```

- **`config` does not change.** It is what is written into `index.html`, so the banners stay byte-identical. The golden tests prove it.
- **`local`** exists only for the header bar's `embedUrl`. Putting `embedUrl` into `config` would change the banners.
- **How each kind maps:**
  - `banner`: the header picture, ad picture and logo go into `files` under `header`, `ad` and `logo`; article pictures under their file name (`pic-<id>.<ext>`). Role names, not file names, because a picture stays when its part is switched off (header back to colour, ad off), and switching back brings it back.
  - `header`: `picture` and `logo` go into `files` under those names; `embedUrl` goes into `local.embedUrl`.
  - `slider`, `frames`, `responsive`: they already have this shape.

## 2. The format registry

`apps/generator/src/formats/<kind>/` holds:
- `defaults.ts`, with `newWork`;
- `Editor.tsx`;
- `io.ts`, which holds:
  - `render`, which builds the HTML;
  - `fromZip`;
  - `isEmpty`;
  - `keep`, which decides which files are saved in the browser.

`formats/index.ts` lists them, together with the type ids from `Home` and `ContentMarketingHome`, their texts and their icons. Each editor is loaded only when it is needed, as today.

These files read the registry instead of their own lists:
- `App.tsx`;
- `work.ts`;
- `storage.ts`;
- `route.ts`;
- `Home`, `ContentMarketingHome` and `ContinueCard`.

**Done when** a sixth kind needs one new folder and one line in `formats/index.ts`, and nothing else.

## 3. Old work keeps opening

**Saved in the browser.** The new save carries `v: 2`. `loadWork` passes anything without `v` through one function, `fromV1`. That function holds the five old shapes in one place; it is the only place they remain. The next save then writes v2.

The list of saved work (`saved.ts`) reads only `kind`, `config` and `savedAt`. All three stay, so the list needs no change.

**Zips.** `importZip(file)`:
1. reads the settings embedded in the zip:
   - `ol-banner`, or `ol-header` for the header bar;
2. picks the format by `config.kind`:
   - `image-slider` is the slider;
   - `frame-banner` is the picture loop;
   - `responsive-banner` is the responsive banner;
   - an articles config with no `kind` field (zips from before) is the articles banner;
3. only when there are no settings at all (a banner from the old tools) does it load `legacy*.ts` on demand.

The guard: the zip round-trip tests (`apps/generator/test`, 9 tests) and the golden files pass unchanged.

## 4. Order of pull requests

Each pull request below is behaviour-preserving and passes `yarn verify`:

1. **Registry over the current code.** Add `formats/index.ts` with thin wrappers around today's modules. `App.tsx`, `work.ts` and the `isEmpty` test in `storage.ts` read it. No shapes change. (Opus)
2. **One shape.** The articles banner and the header bar move to `files` and `local`. `storage.ts` gets v2 and `fromV1`, so one save path and one load path. This is the riskiest step: test it at `/v2/` with real saved work before merging. (Opus)
3. **One zip reader.** Add `importZip` that chooses by `kind`, and load `legacy*.ts` lazily. (Sonnet)
4. **Folders.** Move each kind into `formats/<kind>/`, one kind per pull request. These are mechanical moves. (Sonnet)
5. **Lists.** `route.ts`, `Home`, `ContentMarketingHome` and `ContinueCard` read the registry. (Sonnet)

## Open questions

1. ~~Is this order right?~~ **Yes** (2026-12-08): the registry first, the shape second.
2. ~~Saving in the browser~~ **Kept as today** (behaviour-preserving): videos stay a named exception ("videos are not kept", as today, through each format's `keep`)? The alternative is a general size rule ("files above 2 MB are not kept"). The size rule is simpler, but it could also drop a very large picture that is kept today.
3. ~~Test step 2 at `/v2/` first?~~ **Yes** (2026-12-08).
