// Video editor: where clips sit on the timeline, the crossfades, and cutting a clip in two.
import { describe, expect, test } from "vitest";
import { activeAt, clipStarts, FADE, splitClip, totalDuration, type Clip } from "@/lib/clips";

const file = (name: string) => new File(["x"], name, { type: "video/mp4" });
const clip = (id: string, f: File, len: number): Clip => ({ id, file: f, url: "", info: { width: 1080, height: 1920, duration: len, audio: null }, in: 0, out: len });

describe("clips", () => {
  const a = clip("a", file("a.mp4"), 8);
  const b = clip("b", file("b.mp4"), 5);

  test("two clips overlap by the crossfade", () => {
    expect(clipStarts([a, b])).toEqual([0, 8 - FADE]);
    expect(totalDuration([a, b])).toBeCloseTo(13 - FADE);
  });

  test("during the crossfade both are on screen, the next one fading in", () => {
    const on = activeAt([a, b], 8 - FADE / 2);
    expect(on.map((x) => x.clip.id)).toEqual(["a", "b"]);
    expect(on[1]!.mix).toBeCloseTo(0.5);
    expect(on[0]!.volume).toBeCloseTo(0.5);
  });

  test("a cut keeps the length: the two pieces join without a fade", () => {
    const cut = splitClip([a, b], 3, () => "a2")!;
    expect(cut.map((c) => c.id)).toEqual(["a", "a2", "b"]);
    expect(totalDuration(cut)).toBeCloseTo(totalDuration([a, b]));
    expect(activeAt(cut, 3.1).map((x) => x.clip.id)).toEqual(["a2"]);
  });

  test("no cut too near an end", () => {
    expect(splitClip([a], 0.2, () => "x")).toBeNull();
  });
});
