# Refactoring plan

The toolkit grew feature by feature in three weeks. Everything works, but the same idea is now written several times and the site ships more than it needs. This is the plan to make it **lighter, simpler and safer to change** without changing what people see. First measured on `develop` on **2026-11-16**, updated on **2026-12-10**.

Each phase is one or more small pull requests; a ready prompt for the AI assistant is at the end of each phase.

## Progress

The first round was built on a separate branch (`v2`, tested next to the old version at `/v2/`) and merged into `develop` on 2026-11-16. For a risky later phase the same can be done again: `bash tools/publish.sh v2` publishes any branch to `/v2/` without touching the site.

| Done | Result |
|---|---|
| Banner request and Task tracker removed (2026-11-16; another in-house app does this; tag `archive/request-tracker`) | 16 files and one dependency gone; script 318 to 283 KB gzip |
| Phase 0, steps 1 and 2: golden file per banner format, tests for picture, colour, validation and fade rules | 30 tests, `yarn test` |
| Phase 1, steps 1.1 and 1.2: pages, banner code and the chosen language load on demand | First download **318 to about 120 KB gzip** (script 71, app 34, one language 15) |
| Phase 1, steps 1.5 and 1.6 (part): the 10 MB podcast bundle removed from `tools/legacy` (tag `legacy-podcast`), `shadcn` is a dev dependency only | Repository 10 MB lighter. Closes #7 |
| Phase 0, step 3: zip round trip for every banner kind (articles desktop and mobile, header bar, slider desktop and mobile, picture loop, responsive): build the zip, open it through `openZip`, expect the same kind and settings | `apps/generator/test/`, 9 tests |
| Phase 0, step 5: all checks in one local command, `yarn verify` (types of all workspaces, tests, build, banner script size, first-load script budget 90 KB gzip, docs links). A GitHub Actions version was tried and removed: it needs GitHub billing in order, and the project runs on the free plan | `package.json`, `tools/check-bundle.mjs` |
| Phase 1, step 1.3 (part): the `.woff` fallbacks are taken out of the font CSS at build (`woff2Only` in `vite.config.ts`); the 8 `.woff` files the gift card's PDF writer reads stay. Fira still loads with the app: it is used on Home tiles, in previews and in the video canvas | 31 font files and about 0.9 MB out of `dist/` (19 to 18 MB) |
| Weight meters never block a download; above the guide value the pill and the bar turn yellow | |
| Phase 5, step 5.1: the picture sizes (54 desktop, 48 phone), the size rewriting and the uploaded-picture name live in one file, `packages/templates/src/pictures.ts`; the app imports them from there | Banners byte-identical; 2 more rule tests |
| Phase 1, step 1.6 (rest): decided to **keep** the `cn` package (`clsx` + `tailwind-merge`). The shadcn components pass their own classes and yours through it and rely on `tailwind-merge` to let the later class win; a small local helper would lose that | Nothing to do |
| Phase 2, pull request 1 of 5 (order agreed, `docs/notes/draft-model.md`): one list of the five banner kinds, `apps/generator/src/formats/` (light half: kinds, editors; heavy half `io.ts`: new draft, zip reader, "is it empty"). `App.tsx` has no `kind ===` chain, `work.ts` and the empty test in `storage.ts` read the list | Behaviour unchanged; first load 68.6 KB gzip |
| Phase 2, pull request 2 of 5: one draft shape `{ config, files, local? }` for every kind (articles banner and header bar moved to `files`; `lib/files.ts`), one save and one load path in `storage.ts` (`v: 2`), old saved work read once by `fromV1`. Tested at `/v2/` first; merged 2026-12-09 | 8 tests for saved work, old and new |
| Phase 2, pull request 3 of 5: opening a zip reads its page once, picks the one reader that claims it (each kind says so in `formats/io.ts`), and downloads the readers for old banners only for an old banner | About 6 KB gzip less in the zip code; 3 new tests for old banners |
| Phase 1, step 1.4: the three font zips moved to the GitHub release `brand-fonts`; the brand manual links there | `dist/` 18 to about 6 MB |
| Phase 2, pull requests 4 and 5: every kind lives in `formats/<kind>/`; the address, Home and the "Continue" card read the one list | A new banner type is one folder and one line |
| Phase 3 (shared parts): one top bar for the three full-screen editors (`EditorTop`), one helper each for slow jobs, downloads and the optimiser message (`useJobs.ts`) | Less code written twice. The editors keep their own layouts, so nothing looks different |
| Phase 4: the address is handled by one hook (`lib/useRoute.ts`), the app's internal messages are typed (`lib/events.ts`) | `App.tsx` is shorter |
| Phase 0, step 4: lint with `oxlint` (`yarn lint`, part of `yarn verify`). ESLint's TypeScript parser does not support TypeScript 7, and Prettier was left out so no file is reformatted | Rules of hooks and common mistakes are checked |
| Phase 5, step 5.3 (part): the CSS reset of the article and slider banners is written once | Banners byte-identical |

