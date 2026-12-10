# Brand manual

A static page in the toolkit where anyone can copy colours and download logos. All content comes from one data file, `packages/brand/brand.json`, so updates never need code changes.

## Brand source (Figma)

Colours and fonts come from the Figma file **Õhtuleht - Brand hub** (frame `212:333`, "manual-old"). The toolkit's own interface uses them as tokens in `apps/generator/src/index.css`.

| Scale | Steps (50 to 950) | Base |
|---|---|---|
| Primary Red | `#FFF5F5 #FFEBEB #FFD6D6 #FFB8B8 #FF8F8F #FF6161 #F50000 #C70000 #A00303 #860909 #520000` | 600 `#F50000`: logos, CTAs, links, active states |
| Secondary Yellow | `#FFF9D6 #FFEFA8 #FFDF42 #FAC500 #E0A600 #D68800 #C26800 #A74A02 #8D3B07 #70300A #471900` | Highlights, promos, premium content (no base step named in the hub) |
| Ink Gray | `#F7F7F8 #EFEFF1 #DFDFE2 #C9CACF #AFB1B6 #9799A0 #7D7E87 #67686F #545459 #464649 #2A2A2D` | Text, borders, surfaces, backgrounds (no base step named in the hub) |

| Role | Font | Weights |
|---|---|---|
| Primary: headlines, titles, pull quotes | Fira Sans | 400, 500, 600 |
| Secondary: narrow titles, banner headers | Fira Sans Condensed | 400, 500, 600, 700 |
| Text and interface: body, labels, navigation, the website | Inter | 400, 500, 700 |
| Code, tokens, HEX values | DM Mono | 400, 500 |

**Text on colours (brand rule):** on every scale, steps 50 to 500 take black text and steps 600 and up take white text. The Brand manual swatches, the interface buttons (white on red 600), the generated banner header and the header bar all follow it. For colours that are not brand colours, the text colour is picked automatically for contrast.

Interface mapping: light mode uses white surfaces, Ink 950 text, Ink 200 borders and Red 600 for actions; dark mode uses Ink 950 as the page, slightly lifted surfaces (a mix of Ink 950 and white) and Red 500 for actions. Sizes are not taken from the hub yet.

Banners keep their own font (Fira Sans Condensed) until the banner design says otherwise.

## Colours (built)

- Three scales (Primary Red, Secondary Yellow, Ink Gray), 11 steps each, 33 swatches.
- One-click copy as HEX, RGB, HSL, CSS variable or Tailwind class; the chosen format is remembered.
- Each swatch shows the better text colour, its contrast ratio and WCAG level (AA, AA large, AAA).
- Export buttons: `ohtuleht-colors.css`, a Tailwind v4 `@theme` file, a JSON file.

## Logos (built)

- Six variants: wordmark red, white, black; logomark square, round, rounded square.
- Safe zone toggle; SVG (optimised with SVGO) and PNG (128 to 2048 px or a custom width of 16 to 8192; background transparent, white or black), rendered in the browser from the SVG.
- One zip with everything, with and without the safe zone.

The SVG is the only stored source; PNGs are generated.

### Our titles (built 2026-12-01)

Under the Õhtuleht logos: the 15 titles (magazines and puzzle books) from `packages/brand/titles.json`, each in colour, white and black.

| Download | Where it comes from |
|---|---|
| **SVG**, **PNG** (size and background chosen above) | Made in the browser from `packages/brand/titles/*.svg`, already in the brand red (`#F50000` instead of the old `#E3000F`) |
| **PDF** | The design team's PDFs of the title for print (CMYK): colour, black (`_b`) and white (`_w`), taken unchanged from their zip. Files of the GitHub release [`title-logos`](https://github.com/deniss-ee/ohtuleht-toolkit/releases/tag/title-logos), one `<title id>.zip` each, **not in git**: each PDF carries a 400 KB colour profile, about 20 MB for all |

The safe zone switch is for the Õhtuleht logo only.

**New logo files from the design team:**

1. Unzip them into one folder and run `yarn workspace @ohtuleht/brand import-titles <folder>` (updates `titles/` and `titles.json`, the SVGs the site uses).
2. Make one zip per title named `<id>.zip` (ids in `titles.json`, for example `naisteleht-55.zip`) with only the three PDFs from the team's `pdf/` folder, in a folder named like the zip.
3. Replace the release files: `gh release upload title-logos <files> --clobber`. The links in the brand manual stay the same.

## Fonts (built, part of issue #18)

