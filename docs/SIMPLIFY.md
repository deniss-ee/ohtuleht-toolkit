# Lighter screens: audit and plan

December 2026. Goal: a colleague from ad sales understands every page by looking at it. Less to read, fewer things at once, no repeated explanations.

## The rules

- A label names the action. A tool explains itself through its controls, not through paragraphs.
- No intro paragraph that repeats the subtitle in the top bar.
- Hints are tooltips. One short line on screen only where a first-time user is otherwise stuck.
- Settings most people never change sit behind **More**. The defaults are good.
- Each thing is explained once, in the place where it is needed.
- Jargon (px sizes, CMYK, WCAG, iframe, /webp/48/, codecs) only in tooltips meant for print or ad-system people.

## What weighs most (from the audit)

Most visible explaining text is on these pages, heaviest first:

| Page | What is on screen | Proposal |
|---|---|---|
| Articles banner (first run) | The bookmark is explained 3 times: the 4 steps in the preview, the "First time here?" box, and the paste box with its paragraph. Header tab: 6 hint lines with pixel sizes | One first-run card with one button. Pixel sizes go to tooltips |
| Responsive banner | "How it works" (~55 words), a yellow note on widths, and a video note: the widths are explained 3 times | One collapsible "How it works" |
| Picture loop | The fade is explained twice, plus notes on responsive and background (~100 words) | Tooltips. Preset sizes and fit go behind More |
| Gift card | An intro that repeats the subtitle, and a 70-word print note (CMYK) | Done in PR 1 below |
| Image cropper, Movie banner | An intro that repeats the subtitle | Done in PR 1 below |
| Article scraper | Five blocks: result, install, a disabled "coming soon" field, and the whole picture converter | Hide the disabled field. The converter stays on its own page |
| Brand manual, Logos | WCAG note, CMYK intro of the titles, safe zone explained twice | Short lines, details in tooltips |
| Movie banner | Video height and distance from the edge are always shown | Behind More |
| Slider | The link hint appears up to 3 times | Once |
| Editor top bars | Back, title and size, status, weight, Full size, Try an example, language, Desktop/Mobile: everything at the same rank | Status and Download stand out; the rest is quieter |
| Home | Intro, "Open a banner you made before" with its own paragraph, search, section cards with long text | A smaller "open saved" row, shorter card text |
| Tools tiles | A sentence and a size tag per tool | One short line |

Light already: Guide, Tools page structure, Video editor (cleaned in PR #243).

## Done

- **PR 245:** tool pages without repeated intros; the gift card print note is in a tooltip.
- **Lighter site** (this round):
  - one **⋯** menu in every editor and tool bar;
  - field and section hints as a **?** (`components/editor/Hint.tsx`, used by `Section`, `Num`, `Choice`, `ColorField` and the pages);
  - the Articles banner shows its first-run help only when empty;
  - lighter Home and Content marketing;
  - no disabled field in the Article scraper.

## Still open

- Advanced settings behind **More** in Movie banner, Picture loop and Slider.
- Brand manual notes (WCAG, CMYK) shorter.
- Tool tiles: one short line each.
- The empty-state texts in the Picture loop, Slider and Responsive editors (one line each).

Each step changes interface text and layout only. Banners stay byte-identical (`yarn test`).
