# Banner runtime

Dependency-free slider script that replaces Swiper in banners. Builds to `dist/runtime.js` (about 1.8 KB gzip, budget 3 KB) and `dist/fx.js` (the 3D effects ring and cube, about 1.7 KB gzip, budget 2.5 KB; only banners that use an effect carry it).

## Run locally

```bash
yarn workspace @ohtuleht/banner-runtime dev
```

Open `http://localhost:5174/test-page/index.html`. The page has toggles for shuffle, autoplay, pause on hover and respecting the OS "reduce motion" setting.

## Build

```bash
yarn workspace @ohtuleht/banner-runtime build
yarn workspace @ohtuleht/banner-runtime size
```

## What to upload

Nothing on its own. The templates inline `dist/runtime.js` and `src/slider.css` into each banner's `index.html`.

## Markup

```html
<div class="ol-slider" data-visible="4" data-gap="16" data-delay="3000" data-speed="250" data-shuffle="1" data-loop="1">
  <button class="ol-prev" aria-label="Previous"></button>
  <div class="ol-viewport"><div class="ol-track">
    <div class="ol-slide" onclick="...">...</div>
  </div></div>
  <button class="ol-next" aria-label="Next"></button>
</div>
```

Optional pagination (used by the mobile banner, which has no arrows): `<div class="ol-dots"><button class="ol-dot"></button>...</div>` with one dot per slide. The runtime marks the current one with `ol-on` and a click on a dot goes to that slide. With more than 7 dots only 7 are in view and they slide along: the runtime adds `ol-off` to the others and `ol-s`, `ol-xs` to the smaller ones at an edge (the banner's CSS draws them).

| Attribute | Default | Meaning |
|---|---|---|
| `data-visible` | 4 | Slides in view |
| `data-gap` | 16 | Gap in px |
| `data-delay` | 3000 | Autoplay delay in ms, 0 = off |
| `data-speed` | 250 | Transition time in ms |
| `data-shuffle` | 1 | Shuffle slides on load |
| `data-loop` | 1 | Endless loop |
| `data-max` | 0 | Keep only this many slides, after shuffling (0 = all). Give one dot per kept slide |
| `data-respect-motion` | 0 | 1 = obey the OS "reduce motion" setting (autoplay off, no slide animation) |
| `data-pause-on-hover` | 0 | 1 = pause autoplay while hovered or focused |
| `data-gap-css` | none | Gap with its own unit, e.g. `2cqw`, for banners that scale with their width (replaces `data-gap` for layout) |
| `data-effect` | none | `arc`: a carousel, the slides stand on a ring that turns (3 visible suits it). `cube`: one slide at a time on a cube. Both are run by `fx.js`; the slider script skips elements that have `data-effect` |

## Behaviour

- Slides at or below `data-visible`: static row, arrows hidden, no autoplay; the cards share the full width instead of keeping the column width.
- More slides: arrows, autoplay, endless loop (edge slides are cloned), mouse/touch drag, Left/Right keys.
- Autoplay always runs, like the existing banners, and pauses only in hidden tabs. Hover pause and `prefers-reduced-motion` are opt-in (see attributes).
- A drag never triggers the slide's click.

## Open items

- Fade transition.
- Tests of the script itself. The banners it ends up in are covered by golden files (`yarn test` at the repository root).
