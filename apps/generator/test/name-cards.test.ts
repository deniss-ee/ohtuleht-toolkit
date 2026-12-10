// Name cards of the video editor follow the cuts, but keep what the person changed on them (lib/nameCards.ts).
import { describe, expect, test } from "vitest";
import { nameCardsFor } from "@/lib/nameCards";
import type { Shot, Speaker } from "@/lib/reframe";

const people: Speaker[] = [{ id: "a", name: "Mari", x: 0, y: 0.5, zoom: 1, c: 0 }];
const shots: Shot[] = [{ id: "1", at: 0, x: 0.5 }, { id: "2", at: 5, x: 0, who: "a" }];

describe("name cards", () => {
  test("one card where a person first speaks", () => {
    const [card] = nameCardsFor(shots, people, 20, []);
    expect(card).toMatchObject({ name: "Mari", start: 5, end: 8, auto: true });
  });

  test("changes made by hand stay when the cards are made again", () => {
    const [card] = nameCardsFor(shots, people, 20, []);
    const [again] = nameCardsFor(shots, people, 20, [{ ...card!, role: "Reporter", x: 0.2, end: 11 }]);
    expect(again).toMatchObject({ role: "Reporter", x: 0.2, start: 5, end: 11 });
  });

  test("a moved cut moves the card and keeps its text", () => {
    const [card] = nameCardsFor(shots, people, 20, []);
    const moved: Shot[] = [shots[0]!, { ...shots[1]!, at: 9 }];
    const [again] = nameCardsFor(moved, people, 20, [{ ...card!, role: "Reporter" }]);
    expect(again).toMatchObject({ role: "Reporter", start: 9, end: 12 });
  });
});
