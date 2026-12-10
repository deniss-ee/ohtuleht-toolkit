// The banner kinds the app can make, in one list (refactor phase 2, docs/notes/draft-model.md). This half is light: the app
// shell reads it on the first screen. The heavy half (new drafts, zip readers, "is it empty") is formats/io.ts, loaded with
// the banner code. A new kind is added here and in io.ts; TypeScript names every place that still misses it.
import { lazy, type ComponentType } from "react";
import { Images, Layers, MonitorSmartphone, Newspaper, PanelTop, Smartphone, type LucideIcon } from "lucide-react";
import { contentMarketing, editor, frameEditor, headerBar, responsiveEditor, sliderEditor } from "@/content";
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
  types: Record<string, LucideIcon>; // the banner types of the start pages (ids in the content files) that make this kind, each with its icon
  // Words of the "Continue" card: what it is called, and the name of one that has none yet. Read when shown (the language loads first).
  saved: () => { what: string; untitled: string };
  load: () => Promise<unknown>; // fetches the editor ahead of time
  Editor: ComponentType<EditorProps<Drafts[K]>>;
  quick?: boolean;
}

// Each editor is loaded when it is opened, so the first visit downloads little.
function format<K extends Kind, M>(types: Format<K>["types"], saved: Format<K>["saved"], load: () => Promise<M>, pick: (m: M) => ComponentType<EditorProps<Drafts[K]>>, quick = false): Format<K> {
  return { types, saved, load, Editor: lazy(async () => ({ default: pick(await load()) })), quick };
}

export const formats: { [K in Kind]: Format<K> } = {
  banner: format({ "articles-1250x400": Newspaper, "articles-mobile": Smartphone }, () => ({ what: contentMarketing.continueBanner, untitled: editor.untitled }), () => import("@/formats/banner/Editor"), (m) => m.BannerEditor, true),
  header: format({ "header-bar": PanelTop }, () => ({ what: contentMarketing.continueHeader, untitled: headerBar.untitled }), () => import("@/formats/header/Editor"), (m) => m.HeaderBarEditor),
  slider: format({ "image-slider-1250x400": Images, "image-slider-600x500": Smartphone }, () => ({ what: contentMarketing.continueSlider, untitled: sliderEditor.untitled }), () => import("@/formats/slider/Editor"), (m) => m.SliderEditor, true),
  frames: format({ "frame-banner": Layers }, () => ({ what: contentMarketing.continueFrames, untitled: frameEditor.untitled }), () => import("@/formats/frames/Editor"), (m) => m.FrameBannerEditor),
  responsive: format({ "responsive-banner": MonitorSmartphone }, () => ({ what: contentMarketing.continueResponsive, untitled: responsiveEditor.untitled }), () => import("@/formats/responsive/Editor"), (m) => m.ResponsiveBannerEditor),
};

// The kind a banner type makes. An unknown type makes the articles banner, as before.
export const kindOf = (typeId: string): Kind => (Object.keys(formats) as Kind[]).find((k) => Object.keys(formats[k].types).includes(typeId)) ?? "banner";

// Every banner type with its icon, in the order of the list above.
export const bannerTypes: [string, LucideIcon][] = Object.values(formats).flatMap((f) => Object.entries(f.types));

// The editor of the work being edited.
export function WorkEditor({ work, onChange, onBack, quick, onFull }: { work: NonNullable<Work> } & Omit<EditorProps<never>, "draft" | "onChange"> & { onChange: (w: NonNullable<Work>) => void }) {
  const f = formats[work.kind] as unknown as Format<Kind>;
  const Editor = f.Editor as ComponentType<EditorProps<unknown>>;
  const extra = f.quick ? { quick, onFull } : {};
  return <Editor draft={work.draft} onChange={(draft) => onChange({ kind: work.kind, draft } as NonNullable<Work>)} onBack={onBack} {...extra} />;
}
