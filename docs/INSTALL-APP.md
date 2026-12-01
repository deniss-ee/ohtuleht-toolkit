# Install the toolkit as an app

The toolkit can be installed like an app on a computer and on a phone: it gets an icon (the red Õ), opens in its own window without the browser's address bar, and always shows the latest version (it is still the website; nothing is stored for offline use).

## Computer (Chrome or Edge)

1. Open the toolkit: https://deniss-ee.github.io/ohtuleht-toolkit/
2. Click the **install icon** at the right end of the address bar (a screen with an arrow), or the menu **⋮ → Cast, save and share → Install page as app** (Chrome) / **… → Apps → Install this site as an app** (Edge).
3. It appears in the Start menu (Windows) or Applications (Mac), and can be pinned to the taskbar.

## Android (Chrome)

1. Open the toolkit in Chrome.
2. Menu **⋮ → Add to Home screen → Install**.

## iPhone and iPad (Safari)

1. Open the toolkit in **Safari** (other browsers on iPhone may not offer it).
2. The **Share** button → **Add to Home Screen** → **Add**.

## How it works (for IT)

- `apps/generator/public/manifest.webmanifest`: name, icons, `display: standalone`, `start_url` and `scope` `./` (relative, so the same files work at the site root and in `/v2/`).
- Icons: `icon-192.png`, `icon-512.png` and `apple-touch-icon.png` (180 px) in `apps/generator/public/`, made from `packages/brand/logos/logomark-square.svg`.
- `index.html`: the manifest link, the touch icon, `theme-color` for light and dark.
- **No service worker** on purpose: a cached app can keep showing an old version after a release. The toolkit needs the internet anyway (articles, pictures). Add one only with an update prompt.
- Chrome and Edge need HTTPS (GitHub Pages has it) and the manifest with a 192 and a 512 px icon.
