// Settings can come from a zip somebody else made, so what goes into CSS and tags without escaping is cleaned first.
// For anything the editors can produce these change nothing.

// A colour or keyword in CSS: without the characters that could end the rule, the style block or the attribute.
export const cssValue = (v: unknown): string => String(v ?? "").replace(/[<>{};"'\\]/g, "");

// An address inside url("..."): the characters that could end it are written as codes.
export const cssUrl = (v: unknown): string => String(v ?? "").replace(/["\\<>\r\n]/g, (c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0").toUpperCase());

export const num = (v: unknown): number => (Number.isFinite(Number(v)) ? Number(v) : 0);

export const oneOf = <T extends string>(v: unknown, list: readonly [T, ...T[]]): T => (list.includes(v as T) ? (v as T) : list[0]);

// Every text value of a flat group of colours.
export const cleanColors = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "string" ? cssValue(v) : v])) as T;
