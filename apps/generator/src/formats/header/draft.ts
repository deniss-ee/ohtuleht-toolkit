import JSZip from "jszip";
import { openZip } from "@/lib/openzip";
import { iframeCode, renderHeaderBar, validateHeaderBar } from "@ohtuleht/templates";
import type { HeaderBarConfig, Problem } from "@ohtuleht/templates";
import { getLang, ui } from "@/content";
import { readySignal } from "@/components/editor/SwapFrame";
import { stampedName } from "@/lib/format";
import { download } from "@/formats/banner/zip";
import { averageColor, toDataUrl } from "@/lib/image";
import { slug, type HeaderFile } from "@/formats/banner/draft";
import { fileIn, type Files } from "@/lib/files";

// files: the picture under "picture", the logo on the right under "logo".
// local: settings that stay in the app and never go into the zip (embedUrl: where the files will be hosted, for the iframe code).
export interface HeaderDraft {
  config: HeaderBarConfig;
  files: Files;
  local: { embedUrl: string };
}

export const headerPicture = (d: HeaderDraft): HeaderFile | null => fileIn(d.files, "picture");
export const headerLogo = (d: HeaderDraft): HeaderFile | null => fileIn(d.files, "logo");

export function newHeaderDraft(): HeaderDraft {
  return { config: { v: 1, format: "header-bar", label: "", href: "", primary: "#f50000" }, files: {}, local: { embedUrl: "" } };
}

// Real values of a live header (b.ohtuleht.ee/html5/Ohtuleht/paised_uus/vallatud_joulud/), for trying the tool.
export function exampleHeaderDraft(): HeaderDraft {
  return {
    config: { v: 1, format: "header-bar", label: "Näidiskampaania", href: "https://example.com/campaign", primary: "#99e300" },
    files: {},
    local: { embedUrl: "https://b.ohtuleht.ee/html5/Ohtuleht/paised_uus/vallatud_joulud/" },
  };
}

export function headerProblems(d: HeaderDraft): Problem[] {
  const list = validateHeaderBar(d.config, getLang());
  // A picture the settings name but the draft no longer has would be a hole in the header.
  if (d.config.picture?.src && !d.files.picture) list.push({ field: "label", message: ui.errFileGone(ui.goneHeader) });
  if (d.config.logo?.src && !d.files.logo) list.push({ field: "label", message: ui.errFileGone(ui.goneLogo) });
  return list;
}
export const headerEmbedCode = (d: HeaderDraft) => iframeCode(d.local.embedUrl);
export const headerZipName = (d: HeaderDraft) => stampedName(`header_${slug(d.config.label)}`, "zip");

// What goes into the zip: the picture is the file next to the page.
function exportConfig(d: HeaderDraft): HeaderBarConfig {
  const [picture, logo] = [headerPicture(d), headerLogo(d)];
  return { ...d.config, picture: picture ? { src: picture.name, avg: picture.avg } : undefined, logo: logo ? { src: logo.name, height: d.config.logo?.height } : undefined };
}

export function renderHeaderFiles(d: HeaderDraft) {
  return renderHeaderBar(exportConfig(d));
}

// One page for the preview frame: the stylesheet is inlined and the picture becomes a data URL.
export function renderHeaderPreview(d: HeaderDraft, id: number): string {
  const [picture, logo] = [headerPicture(d), headerLogo(d)];
  const config: HeaderBarConfig = { ...d.config, picture: picture ? { src: picture.dataUrl, avg: picture.avg } : undefined, logo: logo ? { src: logo.dataUrl, height: d.config.logo?.height } : undefined };
  const { html, css } = renderHeaderBar(config);
  // In the editor the page behind the bar is transparent, so no grey shows around the rounded corners.
  return html.replace('<link href="style.css" rel="stylesheet" />', `<style>${css}html,body{background:transparent!important}</style>`).replace("</body>", readySignal(id) + "</body>");
}

export async function fileToPicture(file: File): Promise<HeaderFile> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "png";
  const name = `bg.${ext}`;
  const dataUrl = toDataUrl(bytes, name);
  return { name, bytes, dataUrl, avg: await averageColor(dataUrl) };
}

// The logo on the right (a PNG, WebP, JPG or SVG, best with a clear background).
export async function fileToLogo(file: File): Promise<HeaderFile> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "png";
  const name = `logo.${ext}`;
  return { name, bytes, dataUrl: toDataUrl(bytes, name) };
}

export async function buildHeaderZip(d: HeaderDraft): Promise<Blob> {
  const { html, css } = renderHeaderFiles(d);
  const zip = new JSZip();
  zip.file("index.html", html);
  zip.file("style.css", css);
  const [picture, logo] = [headerPicture(d), headerLogo(d)];
  if (picture) zip.file(picture.name, picture.bytes);
  if (logo) zip.file(logo.name, logo.bytes);
  return zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 9 } });
}

export const downloadHeaderZip = async (d: HeaderDraft) => download(await buildHeaderZip(d), headerZipName(d));

// Reads a header made by this tool (config is embedded in index.html). Returns null when the zip is something else.
export async function importHeaderZip(file: File): Promise<HeaderDraft | null> {
  const zip = await openZip(file);
  const index = zip?.file("index.html");
  if (!zip || !index) return null;
  const json = new DOMParser().parseFromString(await index.async("string"), "text/html").getElementById("ol-header")?.textContent;
  if (!json) return null;
  const config = JSON.parse(json) as HeaderBarConfig;
  if (config.v !== 1 || config.format !== "header-bar") throw new Error(ui.errHeaderVersion);
  let picture: HeaderFile | null = null;
  if (config.picture) {
    const entry = zip.file(config.picture.src);
    if (entry) {
      const bytes = await entry.async("uint8array");
      picture = { name: config.picture.src, bytes, dataUrl: toDataUrl(bytes, config.picture.src), avg: config.picture.avg };
    }
  }
  let logo: HeaderFile | null = null;
  if (config.logo) {
    const entry = zip.file(config.logo.src);
    if (entry) {
      const bytes = await entry.async("uint8array");
      logo = { name: config.logo.src, bytes, dataUrl: toDataUrl(bytes, config.logo.src) };
    }
  }
  return { config, files: { ...(picture ? { picture } : {}), ...(logo ? { logo } : {}) }, local: { embedUrl: "" } };
}
