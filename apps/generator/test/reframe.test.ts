// Video editor: the vertical reframe (cuts with a crop position each).
import { describe, expect, test } from "vitest";
import { clampX, cutAt, fitShots, moveCut, parseRows, parseScript, parseTime, positionAt, positionName, removeCut, setPosition, shotIndexAt, shotsFromScript, startShots, windowShare } from "@/lib/reframe";

let n = 0;
const id = () => `s${++n}`;
const names = { left: "Left", centre: "Centre", right: "Right" };

describe("cuts", () => {
  test("a video starts as one cut in the middle", () => {
    expect(startShots("a")).toEqual([{ id: "a", at: 0, x: 0.5 }]);
  });

  test("a cut at the playhead keeps the position it splits, in time order", () => {
    const s = cutAt(setPosition(startShots("a"), 0, { x: 0.2 }), 4, 10, id)!;
    expect(s.map((c) => [c.at, c.x])).toEqual([[0, 0.2], [4, 0.2]]);
    // a cut also keeps the zoom and the height of the cut it splits
    const z = cutAt(setPosition(startShots("a"), 0, { zoom: 2, y: 0.3 }), 4, 10, id)!;
    expect([z[1]!.zoom, z[1]!.y]).toEqual([2, 0.3]);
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
    s = setPosition(s, 6, { x: 1 });
    expect(shotIndexAt(s, 4.99)).toBe(0);
    expect(shotIndexAt(s, 5)).toBe(1);
    expect(positionAt(s, 1).x).toBe(0.5);
    expect(positionAt(s, 5).x).toBe(1);
    expect(positionAt(s, 9.9).x).toBe(1);
  });

  test("the zoom stays between 1 and 3", () => {
    let s = setPosition(startShots("a"), 0, { zoom: 9 });
    expect(positionAt(s, 0).zoom).toBe(3);
    s = setPosition(s, 0, { zoom: 0.2 });
    expect(positionAt(s, 0).zoom).toBe(1);
  });

  test("positions stay between 0 and 1", () => {
    expect(clampX(-3)).toBe(0);
    expect(clampX(7)).toBe(1);
    expect(clampX(Number.NaN)).toBe(0.5);
  });

  test("a smooth move takes a short time and ends at the new position", () => {
    let s = cutAt(startShots("a"), 5, 10, id)!;
    s = setPosition(s, 6, { x: 1, zoom: 2 });
    expect(positionAt(s, 5, true)).toEqual({ x: 0.5, y: 0.5, zoom: 1 });
    const mid = positionAt(s, 5.2, true);
    expect(mid.x).toBeGreaterThan(0.5);
    expect(mid.x).toBeLessThan(1);
    expect(mid.zoom).toBeGreaterThan(1);
    expect(mid.zoom).toBeLessThan(2);
    expect(positionAt(s, 5.4, true)).toEqual({ x: 1, y: 0.5, zoom: 2 });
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
  test("a 16:9 picture in a 9:16 frame shows a third of its width and all of its height", () => {
    const w = windowShare(1080, 1920, 1920, 1080);
    expect(w.w).toBeCloseTo(0.3164, 3);
    expect(w.h).toBe(1);
  });

  test("a vertical picture fills the frame: nothing to slide, until it is zoomed", () => {
    expect(windowShare(1080, 1920, 1080, 1920)).toEqual({ w: 1, h: 1 });
    expect(windowShare(1080, 1920, 1080, 1920, 2)).toEqual({ w: 0.5, h: 0.5 });
    const z = windowShare(1080, 1920, 1920, 1080, 2);
    expect(z.w).toBeCloseTo(0.1582, 3);
    expect(z.h).toBeCloseTo(0.5, 5);
  });

  test("a 4:5 picture is cut at the sides only", () => {
    const w = windowShare(1080, 1920, 1080, 1350);
    expect(w.h).toBe(1);
    expect(w.w).toBeCloseTo(0.5625 / 0.8, 3);
  });

  test("names of the positions", () => {
    expect(positionName(0, names)).toBe("Left");
    expect(positionName(0.5, names)).toBe("Centre");
    expect(positionName(1, names)).toBe("Right");
    expect(positionName(0.35, names)).toBe("35 %");
  });
});

describe("who speaks when", () => {
  const people = [
    { id: "a", name: "Mari", x: 0 },
    { id: "b", name: "Jaan Tamm", x: 1 },
  ];

  test("times: minutes, hours, seconds, with a comma or a point", () => {
    expect(parseTime("1:05")).toBe(65);
    expect(parseTime("0:12.5")).toBe(12.5);
    expect(parseTime("0:12,5")).toBe(12.5);
    expect(parseTime("1:02:03")).toBe(3723);
    expect(parseTime("75")).toBe(75);
    expect(parseTime("1:75")).toBeNull();
    expect(parseTime("abc")).toBeNull();
  });

  test("lines become cuts: a person of the list or a position word", () => {
    const r = parseScript("0:00 Mari\n0:12 jaan  tamm\n0:30 centre-left\n0:40 5\n1:00 Keskel", people, 100);
    expect(r.errors).toEqual([]);
    expect(r.items.map((i) => [i.at, i.x, i.speaker])).toEqual([[0, 0, "Mari"], [12, 1, "Jaan Tamm"], [30, 0.25, undefined], [40, 1, undefined], [60, 0.5, undefined]]);
  });

  test("lines are put in time order; the first cut starts at 0 whatever the first time is", () => {
    const r = parseScript("0:20 right\n0:05 left", [], 60);
    expect(r.items.map((i) => i.at)).toEqual([5, 20]);
    let n = 0;
    const s = shotsFromScript(r.items, () => `s${++n}`);
    expect(s.map((c) => [c.at, c.x])).toEqual([[0, 0], [20, 1]]);
  });

  test("blank lines and # comments are skipped; bad lines are reported with their number", () => {
    const r = parseScript("# the interview\n\n0:00 Mari\nsoon Mari\n0:10 Peeter\n9:99 left\n0:50 right", people, 40);
    expect(r.items.map((i) => i.at)).toEqual([0]);
    expect(r.errors).toEqual([
      { line: 4, code: "time" },
      { line: 5, code: "who", who: "Peeter" },
      { line: 6, code: "time" },
      { line: 7, code: "late" },
    ]);
  });

  test("a line too near the one before is dropped and reported", () => {
    const r = parseScript("0:10 left\n0:10.1 right\n0:20 right", [], 60);
    expect(r.items.map((i) => i.at)).toEqual([10, 20]);
    expect(r.errors).toEqual([{ line: 2, code: "close" }]);
  });
});

describe("who speaks when, from rows", () => {
  const people = [
    { id: "a", name: "Mari", x: 0 },
    { id: "b", name: "Mari", x: 1 },
    { id: "c", name: "", x: 0.5 },
  ];

  test("rows become cuts; two people with one name are told apart; empty rows are skipped", () => {
    const r = parseRows(
      [
        { id: "1", time: "0:00", who: "p:a" },
        { id: "2", time: "", who: "" },
        { id: "3", time: "0:10", who: "p:b" },
        { id: "4", time: "0:20", who: "x:0.25" },
      ],
      people,
      60,
    );
    expect(r.errors).toEqual([]);
    expect(r.items.map((i) => [i.at, i.x, i.speaker])).toEqual([[0, 0, "Mari"], [10, 1, "Mari"], [20, 0.25, undefined]]);
  });

  test("a row with a time and nobody, a person without a name, and an unreadable time are reported by row number", () => {
    const r = parseRows(
      [
        { id: "1", time: "0:05", who: "" },
        { id: "2", time: "0:10", who: "p:c" },
        { id: "3", time: "soon", who: "x:1" },
        { id: "4", time: "", who: "x:1" },
        { id: "5", time: "0:30", who: "x:1" },
      ],
      people,
      60,
    );
    expect(r.errors).toEqual([{ line: 1, code: "nowho" }, { line: 2, code: "nowho" }, { line: 3, code: "time" }, { line: 4, code: "time" }]);
    expect(r.items.map((i) => i.at)).toEqual([30]);
  });
});
