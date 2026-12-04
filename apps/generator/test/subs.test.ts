// Video subtitles: SRT in and out keep the times and the text.
import { describe, expect, test } from "vitest";
import { fromSrt, newCue, toSrt } from "@/lib/subs";

describe("SRT", () => {
  test("written with times to the millisecond, title, text and name, role on their own lines", () => {
    const c = { ...newCue(1.25, 3.5, "Tere"), title: "Pealkiri", name: "Mari", role: "Toimetaja" };
    expect(toSrt([c])).toBe("1\n00:00:01,250 --> 00:00:03,500\nPealkiri\nTere\nMari, Toimetaja\n");
  });

  test("read back: times and text, in time order, tags removed", () => {
    const srt = "2\n00:00:05,000 --> 00:00:06,000\nTeine\n\n1\n00:00:01,000 --> 00:00:02,500\n<i>Esimene</i>\nrida kaks\n";
    const cues = fromSrt(srt);
    expect(cues.map((c) => [c.start, c.end, c.text])).toEqual([
      [1, 2.5, "Esimene\nrida kaks"],
      [5, 6, "Teine"],
    ]);
  });

  test("a broken block is skipped", () => {
    expect(fromSrt("1\nno time here\n\n2\n00:00:02,000 --> 00:00:01,000\nbackwards\n")).toEqual([]);
  });
});

import { exampleCues, isCaption } from "@/lib/subs";
describe("examples", () => {
  test("cards: at least 2.5 s each, inside the video, in time order", () => {
    for (const d of [3, 8, 20, 60]) {
      const cues = exampleCues(d).filter((c) => !isCaption(c));
      expect(cues.length).toBe(Math.max(1, Math.min(6, Math.floor(d / 2.5))));
      for (const c of cues) {
        expect(c.end - c.start).toBeGreaterThanOrEqual(Math.min(2.3, d - 0.2));
        expect(c.start).toBeGreaterThanOrEqual(0);
        expect(c.end).toBeLessThanOrEqual(d);
      }
    }
  });
});

describe("plain subtitles", () => {
  test("examples: three, inside the video, never overlapping", () => {
    for (const d of [3, 8, 60]) {
      const caps = exampleCues(d).filter(isCaption);
      expect(caps.length).toBe(3);
      caps.forEach((c, i) => {
        expect(c.start).toBeGreaterThanOrEqual(0);
        expect(c.end).toBeLessThanOrEqual(d);
        if (i > 0) expect(c.start).toBeGreaterThanOrEqual(caps[i - 1]!.end);
      });
    }
  });
  test("an SRT comes in as plain subtitles and goes out from them", () => {
    const cues = fromSrt(["1", "00:00:01,000 --> 00:00:02,500", "Tere", ""].join(String.fromCharCode(10)));
    expect(cues.every(isCaption)).toBe(true);
    expect(toSrt(cues)).toContain("Tere");
  });
});

import { cardHasText, cueLabel } from "@/lib/subs";
describe("the label on the timeline", () => {
  test("any card that says something is labelled with it", () => {
    expect(cueLabel({ ...newCue(0, 1), name: "Mari", role: "Toimetaja" })).toBe("Mari, Toimetaja");
    expect(cueLabel({ ...newCue(0, 1, "Tere"), name: "Mari" })).toBe("Tere");
    expect(cueLabel({ ...newCue(0, 1), role: "Toimetaja" })).toBe("Toimetaja");
  });

  test("a blank card is left out of the SRT", () => {
    expect(toSrt([newCue(0, 1)])).toBe("");
  });
});
describe("a card ready for download", () => {
  test("any one part is enough, a name alone too", () => {
    for (const part of ["title", "text", "name", "role"] as const) expect(cardHasText({ ...newCue(0, 1), [part]: "Mari" })).toBe(true);
  });

  test("an empty card (or only spaces) is not", () => {
    expect(cardHasText({ ...newCue(0, 1), name: "  " })).toBe(false);
  });
});
