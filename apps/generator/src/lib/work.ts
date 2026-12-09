// The banner being edited ("work"): making a new one, opening a zip, keeping it in the browser.
// This module pulls in every draft kind, the templates and the zip code, so the app loads it only when a banner is opened.
import { kindOf, type Work } from "@/formats";
import { importArticlesZip, io, ZIP_ORDER } from "@/formats/io";

export { loadWork, saveWork } from "@/lib/storage";

// A new, empty banner of the type chosen on the start page (the ids are the banner types in the content files).
export function newWork(typeId: string): NonNullable<Work> {
  const kind = kindOf(typeId);
  return { kind, draft: io[kind].create(typeId) } as NonNullable<Work>;
}

// A zip may be any banner made with this tool, or an old Swiper banner. notes = things to check after opening an old one.
// Each reader returns nothing when the zip is not its kind; the articles reader comes last and also takes the old banners.
export async function openZip(file: File): Promise<{ work: NonNullable<Work>; notes: string[] }> {
  for (const kind of ZIP_ORDER) {
    const opened = await io[kind].fromZip!(file);
    if (opened) return { work: { kind, draft: opened.draft } as NonNullable<Work>, notes: opened.notes };
  }
  const opened = await importArticlesZip(file);
  return { work: { kind: "banner", draft: opened.draft }, notes: opened.notes };
}
