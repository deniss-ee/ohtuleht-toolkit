// Every kind of banner, built as a zip and opened through the same door the app uses ("Open a banner you made before"):
// (Drafts without pictures: the sample pictures are drawn on a canvas, which the test page does not have. The picture files are covered by the articles test and by hand.)
// the app must recognise the kind (the readers are tried one after another) and give back the same settings.
import { describe, expect, test } from "vitest";
import { buildFrameZip, newFrameDraft } from "@/formats/frames/draft";
import { buildHeaderZip, exampleHeaderDraft } from "@/formats/header/draft";
import { buildResponsiveZip, newResponsiveDraft } from "@/formats/responsive/draft";
import { buildSliderZip, newSliderDraft } from "@/formats/slider/draft";
import { openZip } from "@/lib/work";

const asFile = (blob: Blob) => new File([blob], "banner.zip", { type: "application/zip" });

describe("opening a zip finds the right kind and keeps the settings", () => {
  test("header bar", async () => {
    const draft = exampleHeaderDraft();
    const { work } = await openZip(asFile(await buildHeaderZip(draft)));
    expect(work.kind).toBe("header");
    expect(work.draft.config).toEqual(draft.config);
  });

  test("header bar with a logo of its own height", async () => {
    const draft = exampleHeaderDraft();
    const bytes = new Uint8Array([137, 80, 78, 71]);
    draft.files.logo = { name: "logo.png", bytes, dataUrl: "data:image/png;base64,iVBORw==" };
    draft.config.logo = { src: "logo.png", height: 20 };
    const { work } = await openZip(asFile(await buildHeaderZip(draft)));
    expect(work.kind).toBe("header");
    expect(work.draft.config.logo).toEqual({ src: "logo.png", height: 20 });
    expect((work.draft as typeof draft).files.logo?.bytes).toEqual(bytes);
  });

  test("image slider, desktop", async () => {
    const draft = newSliderDraft();
    draft.config.campaign = "Round trip";
    const { work } = await openZip(asFile(await buildSliderZip(draft)));
    expect(work.kind).toBe("slider");
    expect(work.draft.config).toEqual(draft.config);
  });

  test("image slider with a duplicated slide: the picture is in the zip once, both slides come back", async () => {
    const JSZip = (await import("jszip")).default;
    const draft = newSliderDraft("image-slider-600x500");
    const bytes = new Uint8Array([137, 80, 78, 71, 1, 2, 3]);
    draft.files = { p1: { name: "a.png", bytes, dataUrl: "data:image/png;base64,iVBORw==" } };
    draft.config.slides = [{ image: "p1", href: "" }, { image: "p1", href: "" }];
    const blob = await buildSliderZip(draft);
    const names = Object.keys((await JSZip.loadAsync(blob)).files).filter((n) => n.endsWith(".png"));
    expect(names).toEqual(["1.png"]);
    const { work } = await openZip(asFile(blob));
    expect(work.kind).toBe("slider");
    const slides = (work.draft as typeof draft).config.slides;
    expect(slides).toHaveLength(2);
    expect(slides[0]!.image).toBe(slides[1]!.image);
  });

  test("image slider, mobile", async () => {
    const draft = newSliderDraft("image-slider-600x500");
    const { work } = await openZip(asFile(await buildSliderZip(draft)));
    expect(work.kind).toBe("slider");
    expect(work.draft.config).toEqual(draft.config);
  });

  test("picture loop (frames)", async () => {
    const draft = newFrameDraft();
    draft.config.campaign = "Round trip";
    const { work } = await openZip(asFile(await buildFrameZip(draft)));
    expect(work.kind).toBe("frames");
    expect(work.draft.config).toEqual(draft.config);
  });

  test("responsive banner", async () => {
    const draft = newResponsiveDraft();
    draft.config.campaign = "Round trip";
    const { work } = await openZip(asFile(await buildResponsiveZip(draft)));
    expect(work.kind).toBe("responsive");
    expect(work.draft.config).toEqual(draft.config);
  });
});
