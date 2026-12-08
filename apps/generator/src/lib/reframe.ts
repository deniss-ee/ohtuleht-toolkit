// Video editor: the vertical reframe. A horizontal video (1920x1080) becomes a vertical one (1080x1920): the picture fills the
// height and is cut at the sides. Which part of the width shows is chosen per "cut": the video is divided into cuts, each starts at
// its own time and keeps its position until the next cut starts (for example, one speaker on the left until 12 s, the other
// on the right after). The first cut always starts at 0.
// A position is a number from 0 (the left edge of the picture shows) through 0.5 (the middle) to 1 (the right edge).
export interface Shot {
  id: string;
  at: number; // seconds on the timeline where the cut starts
  x: number; // 0..1
}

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
export function positionAt(shots: Shot[], t: number, glide = false): number {
  const i = shotIndexAt(shots, t);
  const s = shots[i];
  if (!s) return 0.5;
  const before = shots[i - 1];
  if (glide && before && t - s.at < GLIDE) {
    const k = Math.min(1, Math.max(0, (t - s.at) / GLIDE));
    const e = k * k * (3 - 2 * k); // ease in and out
    return before.x + (s.x - before.x) * e;
  }
  return s.x;
}

// A new cut at time t, with the position of the cut it splits. Null when it would leave a cut shorter than MIN_SHOT.
export function cutAt(shots: Shot[], t: number, duration: number, newId: () => string): Shot[] | null {
  const i = shotIndexAt(shots, t);
  const s = shots[i]!;
  if (t - s.at < MIN_SHOT || shotEnd(shots, i, duration) - t < MIN_SHOT) return null;
  return [...shots.slice(0, i + 1), { id: newId(), at: t, x: s.x }, ...shots.slice(i + 1)];
}

// Put the cut under time t at position x.
export const setPosition = (shots: Shot[], t: number, x: number): Shot[] => {
  const i = shotIndexAt(shots, t);
  return shots.map((s, k) => (k === i ? { ...s, x: clampX(x) } : s));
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

// How much of a picture's width shows in the frame, 0..1 (1: all of it, nothing to choose).
export function visibleShare(frameW: number, frameH: number, picW: number, picH: number): number {
  if (!picW || !picH) return 1;
  return Math.min(1, frameW / frameH / (picW / picH));
}

// A short name of a position, for the timeline.
export function positionName(x: number, names: { left: string; centre: string; right: string }): string {
  if (x <= 0.02) return names.left;
  if (x >= 0.98) return names.right;
  if (Math.abs(x - 0.5) <= 0.02) return names.centre;
  return `${Math.round(x * 100)} %`;
}
