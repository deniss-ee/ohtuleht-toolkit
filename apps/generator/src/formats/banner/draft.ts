import { renderArticles1250x400, renderArticlesBoth, renderArticlesMobile, validate, OWN_PICTURE } from "@ohtuleht/templates";
import type { ArticleItem, ArticlesBannerConfig, ArticlesFormat, Problem, ThemeColors } from "@ohtuleht/templates";
import runtimeJs from "../../../../../packages/banner-runtime/dist/runtime.js?raw";
import { getLang, ui } from "@/content";
import { stampedName } from "@/lib/format";
import { fileIn, type Files } from "@/lib/files";
import { readySignal } from "@/components/editor/SwapFrame";
import sliderCssRaw from "../../../../../packages/banner-runtime/src/slider.css?raw";

const sliderCss = sliderCssRaw.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ");

// Header image chosen in the form. Bytes go into the zip, the data URL feeds the preview.
export interface HeaderFile {
  name: string; // file name inside the zip, e.g. header.png
  bytes: Uint8Array;
  dataUrl: string;
  avg?: string; // average colour of the picture, kept so switching header type does not lose it
}

// files: the header picture under "header", the ad picture (desktop) under "ad", the logo on the right of the header under "logo";
// pictures uploaded for single articles under their file name (pic-<id>.<ext>), which the article's image / imageMobile holds.
// A file stays when its part is switched off, so switching it on again brings it back.
export interface Draft {
  config: ArticlesBannerConfig;
  files: Files;
}

export type BannerRole = "header" | "ad" | "logo";
const ROLES: string[] = ["header", "ad", "logo"] satisfies BannerRole[];
export const roleFile = (draft: Draft, role: BannerRole): HeaderFile | null => fileIn(draft.files, role);

// The pictures uploaded for single articles, by file name.
export const articleFilesIn = (draft: Draft): Files => Object.fromEntries(Object.entries(draft.files).filter(([k]) => !ROLES.includes(k)));

// The picture of an article for one version: the phone one is its own address or the desktop address.
export const pictureOf = (a: ArticleItem, mobile: boolean): string => (mobile ? a.imageMobile?.trim() || a.image : a.image);

// Uploaded files the exported banner really uses (only the shown version's pictures go into the zip).
export function articleFilesOf(draft: Draft): HeaderFile[] {
  const files = articleFilesIn(draft);
  const mobile = draft.config.format === "articles-mobile";
  const names = new Set(draft.config.articles.map((a) => pictureOf(a, mobile).trim()));
  return Object.values(files).filter((f) => names.has(f.name));
}

// Starting colours copied from the existing banners' stylesheet: titles turn red on hover.
// The main colour drives the header, arrows and label colours; every campaign picks its own.
const light: ThemeColors = { bg: "#ffffff", text: "#272727", hover: "#e3000f" };
const dark: ThemeColors = { bg: "#0f0f0f", text: "#ffffff", hover: "#e3000f" };

// Preview frame size and name of each format. The mobile banner is 498 px high and fills the width of the phone;
// its preview frame is 8 px taller above and below so the dots at the very bottom are never cut by the frame edge.
export const FORMATS: Record<ArticlesFormat, { label: string; width: number; height: number; suffix: string; darkBg: string }> = {
  "articles-1250x400": { label: "1250x400", width: 1250, height: 400, suffix: "1250x400", darkBg: "#0f0f0f" },
  "articles-mobile": { label: "Mobile", width: 376, height: 514, suffix: "mobile", darkBg: "#1c1c1c" },
};

// Same banner, other size: everything is kept (campaign, header, articles, colours, behaviour).
// The dark background follows the new format unless it was changed by hand.
// Pictures: `image` is the desktop one, `imageMobile` (optional) the phone one; the form shows and edits the one of the open version.
export function switchFormat(draft: Draft, format: ArticlesFormat): Draft {
  const c = draft.config;
  if (c.format === format) return draft;
  const dark = c.theme.dark.bg === FORMATS[c.format].darkBg ? { ...c.theme.dark, bg: FORMATS[format].darkBg } : c.theme.dark;
  return { ...draft, config: { ...c, format, theme: { ...c.theme, dark } } };
}

const render = (c: ArticlesBannerConfig, assets: Parameters<typeof renderArticles1250x400>[1]) => (c.format === "articles-mobile" ? renderArticlesMobile({ ...c, ad: undefined }, assets) : renderArticles1250x400(c, assets));

// The logo is part of the banner when one is chosen.
export const logoFileOf = (draft: Draft): HeaderFile | null => (draft.config.headerLogo ? roleFile(draft, "logo") : null);

// The ad picture is part of the banner only on the desktop size and only when a picture is chosen.
export const adFileOf = (draft: Draft): HeaderFile | null => (draft.config.format === "articles-1250x400" && draft.config.ad ? roleFile(draft, "ad") : null);

export function newDraft(format: ArticlesFormat = "articles-1250x400"): Draft {
  return {
    files: {},
    config: {
      v: 1,
      format,
      campaign: "",
      primary: "#f50000", // brand red (Primary Red 600)
      header: { type: "color", href: "" },
      badge: "Sisuturundus",
      theme: { light: { ...light }, dark: { ...dark, bg: FORMATS[format].darkBg } },
      behavior: { shuffle: true, autoplay: true, delayMs: 3000, speedMs: 250, loop: true },
      articles: [],
    },
  };
}

