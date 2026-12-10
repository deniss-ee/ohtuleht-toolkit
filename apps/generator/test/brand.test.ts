// The shape of packages/brand/brand.json, the one source of colours, logos and fonts. A typo there would show up as a
// missing colour or a broken download somewhere in the site, so it is checked here.
import { describe, expect, test } from "vitest";
import brand from "../../../packages/brand/brand.json";

const logoFiles = Object.keys(import.meta.glob("../../../packages/brand/logos/*.svg")).map((p) => p.split("/").pop());
const unique = (list: string[]) => new Set(list).size === list.length;
const STEPS = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950"];

describe("brand.json", () => {
  test("every colour has a name and eleven steps written as #RRGGBB", () => {
    expect(unique(brand.colors.map((c) => c.id))).toBe(true);
    for (const c of brand.colors) {
      expect(c.name).toBeTruthy();
      expect(c.role).toBeTruthy();
      expect(Object.keys(c.steps)).toEqual(STEPS);
      for (const hex of Object.values(c.steps)) expect(hex).toMatch(/^#[0-9A-F]{6}$/i);
    }
  });

  test("every logo points to a file that exists and has a size", () => {
    expect(unique(brand.logos.map((l) => l.id))).toBe(true);
    for (const l of brand.logos) {
      expect(logoFiles).toContain(l.file);
      expect(l.width).toBeGreaterThan(0);
      expect(l.height).toBeGreaterThan(0);
      expect(l.usage).toBeTruthy();
    }
  });

  test("every font has weights, a fallback list and a source link", () => {
    expect(unique(brand.fonts.map((f) => f.id))).toBe(true);
    for (const f of brand.fonts) {
      expect(f.weights.length).toBeGreaterThan(0);
      expect(f.stack).toContain(f.family);
      expect(f.url).toMatch(/^https:\/\//);
    }
  });
});
