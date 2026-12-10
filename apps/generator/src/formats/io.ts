// The heavy half of the format list (formats/index.tsx): for each kind, how to make a new draft, how to read it from a zip and
// whether it still equals a new one. Pulls in the drafts, templates and zip code, so it is loaded with the banner code.
import { newDraft } from "@/formats/banner/draft";
import { importFrameZip, newFrameDraft, tidy as tidyFrames } from "@/formats/frames/draft";
import { importHeaderZip, newHeaderDraft } from "@/formats/header/draft";
import { importResponsiveZip, isVideoName, newResponsiveDraft, tidy as tidyResponsive, type ResponsiveDraft } from "@/formats/responsive/draft";
import { importSliderZip, newSliderDraft, tidy as tidySlider } from "@/formats/slider/draft";
import { importZip } from "@/formats/banner/zip";
import type { SliderFormat } from "@ohtuleht/templates";
import type { Drafts, Kind } from "@/formats";

interface FormatIo<K extends Kind> {
  create: (typeId: string) => Drafts[K]; // a new, empty draft of this banner type
  fresh: (draft: Drafts[K]) => Drafts[K]; // a new draft of the same type, to tell whether this one was changed
  hasFiles: (draft: Drafts[K]) => boolean;
  keep?: (draft: Drafts[K]) => Drafts[K]; // what the browser keeps of the draft (storage.ts); all of it when not set
  // Zips: "is this page one of mine?" (asked of the settings inside it) and how to read it. Not set for the articles
  // banner, which takes every zip no other kind claims.
  zip?: { is: (page: Document) => boolean; read: (file: File) => Promise<Drafts[K] | null> };
}

// A banner made with this tool carries its settings in the page; their "kind" says what it is (articles banners have none).
const settingsKind = (page: Document): unknown => {
  const json = page.getElementById("ol-banner")?.textContent;
  return json ? (JSON.parse(json) as { kind?: unknown }).kind : undefined;
};
const ofKind = (kind: string) => (page: Document) => settingsKind(page) === kind;
const anyFiles = (d: { files: Record<string, unknown> }) => Object.keys(d.files).length > 0;

// A video is too big for the browser storage: it is not kept (its still picture is), and the version asks for it again.
function keepResponsive(d: ResponsiveDraft): ResponsiveDraft {
  const draft = tidyResponsive(d);
  const files = Object.fromEntries(Object.entries(draft.files).filter(([, f]) => !isVideoName(f.name)));
  const video = (name: string) => (draft.files[name] && !isVideoName(draft.files[name]!.name) ? name : "");
  const c = draft.config;
  return { config: { ...c, small: { ...c.small, video: video(c.small.video) }, large: { ...c.large, video: video(c.large.video) } }, files };
}

export const io: { [K in Kind]: FormatIo<K> } = {
  banner: {
    create: (t) => newDraft(t === "articles-mobile" ? "articles-mobile" : "articles-1250x400"),
    fresh: (d) => newDraft(d.config.format),
    hasFiles: (d) => !!(d.files.header || d.files.ad || d.files.logo),
  },
  header: { create: () => newHeaderDraft(), fresh: () => newHeaderDraft(), hasFiles: (d) => !!(d.files.picture || d.files.logo), zip: { is: (page) => !!page.getElementById("ol-header")?.textContent, read: importHeaderZip } },
  slider: { create: (t) => newSliderDraft(t as SliderFormat), fresh: (d) => newSliderDraft(d.config.format), hasFiles: anyFiles, keep: tidySlider, zip: { is: ofKind("image-slider"), read: importSliderZip } },
  frames: { create: () => newFrameDraft(), fresh: () => newFrameDraft(), hasFiles: anyFiles, keep: tidyFrames, zip: { is: ofKind("frame-banner"), read: importFrameZip } },
  responsive: { create: () => newResponsiveDraft(), fresh: () => newResponsiveDraft(), hasFiles: anyFiles, keep: keepResponsive, zip: { is: ofKind("responsive-banner"), read: importResponsiveZip } },
};

export { importZip as importArticlesZip };
