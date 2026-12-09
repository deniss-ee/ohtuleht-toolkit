// The heavy half of the format list (formats/index.tsx): for each kind, how to make a new draft, how to read it from a zip and
// whether it still equals a new one. Pulls in the drafts, templates and zip code, so it is loaded with the banner code.
import { newDraft } from "@/lib/banner";
import { importFrameZip, newFrameDraft, tidy as tidyFrames } from "@/lib/frames";
import { importHeaderZip, newHeaderDraft } from "@/lib/header";
import { importSliderAny } from "@/lib/legacySlider";
import { importResponsiveZip, isVideoName, newResponsiveDraft, tidy as tidyResponsive, type ResponsiveDraft } from "@/lib/responsive";
import { newSliderDraft, tidy as tidySlider } from "@/lib/slider";
import { importZip } from "@/lib/zip";
import type { SliderFormat } from "@ohtuleht/templates";
import type { Drafts, Kind } from "@/formats";

interface FormatIo<K extends Kind> {
  create: (typeId: string) => Drafts[K]; // a new, empty draft of this banner type
  fresh: (draft: Drafts[K]) => Drafts[K]; // a new draft of the same type, to tell whether this one was changed
  hasFiles: (draft: Drafts[K]) => boolean;
  keep?: (draft: Drafts[K]) => Drafts[K]; // what the browser keeps of the draft (storage.ts); all of it when not set
  // Reads a zip of this kind; null when the zip is another kind. notes = things to check after opening an old banner.
  fromZip?: (file: File) => Promise<{ draft: Drafts[K]; notes: string[] } | null>;
}

const plain = <D>(read: (file: File) => Promise<D | null>) => async (file: File) => {
  const draft = await read(file);
  return draft ? { draft, notes: [] } : null;
};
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
  // The articles banner has no fromZip: its reader comes last and takes every zip the others did not (old banners too).
  banner: {
    create: (t) => newDraft(t === "articles-mobile" ? "articles-mobile" : "articles-1250x400"),
    fresh: (d) => newDraft(d.config.format),
    hasFiles: (d) => !!(d.files.header || d.files.ad || d.files.logo),
  },
  header: { create: () => newHeaderDraft(), fresh: () => newHeaderDraft(), hasFiles: (d) => !!(d.files.picture || d.files.logo), fromZip: plain(importHeaderZip) },
  // Also reads the old Swiper sliders.
  slider: { create: (t) => newSliderDraft(t as SliderFormat), fresh: (d) => newSliderDraft(d.config.format), hasFiles: anyFiles, keep: tidySlider, fromZip: importSliderAny },
  frames: { create: () => newFrameDraft(), fresh: () => newFrameDraft(), hasFiles: anyFiles, keep: tidyFrames, fromZip: plain(importFrameZip) },
  responsive: { create: () => newResponsiveDraft(), fresh: () => newResponsiveDraft(), hasFiles: anyFiles, keep: keepResponsive, fromZip: plain(importResponsiveZip) },
};

// The order in which the zip readers are tried; the articles reader comes after them all.
export const ZIP_ORDER: Exclude<Kind, "banner">[] = ["header", "slider", "frames", "responsive"];

export { importZip as importArticlesZip };