**Not done, on purpose** (small gain, real risk of changing a banner or a screen):

- Phase 3: moving all five editors into `ToolShell` and splitting the slider editor. It changes how three editors look; do it with a design decision, not as a refactor.
- Phase 5, steps 5.2 and 5.4: an `html` helper and shorter settings blocks. They change the bytes of generated banners.
- Phase 0, step 6: publishing on merge needs GitHub Actions, which does not run on the free plan. `bash tools/publish.sh` stays.

**Left, needs IT:** the company web server ([COMPANY-SERVER.md](COMPANY-SERVER.md)), and phase 6 (one host for app and API, Microsoft login).

## Where we are (measured)

Measured on **2026-12-10**. The "Was" column is the first measurement, from 2026-11-16.

| What | Was | Now | Why it matters |
|---|---|---|---|
| First download (script, gzip) | 318 KB, one file with all 20 pages and both languages | **70 KB** for the app; the editors, the tools and one language load when needed (`yarn verify` budget: 90 KB) | Home opens fast |
| `dist/` | 16 MB | **6 MB** (the font zips moved to a GitHub release) | Quick to publish |
| Fonts | 73 files, 33 old `.woff` copies | 40 `.woff2` and the 8 `.woff` files the gift card reads | Done in step 1.3 |
| Picture optimiser (WebAssembly) | 1.0 MB | Same, loaded only when a picture is chosen | Leave it |
| Source | 14 900 lines of TypeScript | **16 400** lines (the video editor was added) | Growing: the structure work matters |
| Banner kinds | 5 draft shapes, 5 readers, 2 ways to keep files | **One shape, one save path, one list, one folder each** | A new banner type touches fewer files |
| Picture size rules | In 5 places | **One file**, `packages/templates/src/pictures.ts` | Closes the 48-on-desktop bug class |
| Tests | None | **140** (templates 81, app 59) and `yarn verify` | Changes are checked before a merge |
| CI, lint | None | Lint in `yarn verify`; no CI (GitHub Actions needs billing) | Every merge relies on `yarn verify` run by hand |
| Publishing | By hand | By hand: `bash tools/publish.sh` | Phase 0 step 6 |
| Repository | 10 MB of legacy podcast files | Gone (tag `legacy-podcast`) | |
| Banner runtime | 1.7 KB gzip of a 3 KB budget | Same | Good. Do not touch |

## Rules for the whole refactor

1. **Behaviour does not change.** A refactor pull request changes no pixel and no generated byte, unless it says so in its title.
2. **The safety net comes first** (phase 0). No structural change before the generated banners are pinned by tests.
3. **One idea per pull request**, reviewable in ten minutes. No "while I was there".
4. **Generated banners stay byte-identical** to the golden files, or the pull request shows the diff and says why.
5. **Old zips keep opening.** Every zip format made so far has a fixture in the tests.
6. Measure before and after: script size (gzip), `dist/` size, runtime size. Write the numbers into the pull request.

## Phase 0: safety net (do this first)

**Goal:** a change that breaks a banner fails a check instead of reaching ad sales.

1. **Vitest** in `packages/templates`: one fixture config per format (articles desktop with and without ad, articles mobile, slider desktop and mobile, picture loop fixed and responsive, responsive banner video and pictures, header bar). Render each and compare with a stored golden `index.html`.
2. **Unit tests for the rules that already broke**: picture sizes (desktop never 48, mobile 48 unless an own picture, uploaded `pic-*` names), `validate`, colour contrast (`readableOn`, brand text rule), zip name stamps, fade timeline (`frameTimeline`, never a moment without a solid picture).
3. **Zip round trip** in the app (Vitest + jsdom): build a zip from each fixture, open it again, expect the same draft. Add one real old Swiper zip per legacy importer (made-up content, no customer material).
4. **ESLint + Prettier** with the current style (long lines are the house style: set the print width to match, do not reformat the world). One format-only commit, clearly labelled.
5. **GitHub Actions on every pull request:** typecheck (all workspaces), tests, build, runtime size budget, `yarn docs:check`, and a **bundle budget** (fails when the first-load script grows above the agreed number).
6. **Publish on merge to `develop`**: the same steps as [DEPLOY.md](DEPLOY.md) in a workflow using the built-in `GITHUB_TOKEN`. No personal token in a chat any more. (An earlier custom Pages workflow failed; push to the `gh-pages` branch from the workflow instead of using the Pages deploy action.)

