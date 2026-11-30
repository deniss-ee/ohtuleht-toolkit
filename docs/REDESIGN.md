# Redesign plan

Status: **live** (2026-11-30). The new look replaced the old one on the site (the old one is kept under the tag `archive/old-look`). Step 4 (the rest, screen by screen) is done for every page; small fixes continue in normal pull requests.

**Known for the next round:** article titles in the editor list are cut short (each row carries four buttons); the other four editors, Content marketing, Tools, Brand manual and Guide still have the old layout on the new colours.

## Why

The toolkit works, but it looks like a default component library and has grown screen by screen. The audit:

| Seen | Effect |
|---|---|
| Red everywhere: a red "Open" button on every card, red icon chips, red tinted strips | Red no longer marks the one important action |
| Boxes in boxes: cards inside cards, dashed and tinted strips, the same border on every block | Nothing leads; screens feel busy |
| Long editor forms | Most visits only change articles or pictures (now helped by Quick edit) |
| Crowded top bars (back, title, size switch, weight, "to fix", example, language, theme, downloads) | Hard to scan, wraps on laptops |
| Five editors built one by one | Small differences people notice ([ONE-ARTICLES-BANNER.md](ONE-ARTICLES-BANNER.md#interface-review-of-the-five-banner-editors-2026-11-27)) |

## The three directions

| | A. Quiet studio | B. Soft canvas | C. Newsroom |
|---|---|---|---|
| Feels like | Linear, Vercel, Notion settings | Figma, Framer, Apple apps | A news front page; pro tools for editors |
| Ground | White, thin grey lines, no shadows | Soft grey with white floating panels | White pages, black top bar, dark editors |
| Home | A calm list grouped by task, search on top | Tiles with a small picture of each banner | A front page: the main job big, the rest smaller |
| Editor | Preview on top, list left, settings in tabs right | Banner in the middle "on a desk", tools floating around | Dark panels around the white banner |

Small details asked about separately (they fit any direction): whole card clickable instead of red "Open" buttons; pictures of the banners on Home; settings in tabs; denser layout; always-dark editors; small motion.

## Round 3: the studio pilot (2026-11-30)

The owner found the look "not modern enough": too many frames, the zoom slider old-fashioned. Tried first on **Video subtitles** only (`studio` option of `ToolShell`), to roll out if liked or roll back with one revert:

- **Dark studio** for the tool, whatever the site theme.
- **No outlines**: panels are a lighter shade on the ground; fields have a soft fill instead of a border (`.studio` rules in `index.css`), with the red ring only on the field in use.
- **Pill switches** instead of the boxed choices; short labels, the long hint under them.
- **Fewer words**: placeholders instead of labels in the subtitle fields; secondary actions as small icon buttons with tooltips.
- **A toolbar under the video** (round play button, time, split, undo, redo) and a timeline with **− 100 % +** (click the level to fit; Ctrl + scroll zooms), instead of a range slider.

**Result (2026-12-01): liked, rolled out to the whole site in both themes** (the owner liked it most in dark; the forced dark was dropped so the theme switch works). Where the rules live, so they stay in one place:

| Rule | Place |
|---|---|
| Panels without outline or shadow | `components/ui/card.tsx` (`Card`, so every `Section`), `Collapsible` in `FormParts.tsx` |
| Fields with a soft fill, red ring only in use, red edge on a mistake | `index.css`, the `[data-slot="input"]` and `[data-slot="textarea"]` rules |
| Pill switch for a choice, hint of the chosen option under it | `Choice` in `components/editor/Fields.tsx` |
| Tabs and settings tabs as the same pill switch | `components/ui/tabs.tsx`, `SettingsTabs.tsx` |
| Small boxes inside panels, empty states | a soft fill `bg-foreground/[0.04]` instead of `border` (page files) |

The top bar carries the brand: the red wordmark (right on the near-white and the near-black ground, `brand.json` usage), and the Õ mark as the browser tab icon (2026-12-01).

**Editors and tools are edge to edge** (2026-12-01): no width cap, 12 px on every side; `html:has(.ol-fullscreen)` drops the page's scrollbar space while one is open. The section pages (Home, Content marketing, Tools, Brand manual, Guide) keep their 1280 px column, which reads better.

Drop zones keep a dashed edge (it says "drop here"). Pictures keep a thin edge where a white picture would melt into a white panel.

## Votes (step 1)

| Choice | Vote |
|---|---|
| A. Quiet studio | warm |
| B. Soft canvas | **hot** |
| C. Newsroom | cold |
| Pictures of the banners on Home | **hot** |
| Settings in tabs | **hot** |
| Small motion | **hot** |
| Whole card clickable, no red "Open" buttons | warm |
| Denser layout | warm |
| Editors always dark | warm |

## The chosen look (step 2, for approval)

- **Base: B, Soft canvas.** A soft grey ground (`#f2f2f4`; dark `#111113`), white floating panels (radius 18 px, a light two-layer shadow, a hairline edge), fields and switches slightly sunken. No boxes inside boxes.
- **From A: calm.** Brand red 600 only on the main action of a screen (Download); every other button neutral grey. Thin lines inside panels, quiet labels.
- **Navigation:** a slim top bar with the sections as a pill switch, instead of the side menu.
- **Home:** a title and search, then **tiles with a small drawing of each banner**; on the right, Continue, the zip drop area and the tools list.
- **Editor:** three columns: the list on the left (articles or pictures, Ctrl+V box on top), the banner in the middle on a dotted "desk", **settings in tabs** on the right (Campaign, Header, Colours, Behaviour). Status, weight and downloads in the top bar.
- **Small motion:** tiles lift 3 px on hover, buttons 1 px, 150 to 180 ms; off when the system asks for less motion.
- **Warm votes kept as they are today:** normal density; editors follow the theme (dark only in dark mode); tiles are clickable as a whole.

The look with real-size screens in light and dark is on a private comparison page (`Toolkit v2 design system`, shared in the chat on 2026-11-27).

## Rules that stay, whatever is chosen

- Brand colours from `packages/brand/brand.json`; buttons only brand red 600; one primary button per group (`CLAUDE.md`).
- Interface font Inter (DM Mono for codes); Fira only in brand previews and banners.
- Light and dark themes, keyboard use with visible focus, 375 px phones.
- Every text in the content files, Estonian and English.
- No new animation library (plain CSS only); no new UI library: the existing shadcn/ui parts are restyled through the tokens in `apps/generator/src/index.css`.

## Steps

1. **Direction** (now): hot / warm / cold on the comparison page; up to three questions.
2. **Design system**: the chosen mix as tokens (colours, type scale, spacing, radius, shadows) and the base parts (button, card, list row, top bar, side panel, tabs), shown on one page for approval. Optionally in Figma.
3. **Two key screens** built for real: Home and the articles banner editor, published next to the live site at `.../ohtuleht-toolkit/v2/` (`bash tools/publish.sh v2`) to try with real work.
4. **The rest, screen by screen**: Content marketing, the other four editors (with the shared editor frame of [REFACTOR.md](REFACTOR.md) phase 3), Tools, Brand manual, Guide. One pull request per screen; banners themselves do not change (golden files stay byte-identical).
5. **Switch**: when every screen is done, `/v2/` becomes the site; the old look is kept under a tag (`archive/old-look`).

Each step ends with screenshots at 1440 px and 375 px, light and dark.
