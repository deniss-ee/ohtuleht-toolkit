// Video editor (docs/VIDEO-EDITOR-PLAN.md, step 2): video clips on one row of the timeline, as in Premiere or After Effects.
// A clip is a piece of a video file (from `in` to `out` seconds of the file) placed at its own time on the timeline (`at`).
// Clips can stand apart (the gap is black), touch, or overlap. Every clip fades in and out at its edges (FADE seconds): from and
// to black where nothing is under it; where two clips overlap, the later one dissolves over the earlier one (a crossfade), and
// the earlier one keeps its picture until it ends. There is no fade at the very start of the video, nor where two pieces of one
// cut video meet (the footage simply goes on).
import type { VideoInfo } from "@/lib/subs";

export interface Clip {
  id: string;
  file: File;
  url: string; // object URL of the file, for the preview
  info: VideoInfo; // of the whole file
  in: number; // seconds in the file where the clip starts
  out: number; // seconds in the file where it ends
  at: number; // seconds on the timeline where the clip starts
}

export const FADE = 0.3; // seconds of fade at a clip's edge (and of the crossfade when two clips overlap that much)
export const MIN_CLIP = 0.5; // the shortest a clip can be trimmed to

export const clipLen = (c: Clip) => c.out - c.in;
export const clipEnd = (c: Clip) => c.at + clipLen(c);
const near = (a: number, b: number) => Math.abs(a - b) < 0.002;

// Two pieces of one video that were one piece before a cut, still side by side: no fade between them.
const continues = (a: Clip, b: Clip) => a.file === b.file && near(a.out, b.in) && near(clipEnd(a), b.at);

export function totalDuration(clips: Clip[]): number {
  return clips.reduce((m, c) => Math.max(m, clipEnd(c)), 0);
}

// Where a new clip goes when added: after the last one, overlapping it by the crossfade.
export function appendAt(clips: Clip[]): number {
  const end = totalDuration(clips);
  return clips.length ? Math.max(0, end - FADE) : 0;
}

// The fades of one clip, in seconds (0 = none): how long it takes to come in, and to go out (picture and sound apart:
// under a later clip that dissolves over it, the picture stays until the end while the sound fades with the crossfade).
export function fadesOf(clips: Clip[], c: Clip) {
  const len = clipLen(c);
  const max = Math.min(FADE, len / 2);
  const joinedBefore = clips.some((p) => p !== c && continues(p, c));
  const joinedAfter = clips.some((n) => n !== c && continues(c, n));
  const fadeIn = c.at < 0.002 || joinedBefore ? 0 : max;
  const soundOut = joinedAfter ? 0 : max;
  // A later clip that starts before this one ends covers its end: it dissolves over it, so this picture does not fade.
  const covered = clips.some((n) => n !== c && n.at > c.at + 1e-6 && n.at < clipEnd(c) - 1e-6 && clipEnd(n) >= clipEnd(c) - 1e-6);
  return { fadeIn, pictureOut: joinedAfter || covered ? 0 : max, soundOut };
}

// What is on screen at time t: one clip, or two where they overlap (the later one on top). `src` is the time in the clip's
// file, `mix` the picture's opacity, `volume` the sound's.
export interface Active {
  clip: Clip;
  src: number;
  mix: number;
  volume: number;
}

export function activeAt(clips: Clip[], t: number): Active[] {
  const on = clips.filter((c) => t >= c.at - 1e-6 && t < clipEnd(c)).sort((a, b) => a.at - b.at);
  return on.slice(-2).map((c) => {
    const f = fadesOf(clips, c);
    const into = f.fadeIn > 0 ? Math.min(1, (t - c.at) / f.fadeIn) : 1;
    const left = clipEnd(c) - t;
    const pOut = f.pictureOut > 0 ? Math.min(1, left / f.pictureOut) : 1;
    const sOut = f.soundOut > 0 ? Math.min(1, left / f.soundOut) : 1;
    return { clip: c, src: c.in + (t - c.at), mix: Math.max(0, Math.min(into, pOut)), volume: Math.max(0, Math.min(into, sOut)) };
  });
}

// The clip on top at time t, and the time in its file.
export function clipAt(clips: Clip[], t: number): Active | null {
  const a = activeAt(clips, t);
  return a[a.length - 1] ?? null;
}

// Cut the clip on top at t in two (the second piece gets a new id). Returns the new list, or null when t is too near an end.
export function splitClip(clips: Clip[], t: number, newId: () => string): Clip[] | null {
  const a = clipAt(clips, t);
  if (!a) return null;
  const { clip, src } = a;
  if (src - clip.in < MIN_CLIP || clip.out - src < MIN_CLIP) return null;
  const first = { ...clip, out: src };
  const second = { ...clip, id: newId(), in: src, at: clip.at + (src - clip.in) };
  const i = clips.indexOf(clip);
  return [...clips.slice(0, i), first, second, ...clips.slice(i + 1)];
}

// Draw a frame scaled to cover the whole w x h box (cut off at the sides or the top and bottom, never stretched).
// `px` and `py` say which part shows when something is cut off: 0 the left edge (the top), 0.5 the middle, 1 the right edge (the
// bottom); `zoom` cuts further in (1 = just covers the box). These are for the vertical reframe.
export function drawCover(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, img: CanvasImageSource, iw: number, ih: number, w: number, h: number, px = 0.5, py = 0.5, zoom = 1) {
  if (!iw || !ih) return;
  const s = Math.max(w / iw, h / ih) * zoom;
  const dw = iw * s;
  const dh = ih * s;
  ctx.drawImage(img, (w - dw) * px, (h - dh) * py, dw, dh);
}

// The sound of all clips as one row of peaks over the whole timeline (for the timeline's wave), from each file's own peaks.
export function joinPeaks(clips: Clip[], peakOf: (c: Clip) => Float32Array | undefined, n = 4000): Float32Array | null {
  const total = totalDuration(clips);
  if (!total) return null;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = clipAt(clips, (i / n) * total);
    const p = a && peakOf(a.clip);
    if (!a || !p || !a.clip.info.duration) continue;
    out[i] = p[Math.min(p.length - 1, Math.floor((a.src / a.clip.info.duration) * p.length))] ?? 0;
  }
  return out;
}
