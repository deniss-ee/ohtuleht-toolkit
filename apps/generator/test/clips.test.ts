// Video editor: clips at their own place on the timeline, fades and crossfades, and cutting a clip in two.
import { describe, expect, test } from "vitest";
import { activeAt, appendAt, FADE, fadesOf, splitClip, totalDuration, type Clip } from "@/lib/clips";

const file = (name: string) => new File(["x"], name, { type: "video/mp4" });
const clip = (id: string, f: File, len: number, at: number): Clip => ({ id, file: f, url: "", info: { width: 1080, height: 1920, duration: len, audio: null }, in: 0, out: len, at });

describe("clips", () => {
  const a = clip("a", file("a.mp4"), 8, 0);
  const b = clip("b", file("b.mp4"), 5, 8 - FADE);

  test("a new clip goes after the last one, overlapping it by the crossfade", () => {
    expect(appendAt([a])).toBeCloseTo(8 - FADE);
    expect(totalDuration([a, b])).toBeCloseTo(13 - FADE);
  });

  test("where two clips overlap the later one dissolves over the earlier one", () => {
    const on = activeAt([a, b], 8 - FADE / 2);
    expect(on.map((x) => x.clip.id)).toEqual(["a", "b"]);
    expect(on[1]!.mix).toBeCloseTo(0.5);
    expect(on[0]!.mix).toBe(1); // the earlier picture stays under it
    expect(on[0]!.volume).toBeCloseTo(0.5); // its sound fades
  });

  test("clips can stand apart: the gap is empty, and each fades from and to black", () => {
    const far = { ...b, at: 10 };
    expect(activeAt([a, far], 9)).toEqual([]);
    expect(fadesOf([a, far], a).pictureOut).toBe(FADE);
    expect(fadesOf([a, far], far).fadeIn).toBe(FADE);
    expect(fadesOf([a, far], a).fadeIn).toBe(0); // no fade at the very start
  });

  test("a cut keeps the place and the length: the two pieces join without a fade", () => {
    const cut = splitClip([a, b], 3, () => "a2")!;
    expect(cut.map((c) => c.id)).toEqual(["a", "a2", "b"]);
    expect(totalDuration(cut)).toBeCloseTo(totalDuration([a, b]));
    expect(cut[1]!.at).toBeCloseTo(3);
    expect(fadesOf(cut, cut[1]!).fadeIn).toBe(0);
    expect(fadesOf(cut, cut[0]!).pictureOut).toBe(0);
  });

  test("no cut too near an end", () => {
    expect(splitClip([a], 0.2, () => "x")).toBeNull();
  });
});
