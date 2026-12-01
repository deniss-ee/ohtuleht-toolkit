// Video editor (docs/VIDEO-EDITOR-PLAN.md, step 2): several clips one after another on one timeline.
// A clip is a piece of a video file: from `in` to `out` seconds of that file. Clips play in the order of the list.
// Between two clips there is always a short crossfade (FADE seconds): the next clip starts that much before the previous one
// ends, and the picture and the sound fade from one to the other. Two pieces of the same file that were one piece before a split
// (the first ends where the second starts) join without a fade: the footage simply goes on.
import type { VideoInfo } from "@/lib/subs";

export interface Clip {
  id: string;
  file: File;
  url: string; // object URL of the file, for the preview
  info: VideoInfo; // of the whole file
  in: number; // seconds in the file where the clip starts
  out: number; // seconds in the file where it ends
}

export const FADE = 0.3; // seconds of crossfade between two clips
export const MIN_CLIP = 0.5; // the shortest a clip can be trimmed to

export const clipLen = (c: Clip) => c.out - c.in;

// Whether two clips in a row are one piece of footage cut in two (then there is no fade at the join).
const continuous = (a: Clip, b: Clip) => a.file === b.file && Math.abs(a.out - b.in) < 0.001;

// The overlap at the join after clip i (0 for the last clip and for a continuous cut).
export function fadeAfter(clips: Clip[], i: number): number {
  const a = clips[i];
  const b = clips[i + 1];
  if (!a || !b || continuous(a, b)) return 0;
  return Math.min(FADE, clipLen(a) / 2, clipLen(b) / 2);
}

// Where each clip starts on the timeline, in seconds.
export function clipStarts(clips: Clip[]): number[] {
  const out: number[] = [];
  let t = 0;
  clips.forEach((c, i) => {
    out.push(t);
    t += clipLen(c) - fadeAfter(clips, i);
  });
  return out;
}

export function totalDuration(clips: Clip[]): number {
  if (!clips.length) return 0;
  const starts = clipStarts(clips);
  return starts[starts.length - 1]! + clipLen(clips[clips.length - 1]!);
}

// What is on screen at time t: one clip, or two during a crossfade. `src` is the time in the clip's file;
// `mix` is how much of it shows (the incoming clip of a crossfade goes from 0 to 1; the outgoing one stays at 1 under it,
// and its sound goes from 1 to 0).
export interface Active {
  clip: Clip;
  index: number;
  src: number;
  mix: number; // picture: alpha to draw it with
  volume: number; // sound: 0..1
}

export function activeAt(clips: Clip[], t: number): Active[] {
  const starts = clipStarts(clips);
  const out: Active[] = [];
  clips.forEach((c, i) => {
    const s = starts[i]!;
    const e = s + clipLen(c);
    if (t < s - 1e-6 || t >= e) return;
    const fadeIn = i > 0 ? fadeAfter(clips, i - 1) : 0;
    const fadeOut = fadeAfter(clips, i);
    const into = fadeIn > 0 ? Math.min(1, (t - s) / fadeIn) : 1;
    const leaving = fadeOut > 0 ? Math.min(1, (e - t) / fadeOut) : 1;
    out.push({ clip: c, index: i, src: c.in + (t - s), mix: into, volume: Math.min(into, leaving) });
  });
  // The last one in the list is drawn on top (it is the one fading in).
  return out.slice(-2);
}

// The clip under the playhead (the later one during a crossfade), and the time in its file.
export function clipAt(clips: Clip[], t: number): Active | null {
  const a = activeAt(clips, Math.min(t, Math.max(0, totalDuration(clips) - 1e-3)));
  return a[a.length - 1] ?? null;
}

// Split the clip under t in two at that moment. Returns the new list, or null when t is too near an end.
export function splitClip(clips: Clip[], t: number, newId: () => string): Clip[] | null {
  const a = clipAt(clips, t);
  if (!a) return null;
  const { clip, index, src } = a;
  if (src - clip.in < MIN_CLIP || clip.out - src < MIN_CLIP) return null;
  const first = { ...clip, out: src };
  const second = { ...clip, id: newId(), in: src };
  return [...clips.slice(0, index), first, second, ...clips.slice(index + 1)];
}

// Draw a frame scaled to cover the whole w x h box (cut off at the sides or the top and bottom, never stretched).
export function drawCover(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, img: CanvasImageSource, iw: number, ih: number, w: number, h: number) {
  if (!iw || !ih) return;
  const s = Math.max(w / iw, h / ih);
  const dw = iw * s;
  const dh = ih * s;
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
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