The **Fonts** tab starts with a highlighted box "Which font to use": headlines and titles use **Fira Sans** (primary), narrow places (titles over pictures, banner headers, tight columns and tables) use **Fira Sans Condensed** (secondary), text and interface use **Inter** (the font of the website); at most two of them in one design. Below, one card per font with a big sample, the weights, all letters and numbers, the Estonian letters (Õ Ä Ö Ü Š Ž), the CSS `font-family` line with a copy button and a **Download font (zip)** button. The three cards share rows, so they line up. Direct link: `?section=brand&tab=fonts`.

Downloads: `<id>.zip` (`fira-sans`, `fira-sans-condensed`, `inter`), about 4 MB each, ready-made files attached to the GitHub release [brand-fonts](https://github.com/deniss-ee/ohtuleht-toolkit/releases/tag/brand-fonts) (they are not part of the site or the repository). Each zip holds the **whole family**: Fira Sans and Fira Sans Condensed, 18 static TTF files each (Thin to Black, upright and italic) from the official `google/fonts` repository; Inter, 2 variable TTF files (`variable/`) and 18 static TTF files of the text cut (`static/`) from the official Inter 4.1 release; plus the license (SIL Open Font License, free to redistribute). The cards only show the brand weights. To change a zip, upload the new file to that release: `gh release upload brand-fonts <file> --clobber`.

Data: `fonts` in `packages/brand/brand.json` (`stack` = CSS font-family, `url` = download page; the toolkit's own code font DM Mono has `inManual: false`). Texts: `brandManual` in `content.en.ts` and `content.et.ts`. Font files come from `@fontsource` packages (`index.css`). Font sizes and line heights are not defined yet because the brand hub does not define them.

## Ad formats reference (not built, issue #18)

A table of standard formats (1250x400, 600x500, 300x250...) with size, weight limit and notes. Today these rules live in [BANNERS.md](BANNERS.md).

## Where it lives

- Data: `packages/brand/brand.json` (colours, logos, clear space, fonts) and `packages/brand/logos/*.svg`.
- Page: **Brand manual** in the generator menu, with two tabs (Colours, Logos). Code: `apps/generator/src/pages/BrandManual.tsx`.

### Logo rules (from the hub)

| Variant | Use |
|---|---|
| Wordmark, red | Primary. On pure white and light backgrounds (50 to 300), or pure black and dark (950) |
| Wordmark, white | Any other contrasted background |
| Wordmark, black | Single colour: print, embossing, single-ink |
| Logomark (square, round, rounded square) | Favicon, app icon, social profile picture |

**Safe zone (clear space).** One full logo height on every side, as drawn in the hub's diagram (a 64 px tall logo gets 64 px on each side). Set by `clearSpace.ratio` (1) in `brand.json`. The hub's text mentions about 8 px on a 32 px logo, which does not match its diagram; the diagram is followed.

### Adding or changing a logo

1. Export the SVG from Figma.
2. `yarn workspace @ohtuleht/brand optimize-logo <input.svg> <name.svg>` (SVGO; keeps the viewBox, drops fixed sizes).
3. Add the file to `brand.json` under `logos`.

## Data format (`brand.json`, simplified)

Top-level keys today: `v`, `source`, `colors` (three scales with steps), `clearSpace`, `logos`, `fonts`. The sketch below shows the idea; read the file for exact fields. `adFormats` is not in the file yet.

```json
{
  "v": 1,
  "colors": [
    {
      "id": "badge",
      "name": "Sisuturundus purple",
      "group": "accents",
      "role": "Badge text",
      "light": "#9500b2",
      "dark": "#9500b2"
    }
  ],
  "logos": [
    {
      "id": "ohtuleht",
      "name": "Õhtuleht",
      "minWidthPx": 80,
      "clearSpace": "Height of the letter Õ on all sides",
      "variants": [
        { "id": "color", "file": "logos/ohtuleht-color.svg" },
        { "id": "black", "file": "logos/ohtuleht-black.svg" },
        { "id": "white", "file": "logos/ohtuleht-white.svg" }
      ]
    }
  ],
  "fonts": [
    { "family": "Fira Sans Condensed", "weights": [700], "usage": "Headlines", "platform": "desktop" }
  ],
  "adFormats": [
    { "id": "billboard-1250x400", "width": 1250, "height": 400, "maxKbWithoutImages": 100 }
  ]
}
```

## Source of truth

Values were read from the Figma Brand hub (via the Figma connector) and written into `brand.json`. Scattered assets that are not in the hub are tracked in issue #11. The banner generator reads the same file for its text-colour rule and brand swatches.

## Acceptance

- Copy works with keyboard and mouse, shows a confirmation.
- All logo variants download as SVG and PNG.
- Works at 375 px wide and on desktop.
- Page weight is small; no framework needed beyond the toolkit build.
