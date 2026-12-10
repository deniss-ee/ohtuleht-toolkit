// Unfinished work kept in the browser (lib/storage.ts): every kind is kept in one shape (v: 2), and work saved by the
// version before (one shape per kind, no v) still opens, with every picture in its place (docs/notes/draft-model.md).
import { beforeEach, describe, expect, test } from "vitest";
import { newDraft } from "@/formats/banner/draft";
import { exampleHeaderDraft, newHeaderDraft } from "@/formats/header/draft";
import { newResponsiveDraft, responsiveProblems, type ResponsiveDraft } from "@/formats/responsive/draft";
import { newSliderDraft, sliderProblems } from "@/formats/slider/draft";
import { loadWork, saveWork } from "@/lib/storage";
import { WORK_KEY } from "@/lib/saved";

const dataUrl = "data:image/png;base64,iVBORw==";
const bytes = new Uint8Array([137, 80, 78, 71]);
const pic = (name: string, avg?: string) => ({ name, dataUrl, ...(avg ? { avg } : {}) });
const file = (name: string, avg?: string) => ({ name, bytes, dataUrl, ...(avg ? { avg } : {}) });
const putOld = (value: unknown) => localStorage.setItem(WORK_KEY, JSON.stringify(value));
const stored = () => JSON.parse(localStorage.getItem(WORK_KEY)!);

beforeEach(() => localStorage.clear());

describe("work saved by the version before still opens", () => {
  test("articles banner: header, ad, logo and article pictures", () => {
    const config = { ...newDraft().config, campaign: "Old", headerLogo: "logo.png" };
    putOld({ kind: "banner", config, file: pic("header.webp", "#123456"), adFile: pic("ad.jpg"), logoFile: pic("logo.png"), articleFiles: { "pic-a1.jpg": pic("pic-a1.jpg") }, savedAt: 1 });
    const w = loadWork()!;
    expect(w.kind).toBe("banner");
    expect(w.draft.config).toEqual(config);
    expect(w.draft.files).toEqual({ header: file("header.webp", "#123456"), ad: file("ad.jpg"), logo: file("logo.png"), "pic-a1.jpg": file("pic-a1.jpg") });
  });

  test("articles banner without pictures", () => {
    putOld({ kind: "banner", config: { ...newDraft().config, campaign: "Bare" }, file: null, savedAt: 1 });
    expect(loadWork()!.draft.files).toEqual({});
  });

  test("header bar: picture, logo and the hosting address", () => {
    const config = { ...newHeaderDraft().config, label: "Bar" };
    putOld({ kind: "header", config, file: pic("bg.png", "#abcdef"), logo: pic("logo.svg"), embedUrl: "https://example.com/bar/", savedAt: 1 });
    const w = loadWork()!;
    expect(w.kind).toBe("header");
    expect(w.draft).toEqual({ config, files: { picture: file("bg.png", "#abcdef"), logo: file("logo.svg") }, local: { embedUrl: "https://example.com/bar/" } });
  });

  test("image slider keeps its files as they were", () => {
    const config = { ...newSliderDraft().config, campaign: "Slider" };
    putOld({ kind: "slider", config, files: { "bg.jpg": pic("bg.jpg") }, savedAt: 1 });
    expect(loadWork()!.draft).toEqual({ config, files: { "bg.jpg": file("bg.jpg") } });
  });
});

describe("saving and opening again", () => {
  test("every kind is kept in the one shape", () => {
    const d = newDraft();
    d.config.campaign = "New";
    d.files = { header: file("header.webp"), "pic-b2.jpg": file("pic-b2.jpg") };
    saveWork({ kind: "banner", draft: d });
    expect(stored()).toMatchObject({ v: 2, kind: "banner", files: { header: pic("header.webp"), "pic-b2.jpg": pic("pic-b2.jpg") } });
    expect(loadWork()).toEqual({ kind: "banner", draft: d });
  });

  test("header bar keeps its hosting address, which never goes into the zip", () => {
    const d = exampleHeaderDraft();
    saveWork({ kind: "header", draft: d });
    expect(stored().local).toEqual({ embedUrl: d.local.embedUrl });
    expect(loadWork()).toEqual({ kind: "header", draft: d });
  });

  test("a brand-new draft is not kept", () => {
    saveWork({ kind: "header", draft: newHeaderDraft() });
    expect(localStorage.getItem(WORK_KEY)).toBeNull();
  });

  test("responsive banner: a video is not kept, and the banner asks for it again", () => {
    const d = newResponsiveDraft();
    d.config.campaign = "Video";
    d.config.small = { kind: "video", video: "small.mp4", poster: "", pictures: [] };
    d.files = { "small.mp4": file("small.mp4") };
    saveWork({ kind: "responsive", draft: d });
    expect(stored().files).toEqual({});
    const back = loadWork()!;
    expect(responsiveProblems(back.draft as ResponsiveDraft).map((p) => p.field)).toContain("rb-small-add");
  });

  test("a banner whose pictures were not kept cannot be downloaded", () => {
    const d = newSliderDraft();
    d.config.campaign = "Lost";
    d.config.slides = [{ image: "a", href: "" }, { image: "b", href: "" }];
    d.files = { a: file("a.png") };
    expect(sliderProblems(d).filter((p) => p.field === "slides-add")).toHaveLength(1);
  });
});
