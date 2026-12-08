// Video editor: the vertical reframe. A horizontal video (1920x1080) becomes a vertical one (1080x1920): the picture fills the
// height and is cut at the sides. Which part of the width shows is chosen per "cut": the video is divided into cuts, each starts at
// its own time and keeps its position until the next cut starts (for example, one speaker on the left until 12 s, the other
// on the right after). The first cut always starts at 0.
// A position is a number from 0 (the left edge of the picture shows) through 0.5 (the middle) to 1 (the right edge); `y` is the
// same from the top to the bottom, and `zoom` cuts further into the picture (1 = the frame is just filled, 3 = three times closer),
// which is what a video that is already vertical needs.
export interface Shot {
  id: string;
  at: number; // seconds on the timeline where the cut starts
  x: number; // 0..1
  y?: number; // 0..1, not set: 0.5
  zoom?: number; // 1..MAX_ZOOM, not set: 1
  who?: string; // the id of the person who speaks in this cut (the position follows the person), if one was chosen
}

export const MAX_ZOOM = 3;
export interface Pos {
  x: number;
  y: number;
  zoom: number;
}
export const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(1, Number.isFinite(z) ? z : 1));
export const posOf = (s: Shot): Pos => ({ x: clampX(s.x), y: clampX(s.y ?? 0.5), zoom: clampZoom(s.zoom ?? 1) });
// A cut kept by the browser, made safe.
export const cleanShot = (s: Shot): Shot => ({ ...s, ...posOf(s) });

export const MIN_SHOT = 0.3; // the shortest a cut can be
export const GLIDE = 0.4; // seconds a smooth move from one position to the next takes

export const VERTICAL = { width: 1080, height: 1920 };
export const clampX = (x: number) => Math.min(1, Math.max(0, Number.isFinite(x) ? x : 0.5));

export const startShots = (id: string): Shot[] => [{ id, at: 0, x: 0.5 }];

// The cut under time t (the last one that has started).
export function shotIndexAt(shots: Shot[], t: number): number {
  let i = 0;
  for (let k = 0; k < shots.length; k++) if (shots[k]!.at <= t + 1e-6) i = k;
  return i;
}

// Where the cut ends: the start of the next one, or the end of the video.
export const shotEnd = (shots: Shot[], i: number, duration: number) => shots[i + 1]?.at ?? duration;

// The position shown at time t. With `glide`, the first GLIDE seconds of a cut move smoothly from the position before it.
export function positionAt(shots: Shot[], t: number, glide = false): Pos {
  const i = shotIndexAt(shots, t);
  const s = shots[i];
  if (!s) return { x: 0.5, y: 0.5, zoom: 1 };
  const now = posOf(s);
  const before = shots[i - 1];
  if (glide && before && t - s.at < GLIDE) {
    const b = posOf(before);
    const k = Math.min(1, Math.max(0, (t - s.at) / GLIDE));
    const e = k * k * (3 - 2 * k); // ease in and out
    return { x: b.x + (now.x - b.x) * e, y: b.y + (now.y - b.y) * e, zoom: b.zoom + (now.zoom - b.zoom) * e };
  }
  return now;
}

// A new cut at time t, with the position (and zoom) of the cut it splits. Null when it would leave a cut shorter than MIN_SHOT.
export function cutAt(shots: Shot[], t: number, duration: number, newId: () => string): Shot[] | null {
  const i = shotIndexAt(shots, t);
  const s = shots[i]!;
  if (t - s.at < MIN_SHOT || shotEnd(shots, i, duration) - t < MIN_SHOT) return null;
  return [...shots.slice(0, i + 1), { ...s, id: newId(), at: t }, ...shots.slice(i + 1)];
}

// Change the position (any of x, y, zoom) of the cut under time t.
export const setPosition = (shots: Shot[], t: number, patch: Partial<Pos>): Shot[] => {
  const i = shotIndexAt(shots, t);
  return shots.map((s, k) => {
    if (k !== i) return s;
    const p = { ...posOf(s), ...patch };
    return { ...s, x: clampX(p.x), y: clampX(p.y), zoom: clampZoom(p.zoom) };
  });
};

// Remove a cut (not the first one): the cut before it goes on until the next one.
export const removeCut = (shots: Shot[], id: string): Shot[] => (shots[0]?.id === id ? shots : shots.filter((s) => s.id !== id));

// Move the start of a cut (not the first one), keeping every cut at least MIN_SHOT long.
export function moveCut(shots: Shot[], id: string, at: number, duration: number): Shot[] {
  const i = shots.findIndex((s) => s.id === id);
  if (i < 1) return shots;
  const lo = shots[i - 1]!.at + MIN_SHOT;
  const hi = (shots[i + 1]?.at ?? duration) - MIN_SHOT;
  if (hi < lo) return shots;
  return shots.map((s, k) => (k === i ? { ...s, at: Math.min(hi, Math.max(lo, at)) } : s));
}

// Cuts that start after the video ends (it was made shorter) are dropped.
export const fitShots = (shots: Shot[], duration: number): Shot[] => (duration > 0 ? shots.filter((s, i) => i === 0 || s.at < duration - MIN_SHOT) : shots);

// How much of a picture's width and height shows in the frame, 0..1 each (1: all of it, nothing to choose on that side).
export function windowShare(frameW: number, frameH: number, picW: number, picH: number, zoom = 1): { w: number; h: number } {
  if (!picW || !picH) return { w: 1, h: 1 };
  const s = Math.max(frameW / picW, frameH / picH) * zoom; // the picture's scale in the frame
  return { w: Math.min(1, frameW / (picW * s)), h: Math.min(1, frameH / (picH * s)) };
}

