// The unfinished banner kept in this browser: saving and loading it. This half knows every draft shape, so it is loaded
// together with the editors; the start pages use the light half (saved.ts).
// Every kind is kept the same way (docs/notes/draft-model.md): { v: 2, kind, config, files, local?, savedAt }. Work saved
// before (no v) is read once by fromV1, and the next save writes the new shape.
import type { HeaderFile } from "@/formats/banner/draft";
import type { Files } from "@/lib/files";
import type { Drafts, Kind, Work } from "@/formats";
import { io } from "@/formats/io";
import { read, usable, WORK_KEY, write } from "@/lib/saved";

export type { Work };

// Picture bytes are kept as the data URL only (the bytes are rebuilt from it).
interface StoredFile {
  name: string;
  dataUrl: string;
  avg?: string;
}
type StoredFiles = Record<string, StoredFile>;
interface Stored {
  v: 2;
  kind: Kind;
  config: unknown;
  files: StoredFiles;
  local?: Record<string, unknown>;
  savedAt: number;
}

const pack = (f: HeaderFile): StoredFile => ({ name: f.name, dataUrl: f.dataUrl, avg: f.avg });

function unpack(f: StoredFile | null | undefined): HeaderFile | null {
  if (!f) return null;
  try {
    const binary = atob(f.dataUrl.split(",")[1] ?? "");
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return { name: f.name, bytes, dataUrl: f.dataUrl, avg: f.avg };
  } catch {
    return null;
  }
}

type AnyIo = { fresh: (d: Drafts[Kind]) => Drafts[Kind]; hasFiles: (d: Drafts[Kind]) => boolean; keep?: (d: Drafts[Kind]) => Drafts[Kind] };
const ioOf = (kind: Kind) => io[kind] as unknown as AnyIo;

// A draft that still equals a brand-new one is not worth keeping.
function isPristine(work: NonNullable<Work>): boolean {
  const f = ioOf(work.kind);
  return JSON.stringify(work.draft.config) === JSON.stringify(f.fresh(work.draft).config) && !f.hasFiles(work.draft);
}

export type Saved = "ok" | "no-pictures" | "failed";

export function saveWork(work: Work): Saved {
  if (!work || isPristine(work)) return "ok";
  // keep: what of the draft the browser keeps (tidied; videos are too big and are left out, see formats/io.ts).
  const draft = ioOf(work.kind).keep?.(work.draft) ?? work.draft;
  const files = Object.fromEntries(Object.entries(draft.files as Files).map(([k, f]) => [k, pack(f)]));
  const stored: Stored = { v: 2, kind: work.kind, config: draft.config, files, ...("local" in draft ? { local: draft.local } : {}), savedAt: Date.now() };
  // Many or big pictures can fill the storage: keep the text work without them rather than losing everything.
  if (write(WORK_KEY, stored)) return "ok";
  return write(WORK_KEY, { ...stored, files: {} }) ? "no-pictures" : "failed";
}

export function loadWork(): Work {
  const raw = read<Stored | V1>(WORK_KEY);
  if (!usable(raw as never)) return null;
  const s = (raw as Stored).v === 2 ? (raw as Stored) : fromV1(raw as V1);
  const files: Files = {};
  for (const [k, f] of Object.entries(s.files)) {
    const u = unpack(f);
    if (u) files[k] = u;
  }
  // Work saved with the old default times (2 s per picture) moves to the new default (3 s). Times someone chose themselves stay.
  const cfg = s.config as { behavior?: { delayMs?: number; speedMs?: number }; holdMs?: number };
  if (s.kind === "slider" && cfg.behavior?.delayMs === 2000 && cfg.behavior.speedMs === 500) s.config = { ...cfg, behavior: { ...cfg.behavior, delayMs: 3000, speedMs: 250 } } as never;
  if (s.kind === "frames" && cfg.holdMs === 2000) s.config = { ...cfg, holdMs: 3000 } as never;
  const draft = { config: s.config, files, ...(s.kind === "header" ? { local: { embedUrl: "", ...s.local } } : {}) };
  return { kind: s.kind, draft } as NonNullable<Work>;
}

// ---- Work saved before 2026-12 (one shape per kind). The only place the old shapes remain.
type V1 =
  | { kind: "banner"; config: unknown; file: StoredFile | null; adFile?: StoredFile | null; logoFile?: StoredFile | null; articleFiles?: StoredFiles; savedAt: number }
  | { kind: "header"; config: unknown; file: StoredFile | null; logo?: StoredFile | null; embedUrl?: string; savedAt: number }
  | { kind: "slider" | "frames" | "responsive"; config: unknown; files: StoredFiles; savedAt: number };

function fromV1(s: V1): Stored {
  const some = (o: Record<string, StoredFile | null | undefined>): StoredFiles => Object.fromEntries(Object.entries(o).filter((e): e is [string, StoredFile] => !!e[1]));
  const base = { v: 2 as const, kind: s.kind, config: s.config, savedAt: s.savedAt };
  if (s.kind === "banner") return { ...base, files: { ...(s.articleFiles ?? {}), ...some({ header: s.file, ad: s.adFile, logo: s.logoFile }) } };
  if (s.kind === "header") return { ...base, files: some({ picture: s.file, logo: s.logo }), local: { embedUrl: s.embedUrl ?? "" } };
  return { ...base, files: s.files ?? {} };
}