// Filled-in sample so the form can be tried without collecting anything first. As plain as possible:
// solid colour header, every label and colour left at its default, made-up texts, example.com links
// and random placeholder pictures (no real company or article). The person changes whatever they need.
export async function exampleDraft(format: ArticlesFormat = "articles-1250x400"): Promise<Draft> {
  const d = newDraft(format);
  const img = (seed: string) => `https://picsum.photos/seed/${seed}/800/1000`;
  d.config.campaign = "Example campaign";
  d.config.header = { type: "color", href: "https://example.com/campaign" };
  d.config.articles = [
    { url: "https://example.com/article-1", image: img("ol-example-1"), title: "Näidisartikkel: lühike pealkiri" },
    { url: "https://example.com/article-2", image: img("ol-example-2"), title: "Siia tuleb artikli pealkiri, mis on kahe rea pikkune ja näitab, kuidas tekst kaardil murdub" },
    { url: "https://example.com/article-3", image: img("ol-example-3"), title: "Kolmas näide: pikem pealkiri, mis jätkub veel natuke, et näha mitme rea paigutust ja kaardi alumist osa" },
    { url: "https://example.com/article-4", image: img("ol-example-4"), title: "Neljas näidisartikkel ilma pikema jututa" },
    { url: "https://example.com/article-5", image: img("ol-example-5"), title: "Viies näide: mõned sõnad, mis täidavad pealkirja ja näitavad kaardi ilmet" },
    { url: "https://example.com/article-6", image: img("ol-example-6"), title: "Kuues ja viimane näidisartikkel, et libistamine ja täpid oleks näha" },
  ];
  return d;
}

export function emptyArticle(): ArticleItem {
  return { url: "", title: "", image: "" };
}

export function problems(draft: Draft): Problem[] {
  const c = draft.config;
  const list = validate(c, getLang());
  // A file the settings name but the draft no longer has (storage was full, or the zip lacked it) would be a hole in the banner.
  const gone = (field: string, where: string) => list.push({ field, message: ui.errFileGone(where) });
  if (c.header.type === "image" && c.header.src && !draft.files.header) gone("header-choose", ui.goneHeader);
  if (c.headerLogo && !draft.files.logo) gone("header-choose", ui.goneLogo);
  const mobile = c.format === "articles-mobile";
  if (!mobile && c.ad?.src && !draft.files.ad) gone("ad-choose", ui.goneAd);
  c.articles.forEach((a, i) => {
    const name = pictureOf(a, mobile).trim();
    if (OWN_PICTURE.test(name) && !draft.files[name]) gone(`a${i}-img`, ui.goneArticle(i + 1));
  });
  return list;
}

// The preview passes the chosen theme's colours as both themes, so no browser setting is needed.
// Shuffle is off here so the order does not jump with every edit; the real banner shuffles as set.
export function renderPreview(draft: Draft, theme: "light" | "dark", id: number): string {
  const c = draft.config;
  const [headerFile, adFile, logoFile] = [roleFile(draft, "header"), roleFile(draft, "ad"), roleFile(draft, "logo")];
  const header = headerFile && c.header.type === "image" ? { ...c.header, src: headerFile.dataUrl } : c.header;
  const ad = c.ad && adFile ? { ...c.ad, src: adFile.dataUrl } : c.ad;
  const headerLogo = c.headerLogo && logoFile ? logoFile.dataUrl : undefined;
  // Uploaded article pictures show from the browser's copy.
  const articleFiles = articleFilesIn(draft);
  const own = (s?: string) => (s && articleFiles[s.trim()] ? articleFiles[s.trim()]!.dataUrl : s);
  const articles = c.articles.map((a) => ({ ...a, image: own(a.image) ?? a.image, ...(a.imageMobile ? { imageMobile: own(a.imageMobile) } : {}) }));
  // The phone banner's label is a block: its colour does not change in dark mode, so the dark tab keeps the light one.
  const colors = { ...(theme === "dark" ? c.theme.dark : c.theme.light), ...(c.format === "articles-mobile" ? { badge: c.theme.light.badge } : {}) };
  const html = render({ ...c, articles, header, ad, headerLogo, behavior: { ...c.behavior, shuffle: false }, theme: { light: colors, dark: colors } }, { runtimeJs, sliderCss });
  return html.replace("</body>", readySignal(id) + "</body>");
}

// The settings as written into the zip: the header, ad and logo refer to the files inside the zip.
function exportConfig(draft: Draft): ArticlesBannerConfig {
  const c = draft.config;
  const [headerFile, adFile, logoFile] = [roleFile(draft, "header"), roleFile(draft, "ad"), roleFile(draft, "logo")];
  const header = c.header.type === "image" && headerFile ? { ...c.header, src: headerFile.name } : c.header;
  const ad = c.ad && adFile ? { ...c.ad, src: adFile.name } : c.ad;
  const headerLogo = c.headerLogo && logoFile ? logoFile.name : undefined;
  return { ...c, header, ad, headerLogo };
}

// Final html for the zip of the open size.
export function renderExport(draft: Draft): string {
  return render(exportConfig(draft), { runtimeJs, sliderCss });
}

// One zip for both sizes (docs/ONE-ARTICLES-BANNER.md): each half as that size would have it.
export const desktopOf = (draft: Draft) => switchFormat(draft, "articles-1250x400");
export const mobileOf = (draft: Draft) => switchFormat(draft, "articles-mobile");
export function renderBothExport(draft: Draft): string {
  return renderArticlesBoth(exportConfig(desktopOf(draft)), { ...exportConfig(mobileOf(draft)), ad: undefined }, { runtimeJs, sliderCss });
}
export const bothZipName = (draft: Draft) => stampedName(`${slug(draft.config.campaign)}_desktop-mobile`, "zip");

const encoder = new TextEncoder();
export const bytesOf = (text: string) => encoder.encode(text).length;

export function slug(text: string): string {
  const s = text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return s || "banner";
}

export function zipName(draft: Draft): string {
  return stampedName(`${slug(draft.config.campaign)}_${FORMATS[draft.config.format].suffix}`, "zip");
}