**Done when:** a pull request that changes one character of a banner template goes red; a merge to `develop` is live two minutes later without anyone running a command.

**Model:** Sonnet. Closes #5, #6.

```
Read CLAUDE.md and docs/REFACTOR.md. Do phase 0, step 1 and 2 only: Vitest in packages/templates with one fixture and golden index.html per format, plus unit tests for the picture size rules, validate and the fade timeline. No production code changes. Branch from develop, PR into develop, do not merge.
```

## Phase 1: weight (quick wins, visible at once)

**Goal:** Home opens with a small first download; `dist/` is under 4 MB.

| Step | Change | Expected (estimate, measure it) |
|---|---|---|
| 1.1 | Load pages on demand: `React.lazy` for every page and editor in `App.tsx`, one `Suspense` with a quiet skeleton | First script from 318 KB to about 110 KB gzip |
| 1.2 | Load only the chosen language: `content.ts` imports `content.en.ts` or `content.et.ts` dynamically before the first render | About 25 KB gzip less |
| 1.3 | Fonts: own `@font-face` rules with `.woff2` only; Inter and DM Mono for the interface, Fira loaded only by the brand pages and the banner previews | 33 files and 635 KB gone; fewer requests on Home |
| 1.4 | Move the three font zips out of `public/` and out of git: link to the official downloads (Google Fonts, rsms.me/inter), or attach them to a GitHub release | `dist/` from 16 MB to under 4 MB |
| 1.5 | Remove `tools/legacy/podcast-story-generate` (the tag `legacy-tools-final` keeps it) | Repository 10 MB lighter. Closes #7 |
| 1.6 | Dependencies: `shadcn` to devDependencies only; replace the outside `cn` package with a small local helper in `lib/utils.ts` (check first what the components rely on) | Cleaner install |
| 1.7 | `manualChunks` only if the report still shows one fat vendor chunk after 1.1 | Optional |

**Done when:** first-load script is at most 130 KB gzip (set this as the CI bundle budget), `dist/` is under 4 MB, every page still opens by its direct link.

**Model:** Sonnet. Each step is its own pull request.

```
Read CLAUDE.md and docs/REFACTOR.md. Do phase 1, step 1.1 only (lazy pages). Report the first-load script size (gzip) before and after, open every direct link from the README in the browser, check the console. PR into develop, do not merge.
```

## Phase 2: one banner model (the real simplification)

**Goal:** adding a banner type is one folder, not eight files.

Today each kind (`banner`, `header`, `slider`, `frames`, `responsive`) has its own draft shape, its own zip build and import, its own branch in `storage.ts`, and `App.tsx` tries the importers one after another.

