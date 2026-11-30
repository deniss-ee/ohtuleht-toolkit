import JSZip from "jszip";
import { brand, safeZone, titles, type LogoVariant, type Title } from "@ohtuleht/brand";
import { ui } from "@/content";

// Optimised SVG sources, read as text at build time (packages/brand/logos/*.svg).
const sources = import.meta.glob("../../../../packages/brand/logos/*.svg", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

function source(logo: LogoVariant): string {
  const key = Object.keys(sources).find((k) => k.endsWith("/" + logo.file));
  if (!key) throw new Error(`Logo file missing: ${logo.file}`);
  return sources[key]!;
}

export interface LogoOptions {
  safeZone: boolean; // add the clear space around the logo
}

// Size of the finished picture in logo units (the safe zone adds the same padding on all four sides).
export function logoBox(logo: LogoVariant, o: LogoOptions) {
  const pad = o.safeZone ? safeZone(logo) : 0;
  return { pad, width: logo.width + 2 * pad, height: logo.height + 2 * pad };
}

// The logo as a standalone SVG. With the safe zone the canvas grows around the artwork (viewBox starts at -pad).
export function logoSvg(logo: LogoVariant, o: LogoOptions): string {
  const { pad, width, height } = logoBox(logo, o);
  const viewBox = `${-pad} ${-pad} ${width} ${height}`;
  return source(logo).replace(/viewBox="[^"]*"/, `viewBox="${viewBox}" width="${width}" height="${height}"`);
}

export const svgDataUrl = (svg: string) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);

// PNG with the given pixel width (height follows the proportions). `background` null = transparent.
export async function logoPng(logo: LogoVariant, o: LogoOptions, pixelWidth: number, background: string | null): Promise<Blob> {
  const { width, height } = logoBox(logo, o);
  return svgPng(logoSvg(logo, o), width, height, pixelWidth, background);
}

// Any SVG of the given size as a PNG of the given pixel width.
async function svgPng(svg: string, width: number, height: number, pixelWidth: number, background: string | null): Promise<Blob> {
  const w = Math.max(1, Math.round(pixelWidth));
  const h = Math.max(1, Math.round((pixelWidth * height) / width));
  const img = new Image();
  img.src = svgDataUrl(svg);
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error(ui.errPicture);
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(img, 0, 0, w, h);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error(ui.errPicture))), "image/png"));
}

export function logoFileName(logo: LogoVariant, o: LogoOptions, ext: "svg" | "png", pixelWidth?: number): string {
  return `ohtuleht_${logo.id}${o.safeZone ? "_safe-zone" : ""}${pixelWidth ? `_${pixelWidth}px` : ""}.${ext}`;
}

// Every logo, with and without the safe zone: SVG files plus PNGs at the chosen width.
export async function logoZip(pixelWidth: number, background: string | null): Promise<Blob> {
  const zip = new JSZip();
  for (const logo of brand.logos) {
    for (const safe of [false, true]) {
      const o = { safeZone: safe };
      zip.file(`svg/${logoFileName(logo, o, "svg")}`, logoSvg(logo, o));
      zip.file(`png/${logoFileName(logo, o, "png", pixelWidth)}`, await logoPng(logo, o, pixelWidth, background));
    }
  }
  return zip.generateAsync({ type: "blob", compression: "DEFLATE" });
}

// ---------- The titles (magazines and puzzle books), packages/brand/titles ----------
// Pictures for the cards come as file links (cheap); the SVG text is read only when someone downloads.
const titleUrls = import.meta.glob("../../../../packages/brand/titles/*.svg", { query: "?url", import: "default", eager: true }) as Record<string, string>;
const titleTexts = import.meta.glob("../../../../packages/brand/titles/*.svg", { query: "?raw", import: "default" }) as Record<string, () => Promise<string>>;

export type TitleVariant = "colour" | "white" | "black";
export const TITLE_VARIANTS: TitleVariant[] = ["colour", "white", "black"];
// The Õhtuleht logo itself is in the wordmarks above, so it is not repeated among the titles.
export const brandTitles = titles.filter((x) => x.id !== "ohtuleht");

const titleFile = (x: Title, v: TitleVariant) => (v === "colour" ? x.file : x[v]);
const titleKey = (x: Title, v: TitleVariant) => Object.keys(titleUrls).find((k) => k.endsWith("/" + titleFile(x, v)));

export const titleUrl = (x: Title, v: TitleVariant) => titleUrls[titleKey(x, v) ?? ""] ?? "";

// The SVG with its size written in (the optimised files only have a viewBox), so it opens at the right size everywhere.
export async function titleSvg(x: Title, v: TitleVariant): Promise<string> {
  const load = titleTexts[titleKey(x, v) ?? ""];
  if (!load) throw new Error(`Logo file missing: ${titleFile(x, v)}`);
  return (await load()).replace("<svg ", `<svg width="${x.width}" height="${x.height}" `);
}

export const titlePng = async (x: Title, v: TitleVariant, pixelWidth: number, background: string | null) => svgPng(await titleSvg(x, v), x.width, x.height, pixelWidth, background);

export const titleFileName = (x: Title, v: TitleVariant, ext: "svg" | "png", pixelWidth?: number) => `${x.id}${v === "colour" ? "" : "_" + v}${pixelWidth ? `_${pixelWidth}px` : ""}.${ext}`;

// The design team's own files of a title (CMYK PDF for print, with their SVG and PNG), one zip per title. Kept as files of a
// GitHub release, not in git: the PDFs carry a 400 KB colour profile each (about 20 MB for all). docs/BRAND.md says how to update them.
export const TITLE_PRINT_RELEASE = "https://github.com/deniss-ee/ohtuleht-toolkit/releases/download/title-logos";
export const titlePrintUrl = (x: Title) => `${TITLE_PRINT_RELEASE}/${x.id}.zip`;
