// Video editor: the vertical reframe (cuts with a crop position each).
import { describe, expect, test } from "vitest";
import { dropPerson, framed, freeColour, freePlace, givePart, migrate, speakAt, parseTime, clampX, cutAt, fitShots, moveCut, positionAt, positionName, removeCut, setPosition, shotIndexAt, startShots, windowShare } from "@/lib/reframe";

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
  test("a cut keeps the person it belongs to when it is split, and the place when set by hand is separate", () => {
    const s = cutAt([{ id: "a", at: 0, x: 0, who: "p" }], 4, 10, id)!;
    expect(s.map((c) => c.who)).toEqual(["p", "p"]);
  });

  const who = (s: { at: number; who?: string }[]) => s.map((c) => [c.at, c.who ?? "-"]);

  test("pressing a name: the empty first part is taken, then a new part starts at the time", () => {
    let r = speakAt(startShots("a"), 2, "m", 10, id);
    expect(r.result).toBe("took");
    expect(who(r.shots)).toEqual([[0, "m"]]);
    r = speakAt(r.shots, 4, "j", 10, id);
    expect(r.result).toBe("new");
    expect(who(r.shots)).toEqual([[0, "m"], [4, "j"]]);
    expect(speakAt(r.shots, 5, "j", 10, id).result).toBe("same");
    expect(speakAt(r.shots, 9.9, "m", 10, id).result).toBe("near");
  });

  test("pressing a name at the very start of a part changes that part, and the same person twice in a row becomes one part", () => {
    let s = speakAt(startShots("a"), 0, "m", 10, id).shots;
    s = speakAt(s, 4, "j", 10, id).shots;
    s = speakAt(s, 7, "m", 10, id).shots;
    expect(who(s)).toEqual([[0, "m"], [4, "j"], [7, "m"]]);
    const r = speakAt(s, 4.1, "m", 10, id);
    expect(r.result).toBe("took");
    expect(who(r.shots)).toEqual([[0, "m"]]);
  });

  test("a part given to another person, and a person removed", () => {
    let s = speakAt(startShots("a"), 0, "m", 10, id).shots;
    s = speakAt(s, 4, "j", 10, id).shots;
    s = speakAt(s, 7, "m", 10, id).shots;
    expect(who(givePart(s, s[1]!.id, "k"))).toEqual([[0, "m"], [4, "k"], [7, "m"]]);
    expect(who(dropPerson(s, "j"))).toEqual([[0, "m"]]);
    expect(who(dropPerson(s, "m"))).toEqual([[0, "j"]]);
  });

  test("the framing comes from the person", () => {
    const s = framed([{ id: "a", at: 0, x: 0.5 }, { id: "b", at: 4, x: 0.5, who: "m" }], [{ id: "m", name: "M", x: 1, zoom: 2 }]);
    expect(positionAt(s, 1)).toEqual({ x: 0.5, y: 0.5, zoom: 1 });
    expect(positionAt(s, 5)).toEqual({ x: 1, y: 0.5, zoom: 2 });
  });

  test("a new person gets a free place far from the picture; colours are not shared", () => {
    expect(freePlace([], 0.5)).toBe(0);
    expect(freePlace([{ id: "m", name: "", x: 0 }], 0)).toBe(1);
    expect(freePlace([{ id: "m", name: "", x: 0 }, { id: "j", name: "", x: 1 }], 1)).toBe(0.25);
    // moved a little by hand, a person still holds their place
    expect(freePlace([{ id: "m", name: "", x: 0.13 }, { id: "j", name: "", x: 1 }], 1)).toBe(0.5);
    expect(freeColour([{ id: "m", name: "", x: 0, c: 0 }, { id: "j", name: "", x: 1, c: 2 }])).toBe(1);
  });

  test("old work: each person takes the framing of their first part, parts with nobody go on as the part before", () => {
    const r = migrate(
      [{ id: "a", at: 0, x: 0.2, zoom: 1.5, who: "m" }, { id: "b", at: 3, x: 0.9 }, { id: "c", at: 5, x: 0.7, who: "m" }, { id: "d", at: 7, x: 1, who: "j" }],
      [{ id: "m", name: "M", x: 0 }, { id: "j", name: "J", x: 0.5 }],
    );
    expect(who(r.shots)).toEqual([[0, "m"], [7, "j"]]);
    expect(r.speakers.map((p) => [p.x, p.zoom, p.c])).toEqual([[0.2, 1.5, 0], [1, 1, 1]]);
  });
});

describe("typed times", () => {
  test("minutes, hours, seconds, with a comma or a point", () => {
    expect(parseTime("1:05")).toBe(65);
    expect(parseTime("0:12.5")).toBe(12.5);
    expect(parseTime("0:12,5")).toBe(12.5);
    expect(parseTime("1:02:03")).toBe(3723);
    expect(parseTime("75")).toBe(75);
    expect(parseTime("1:75")).toBeNull();
    expect(parseTime("abc")).toBeNull();
  });
});
