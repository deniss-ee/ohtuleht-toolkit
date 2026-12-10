// Settings from a zip somebody else made must not be able to put their own code into a banner (src/safe.ts).
import { describe, expect, test } from "vitest";
import { renderFrameBanner, renderHeaderBar } from "../src/index.ts";
import type { FrameBannerConfig } from "../src/index.ts";

const evil = '#000;}</style><script>alert("x")</script><style>x{';

describe("crafted settings", () => {
  test("header bar colours cannot end the stylesheet", () => {
    const { css } = renderHeaderBar({ v: 1, format: "header-bar", label: "a", href: "https://a.ee", primary: evil, textColor: evil });
    expect(css).not.toContain("<script>");
    expect(css).not.toContain("</style>");
  });

  test("picture loop size and colour cannot add a script", () => {
    const config = { v: 1, kind: "frame-banner", format: "frame-banner", campaign: "a", width: evil, height: evil, responsive: false, fit: evil, backgroundColor: evil, backgroundImage: "", frames: [{ image: "1.png" }, { image: "2.png" }], holdMs: 2000, fadeMs: 500, loop: { forever: true, times: 1 }, pauseOnHover: false, respectMotion: false, href: "" } as unknown as FrameBannerConfig;
    // the settings block at the end is data, not run: only what comes before it matters
    const page = renderFrameBanner(config).split('<script type="application/json"')[0]!;
    expect(page).not.toContain('alert("x")');
  });
});
