// The banner being edited ("work"): making a new one, opening a zip, keeping it in the browser.
// This module pulls in every draft kind, the templates and the zip code, so the app loads it only when a banner is opened.
import { kindOf, type Kind, type Work } from "@/formats";
import { importArticlesZip, io } from "@/formats/io";
import { openZip as unzip } from "@/lib/openzip";

export { loadWork, saveWork } from "@/lib/storage";

// A new, empty banner of the type chosen on the start page (the ids are the banner types in the content files).
export function newWork(typeId: string): NonNullable<Work> {
  const kind = kindOf(typeId);
  return { kind, draft: io[kind].create(typeId) } as NonNullable<Work>;
}

// A zip may be any banner made with this tool, or one from the old tools. The page inside is read once to see which kind
// it is, and only that reader runs. notes = things to check after opening an old banner.
export async function openZip(file: File): Promise<{ work: NonNullable<Work>; notes: string[] }> {
  const index = (await unzip(file))?.file("index.html");
  const page = index ? new DOMParser().parseFromString(await index.async("string"), "text/html") : null;
  if (page) {
    for (const kind of Object.keys(io) as Kind[]) {
      const zip = io[kind].zip;
      if (!zip?.is(page)) continue;
      const draft = await zip.read(file);
      if (draft) return { work: { kind, draft } as NonNullable<Work>, notes: [] };
    }
    // No settings at all: a banner from the old tools. Their readers are downloaded only now.
    if (!page.getElementById("ol-banner")) {
      const slider = await (await import("@/formats/slider/legacy")).importOldSlider(file);
      if (slider) return { work: { kind: "slider", draft: slider.draft }, notes: slider.notes };
    }
  }
  // Everything else is the articles banner's: its reader also takes the old ones, and says what is wrong with a file it cannot read.
  const opened = await importArticlesZip(file);
  return { work: { kind: "banner", draft: opened.draft }, notes: opened.notes };
}
