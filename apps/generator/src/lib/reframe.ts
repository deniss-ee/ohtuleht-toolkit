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

// ---- "Who speaks when": people with a place each; a cut can belong to a person ----
// Five ready-made positions, from the left edge to the right edge of the picture.
export const POSITIONS = [0, 0.25, 0.5, 0.75, 1] as const;

// A person in the picture, with the place they stand in (one of the five positions).
export interface Speaker {
  id: string;
  name: string;
  x: number;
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