// A short name of a position, for the timeline.
export function positionName(x: number, names: { left: string; centre: string; right: string }): string {
  if (x <= 0.02) return names.left;
  if (x >= 0.98) return names.right;
  if (Math.abs(x - 0.5) <= 0.02) return names.centre;
  return `${Math.round(x * 100)} %`;
}

// ---- "Who speaks when": people with a framing each; every part after the first belongs to a person ----
// Five ready-made positions, from the left edge to the right edge of the picture.
export const POSITIONS = [0, 0.25, 0.5, 0.75, 1] as const;

// A person in the picture, with their own framing (position, height and zoom), used in every part where they speak, and a
// colour (0..MAX_PEOPLE-1) for the timeline and the buttons.
export interface Speaker {
  id: string;
  name: string;
  x: number;
  y?: number;
  zoom?: number;
  c?: number;
}

export const MAX_PEOPLE = 5; // five ready-made places: never more people than that

// The parts with each person's framing put in: what is shown and exported. A part with nobody (only the first one can be) keeps
// its own framing.
export const framed = (shots: Shot[], speakers: Speaker[]): Shot[] =>
  shots.map((s) => {
    const p = s.who ? speakers.find((q) => q.id === s.who) : undefined;
    return p ? { ...s, x: clampX(p.x), y: clampX(p.y ?? 0.5), zoom: clampZoom(p.zoom ?? 1) } : s;
  });

// Tidy the parts: only the first part may have nobody (a later one goes on as the part before it), and two parts in a row with
// the same person become one.
export function tidy(shots: Shot[]): Shot[] {
  const out: Shot[] = shots.slice(0, 1);
  for (const s of shots.slice(1)) if (s.who !== undefined && s.who !== out[out.length - 1]!.who) out.push(s);
  return out.length === shots.length ? shots : out;
}

// Pressing a person's name at time t: from t on, this person speaks.
// "same": they already speak here. "took": the part under t had nobody, or t is at its very start: it becomes theirs.
// "new": a new part starts at t. "near": too close to the next change or the end (nothing changed).
export function speakAt(shots: Shot[], t: number, who: string, duration: number, newId: () => string): { shots: Shot[]; result: "same" | "took" | "new" | "near" } {
  const i = shotIndexAt(shots, t);
  const s = shots[i]!;
  if (s.who === who) return { shots, result: "same" };
  if (!s.who || t - s.at < MIN_SHOT) return { shots: tidy(shots.map((q, k) => (k === i ? { ...q, who } : q))), result: "took" };
  const next = cutAt(shots, t, duration, newId);
  if (!next) return { shots, result: "near" };
  return { shots: tidy(next.map((q, k) => (k === i + 1 ? { ...q, who } : q))), result: "new" };
}

// Give a part to another person (the part stays where it is in time).
export const givePart = (shots: Shot[], id: string, who: string): Shot[] => tidy(shots.map((q) => (q.id === id ? { ...q, who } : q)));

// A person is removed: their parts go on as the part before. When the first part was theirs, it goes to the next person (or nobody).
export function dropPerson(shots: Shot[], id: string): Shot[] {
  const s = shots.map((q) => (q.who === id ? { ...q, who: undefined } : q));
  if (!s[0]!.who) {
    const next = s.find((q) => q.who);
    if (next) s[0] = { ...s[0]!, who: next.who };
  }
  return tidy(s);
}

// A place for a new person: one of the five that nobody has yet, as far as possible from the picture shown now.
export function freePlace(speakers: Speaker[], currentX: number): number {
  // a place is taken when a person stands on it or near it (moved a little by hand, they may block two places)
  const free = POSITIONS.filter((p) => !speakers.some((q) => Math.abs(clampX(q.x) - p) < 0.2));
  const list = free.length ? free : [...POSITIONS];
  return list.reduce((best, p) => (Math.abs(p - currentX) > Math.abs(best - currentX) + 1e-9 ? p : best), list[0]!);
}

// The lowest colour nobody has.
export const freeColour = (speakers: Speaker[]): number => [...Array(MAX_PEOPLE).keys()].find((c) => !speakers.some((q) => q.c === c)) ?? speakers.length % MAX_PEOPLE;

// Work saved before people had their own framing: each person takes the framing and colour of their first part, then the parts
// are tidied.
export function migrate(shots: Shot[], speakers: Speaker[]): { shots: Shot[]; speakers: Speaker[] } {
  const ss: Speaker[] = [];
  for (const p of speakers) {
    if (ss.length >= MAX_PEOPLE) break;
    const first = shots.find((q) => q.who === p.id);
    const f = p.zoom === undefined && first ? posOf(first) : null;
    ss.push({ ...p, ...(f ? { x: f.x, y: f.y, zoom: f.zoom } : {}), c: p.c ?? freeColour(ss) });
  }
  const ids = new Set(ss.map((p) => p.id));
  const sh = shots.map((q) => (q.who && !ids.has(q.who) ? { ...q, who: undefined } : q));
  return { shots: sh.length ? tidy(sh) : sh, speakers: ss };
}

// "1:05", "0:12.5", "1:02:03" or plain seconds ("75"): seconds, or null when it is not a time.
export function parseTime(s: string): number | null {
  const m = /^(?:(\d+):)?(\d+):(\d{1,2}(?:[.,]\d+)?)$|^(\d+(?:[.,]\d+)?)$/.exec(s.trim());
  if (!m) return null;
  if (m[4] !== undefined) return Number(m[4].replace(",", "."));
  const sec = Number(m[3]!.replace(",", "."));
  if (sec >= 60) return null;
  return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + sec;
}
