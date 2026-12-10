// Banners made by the old tools carry no settings. They must still be recognised: an old picture slider, an old Swiper
// articles banner, and a page that is none of these must say so.
import JSZip from "jszip";
import { describe, expect, test } from "vitest";
import { openZip } from "@/lib/work";

async function zipOf(html: string) {
  const zip = new JSZip();
  zip.file("index.html", html);
  return new File([await zip.generateAsync({ type: "blob" })], "old-banner.zip", { type: "application/zip" });
}

describe("old banners without settings", () => {
  test("an old picture slider opens as an image slider", async () => {
    const { work } = await openZip(await zipOf('<div class="slider-track"><div class="slide"><img src="a.jpg"></div><div class="slide"><img src="b.jpg"></div></div>'));
    expect(work.kind).toBe("slider");
  });
  test("an old Swiper articles banner opens as an articles banner", async () => {
    const slide = (n: number) => `<div class="swiper-slide" onclick="window.open(getClickTag('https://example.com/${n}'))"><div class="article"><div class="img" style="background-image:url('https://example.com/${n}.jpg')"></div><p class="badge">Sisuturundus</p><p class="title">Article ${n}</p></div></div>`;
    const { work } = await openZip(await zipOf(`<div class="swiper"><div class="swiper-wrapper">${slide(1)}${slide(2)}</div></div>`));
    expect(work.kind).toBe("banner");
    if (work.kind === "banner") expect(work.draft.config.articles.map((a) => a.title)).toEqual(["Article 1", "Article 2"]);
  });
  test("a page that is not a banner is refused", async () => {
    await expect(openZip(await zipOf("<p>hello</p>"))).rejects.toThrow();
  });
});
