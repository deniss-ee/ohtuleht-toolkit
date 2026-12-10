// The files of a draft (pictures, logos, videos), all in one place: draft.files (docs/notes/draft-model.md).
// Bytes go into the zip, the data URL feeds the preview.
import type { HeaderFile } from "@/formats/banner/draft";

export type Files = Record<string, HeaderFile>;

export const fileIn = (files: Files, key: string): HeaderFile | null => files[key] ?? null;

// The same draft with one file put in, replaced or (null) taken out.
export function setFile<D extends { files: Files }>(draft: D, key: string, file: HeaderFile | null): D {
  const files = { ...draft.files };
  if (file) files[key] = file;
  else delete files[key];
  return { ...draft, files };
}
