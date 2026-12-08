// Video editor: the vertical reframe (cuts with a crop position each).
import { describe, expect, test } from "vitest";
import { clampX, cutAt, fitShots, moveCut, positionAt, positionName, removeCut, setPosition, shotIndexAt, startShots, visibleShare } from "@/lib/reframe";

let n = 0;
const id = () => `s${++n}`;
const names = { left: "Left", centre: "Centre", right: "Right" };

describe("cuts", () => {
  test("a video starts as one cut in the middle", () => {
    expect(startShots("a")).toEqual([{ id: "a", at: 0, x: 0.5 }]);
  });

  test("a cut at the playhead keeps the position it splits, in time order", () => {
    const s = cutAt(setPosition(startShots("a"), 0, 0.2), 4, 10, id)!;
    expect(s.map((c) => [c.at, c.x])).toEqual([[0, 0.2], [4, 0.2]]);
    const s2 = cutAt(s, 7, 10, id)!;
    expect(s2.map((c) => c.at)).toEqual([0, 4, 7]);
  });

  test("a cut too near another cut or the ends is refused", () => {
    const s = cutAt(startShots("a"), 4, 10, id)!;
    expect(cutAt(s, 4.1, 10, id)).toBeNull();
    expect(cutAt(s, 0.1, 10, id)).toBeNull();
    expect(cutAt(s, 9.9, 10, id)).toBeNull();
  });

  test("the position belongs to the cut under the time, and stays until the next cut", () => {
    let s = cutAt(startShots("a"), 5, 10, id)!;
    s = setPosition(s, 6, 1);
    expect(shotIndexAt(s, 4.99)).toBe(0);
    expect(shotIndexAt(s, 5)).toBe(1);
    expect(positionAt(s, 1)).toBe(0.5);
    expect(positionAt(s, 5)).toBe(1);
    expect(positionAt(s, 9.9)).toBe(1);
  });

  test("positions stay between 0 and 1", () => {
    expect(clampX(-3)).toBe(0);
    expect(clampX(7)).toBe(1);
    expect(clampX(Number.NaN)).toBe(0.5);
  });

  test("a smooth move takes a short time and ends at the new position", () => {
    let s = cutAt(startShots("a"), 5, 10, id)!;
    s = setPosition(s, 6, 1);
    expect(positionAt(s, 5, true)).toBe(0.5);
    const mid = positionAt(s, 5.2, true);
    expect(mid).toBeGreaterThan(0.5);
    expect(mid).toBeLessThan(1);
    expect(positionAt(s, 5.4, true)).toBe(1);
  });

  test("a cut is moved between its neighbours and removed into the one before; the first one stays", () => {
    let s = cutAt(startShots("a"), 3, 10, id)!;
    s = cutAt(s, 6, 10, id)!;
    const mid = s[1]!.id;
    expect(moveCut(s, mid, 5.9, 10)[1]!.at).toBeCloseTo(5.7, 5);
    expect(moveCut(s, mid, 0, 10)[1]!.at).toBeCloseTo(0.3, 5);
    expect(moveCut(s, s[0]!.id, 2, 10)).toBe(s);
    expect(removeCut(s, mid).map((c) => c.at)).toEqual([0, 6]);
    expect(removeCut(s, s[0]!.id)).toBe(s);
  });

  test("cuts after a shortened video are dropped", () => {
    let s = cutAt(startShots("a"), 3, 10, id)!;
    s = cutAt(s, 8, 10, id)!;
    expect(fitShots(s, 5).map((c) => c.at)).toEqual([0, 3]);
  });
});

describe("the window", () => {
  test("a 16:9 picture in a 9:16 frame shows a third of its width", () => {
    expect(visibleShare(1080, 1920, 1920, 1080)).toBeCloseTo(0.3164, 3);
    expect(visibleShare(1080, 1920, 1080, 1920)).toBe(1);
    expect(visibleShare(1080, 1920, 600, 1920)).toBe(1);
  });

  test("names of the positions", () => {
    expect(positionName(0, names)).toBe("Left");
    expect(positionName(0.5, names)).toBe("Centre");
    expect(positionName(1, names)).toBe("Right");
    expect(positionName(0.35, names)).toBe("35 %");
  });
});
