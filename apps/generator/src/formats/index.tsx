// The banner kinds the app can make, in one list (refactor phase 2, docs/notes/draft-model.md). This half is light: the app
// shell reads it on the first screen. The heavy half (new drafts, zip readers, "is it empty") is formats/io.ts, loaded with
// the banner code. A new kind is added here and in io.ts; TypeScript names every place that still misses it.
import { lazy, type ComponentType } from "react";
import type { Draft } from "@/formats/banner/draft";
import type { FrameDraft } from "@/formats/frames/draft";
import type { HeaderDraft } from "@/formats/header/draft";
import type { ResponsiveDraft } from "@/formats/responsive/draft";
import type { SliderDraft } from "@/formats/slider/draft";

// The draft of each kind. The names are the ones kept in the browser, so saved work keeps opening.
export interface Drafts {
  banner: Draft; // articles banner, desktop and mobile
  header: HeaderDraft; // header bar
  slider: SliderDraft; // image slider, desktop and mobile
  frames: FrameDraft; // picture loop
  responsive: ResponsiveDraft; // responsive banner
}
export type Kind = keyof Drafts;

// What is being edited: nothing (a start screen) or one draft of one kind.
export type Work = { [K in Kind]: { kind: K; draft: Drafts[K] } }[Kind] | null;

// quick: the editor has a quick edit (only the list, until "All settings"), used when a banner is opened from a zip.
export interface EditorProps<D> {
  draft: D;
  onChange: (draft: D) => void;
  onBack: () => void;
  quick?: boolean;
  onFull?: () => void;
}

interface Format<K extends Kind> {
  types: string[]; // the banner types of the start pages (ids in the content files) that make this kind
  load: () => Promise<unknown>; // fetches the editor ahead of time
  Editor: ComponentType<EditorProps<Drafts[K]>>;
  quick?: boolean;
}

// Each editor is loaded when it is opened, so the first visit downloads little.
function format<K extends Kind, M>(types: string[], load: () => Promise<M>, pick: (m: M) => ComponentType<EditorProps<Drafts[K]>>, quick = false): Format<K> {
  return { types, load, Editor: lazy(async () => ({ default: pick(await load()) })), quick };
}

export const formats: { [K in Kind]: Format<K> } = {
  banner: format(["articles-1250x400", "articles-mobile"], () => import("@/formats/banner/Editor"), (m) => m.BannerEditor, true),
  header: format(["header-bar"], () => import("@/formats/header/Editor"), (m) => m.HeaderBarEditor),
  slider: format(["image-slider-1250x400", "image-slider-600x500"], () => import("@/formats/slider/Editor"), (m) => m.SliderEditor, true),
  frames: format(["frame-banner"], () => import("@/formats/frames/Editor"), (m) => m.FrameBannerEditor),
  responsive: format(["responsive-banner"], () => import("@/formats/responsive/Editor"), (m) => m.ResponsiveBannerEditor),
};

// The kind a banner type makes. An unknown type makes the articles banner, as before.
export const kindOf = (typeId: string): Kind => (Object.keys(formats) as Kind[]).find((k) => formats[k].types.includes(typeId)) ?? "banner";

// The editor of the work being edited.
export function WorkEditor({ work, onChange, onBack, quick, onFull }: { work: NonNullable<Work> } & Omit<EditorProps<never>, "draft" | "onChange"> & { onChange: (w: NonNullable<Work>) => void }) {
  const f = formats[work.kind] as unknown as Format<Kind>;
  const Editor = f.Editor as ComponentType<EditorProps<unknown>>;
  const extra = f.quick ? { quick, onFull } : {};
  return <Editor draft={work.draft} onChange={(draft) => onChange({ kind: work.kind, draft } as NonNullable<Work>)} onBack={onBack} {...extra} />;
}
