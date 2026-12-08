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

## Plan: one small PR each

1. **Tool pages without repeated intros** (Gift card, Image cropper, Movie banner). The gift card print note becomes one line, and the details move to a tooltip. *In progress.*
2. **Articles banner first run:** one card, one button, then the next step appears.
3. **Responsive banner and Picture loop:** the explanations go into one "How it works" each, and the hints become tooltips.
4. **Advanced settings behind More** in Movie banner, Picture loop and Slider.
5. **Article scraper** without the disabled field. **Brand manual** notes shortened.
6. **Home and Tools tiles:** shorter text.
7. **Editor top bar:** a quieter look for secondary buttons. To be designed first, with a screenshot for approval.

Each PR changes interface text and layout only. Banners stay byte-identical (`yarn test`).