1. **One draft shape for all kinds:** `{ kind, config, files: Record<string, FileEntry> }`. The articles banner's `headerFile`, `adFile`, `logoFile`, `articleFiles` become entries in `files` (the config already holds the names). The header bar's `picture` too.
2. **One zip module:** `buildZip(draft)` writes `index.html` plus the files the config refers to; `importZip(file)` reads the embedded settings and **dispatches on `kind`** (old zips without `kind` are recognised once, in one place). Every kind uses the id `ol-banner` (the header bar's `ol-header` stays readable).
3. **One storage path:** `saveWork` and `loadWork` lose their five branches. Videos stay out of `localStorage` through one rule ("files above N bytes are not kept"), not a special case.
4. **A format registry:** `apps/generator/src/formats/<id>/` holds `defaults.ts`, `Editor.tsx`, `io.ts` (what to render, which files belong), and one `index.ts` registers `{ id, kind, icon, texts, newDraft, Editor, render }`. `App.tsx`, `route.ts`, `Home`, `ContentMarketingHome` and `ContinueCard` read the registry instead of repeating lists.
5. **Legacy importers** (`legacy.ts`, `legacyExtra.ts`, `legacySlider.ts`, about 430 lines) move behind one lazy import: only a person who uploads an old zip downloads them.

**Done when:** the round-trip tests from phase 0 pass unchanged; `App.tsx` has no `kind ===` chains; a sixth banner type can be added without editing `App.tsx`, `storage.ts` or `route.ts`.

**Model:** Opus for the design of step 1 and 4 (one short design note first), Sonnet for the mechanical moves.

```
Read CLAUDE.md and docs/REFACTOR.md, phase 2. Write a one-page design note (docs/notes/draft-model.md): the unified draft type, how each of the five kinds maps to it, how old saved work in localStorage and old zips are migrated, the order of pull requests. Do not write code yet. Wait for my answer.
```

## Phase 3: one editor frame

**Goal:** the five editors share their frame and differ only in their form.

1. `ToolShell` (used by the two newest editors) becomes the frame of all five: back button, name, version switch, weight pill, "to fix" list, download, preview column. `BannerEditor`, `SliderEditor` and `HeaderBarEditor` lose about 100 lines each.
2. Shared parts that are now copied: the picture upload button with its hidden input and spinner (written again in every editor), `reportOptimised`, the weight calculation, the `work()` busy helper.
3. `SliderEditor.tsx` (466 lines) splits into the form sections it already has.
4. A file over 300 lines is a signal to split, not a rule.

**Done when:** each editor file holds only its own fields; a visual check of all five editors at 375 px and 1440 px, light and dark, shows no difference.

**Model:** Sonnet.

## Phase 4: app shell and routing

1. A small **route table** replaces the separate `useState` values and effects for the address in `App.tsx`: one `useRoute()` hook that reads and writes `location.search` (`section`, `tool`, `tab`, `make`, `topic`, `step`, `lang`). No router library is needed.
2. `nav` and the page list come from one place (the registry of phase 2 for banners, a small table for tools).
3. Custom window events (`ol-downloaded`, `ol-reveal`) become a tiny typed event helper or context.

**Model:** Sonnet.

## Phase 5: templates

1. **One module for picture sizes** in `packages/templates` (`pictures.ts`): `desktopPicture(url)`, `mobilePicture(article)`, `withPictureSize`, `OWN_PICTURE`. Templates, the form, the converter and the bookmark all use it. The numbers 48 and 54 appear once.
2. A small `html` helper for the long string concatenations (escaping by default), so a template reads top to bottom.
3. Shared CSS pieces (header, reset, focus ring) defined once and reused by the article templates.
4. The settings block in `index.html` (`ol-banner`) stays: it is what lets a zip open again. Write it minified and without default values to keep it short.

**Model:** Sonnet, with the golden tests as the guard. Any byte that changes in a golden file is listed in the pull request.

## Phase 6: hosting and API (with IT)

1. One Cloudflare Worker serves the built app and the API from one address ([DEPLOY.md](DEPLOY.md), option B); deploy from CI.
3. Microsoft login in front ([AUTH-MICROSOFT.md](AUTH-MICROSOFT.md)), if the site is to be internal or the guide is to show its private values.
4. Remove the unused `briefs` and `clients` routes and tables from the Worker (the tools that used them are gone); the Worker then only serves guide values.

**Model:** Opus for the login work, with a person from IT in the loop.

## Order and size

| Order | Phase | Size | Risk |
|---|---|---|---|
| 1 | 0 Safety net | 3 to 4 pull requests | None (no production code) |
| 2 | 1 Weight | 6 small pull requests | Low |
| 3 | 5.1 Picture module | 1 pull request | Low, tests guard it |
| 4 | 2 One banner model | 5 to 6 pull requests | Medium: saved work and old zips must migrate |
| 5 | 3 Editor frame | 3 to 4 pull requests | Low to medium (visual) |
| 6 | 4 Routing, rest of 5 | 3 pull requests | Low |
| 7 | 6 Hosting, login | With IT | Outside decisions |

## Other improvements worth doing

| Idea | Why | Effort |
|---|---|---|
| **Banner check tool**: drop any zip, get weight, ClickTag test, console errors, light and dark screenshots | Ad sales can check a banner from any agency, not only ours | Medium |
| **Own picture crop**: after "Upload a picture", let the person drag the crop for the 267x400 phone card | The real fix for bad `/webp/48/` crops, without Photoshop | Medium |
| **Paste an article address** instead of the bookmark (Worker route, issue #119, #42) | Removes the hardest step for new people | Medium, needs the Worker |
| **Visual regression** screenshots per template in CI | Catches layout changes the golden HTML cannot | Small after phase 0 |
| **Estonian review** by a native speaker of `content.et.ts` | It is a first draft | Small, a person |
| **Accessibility pass** (#38): focus order and labels in the editors | Promised in the rules, never audited | Small |
| **Close stale issues**: #39, #3 are done or overtaken; #50 to #58 (tracker) are dropped | A true issue list | Tiny |
| **Versions**: tag `v0.3.0` after phase 1, keep `CHANGELOG.md` per release instead of one long Unreleased | Clear handover points for IT | Tiny |

## What not to do

- Do not add a router, a state library or a form library. The app's state is small; the problem is repetition, not missing tools.
- Do not rewrite the banner runtime. It is small, tested by hand in real campaigns and under budget.
- Do not rename folders (`apps/generator` to `apps/web`) during the refactor: it makes every diff unreadable. Do it last, alone, or never.
- Do not mix a refactor with a feature in one pull request.
