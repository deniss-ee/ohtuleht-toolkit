// Video subtitles: the subtitle cards, their timing and animation, and SRT files.
// One drawing function (drawSubs) is used by the live preview and by the export, so what you see is what you get.
// The look is the Figma design "Õhtuleht - Brand hub", frame "subs-1" (1080x1920): a red title bar, a white text box,
// a dark name chip and a grey role chip, Fira Sans Condensed; the Õ watermark at the top right. Sizes below are for a
// 1080 px short side and scale with the video.

export interface Cue {
  id: string;
  start: number; // seconds
  end: number;
  title: string; // red bar (optional)
  text: string; // white box: what is said
  name: string; // dark chip (optional)
  role: string; // grey chip next to the name (optional)
  // Its own place, dragged on the video: the card's left edge and bottom edge as a share of the video's width and height.
  // Not set: its anchor (or the look's anchor).
  x?: number;
  y?: number;
  anchor?: Anchor; // its own place in the safe zone, from the alignment buttons; not set: the look's anchor
  track?: number; // its row on the timeline (0 at the top); set by placeTracks, changed by dragging the block up or down
  width?: number; // its own width of the title bar and the text box, in design pixels (1080 px short side); not set: as wide as the safe zone allows (952)
}

export type Motion = "rise" | "fade" | "none";
// The nine places of the alignment buttons (as in Illustrator): t/m/b = top, middle, bottom; l/c/r = left, centre, right.
export type Anchor = "tl" | "tc" | "tr" | "ml" | "mc" | "mr" | "bl" | "bc" | "br";
export const ANCHORS: Anchor[] = ["tl", "tc", "tr", "ml", "mc", "mr", "bl", "bc", "br"];

export interface SubsLook {
  motion: Motion;
  anchor: Anchor; // where a subtitle goes unless it has its own place
  watermark: boolean;
}

export const DEFAULT_LOOK: SubsLook = { motion: "rise", anchor: "bl", watermark: true };

// A look kept by an older version had "place": lower part or middle.
export function migrateLook(look: Partial<SubsLook> & { place?: string }): SubsLook {
  const { place, ...rest } = look;
  return { ...DEFAULT_LOOK, ...rest, anchor: rest.anchor ?? (place === "middle" ? "ml" : "bl") };
}

export const MIN_WIDTH = 320; // the narrowest a card can be made, design pixels

// Design values (1080 px short side)
const D = {
  left: 64, // the safe zone: 64 px from the left and right edges
  safeHeight: 1350, // and 1350 px high, in the middle of the picture (285 px from the top and the bottom of a 1920 px video)
  maxWidth: 952,
  titleSize: 60, // Fira Sans Condensed Bold, line 1.25, padding 32
  textSize: 48, // Medium, line 1.5, padding 32 x 48
  chipSize: 48, // Medium, line 1.25, padding 32
  gapToChips: 48,
  bottom: 260, // from the bottom of a portrait video to the bottom of the card (Figma: chips end at 1660 of 1920)
  watermark: 112,
};
const COLORS = { red: "#f50000", white: "#ffffff", ink: "#2a2a2d", name: "#2a2a2d", role: "#545459" };
export const SUB_FONT = '"Fira Sans Condensed", "Arial Narrow", sans-serif';

// Animation from the Figma motion: each part rises 32 px and fades in over 500 ms, one after another 250 ms apart.
const IN_MS = 500;
const STAGGER_MS = 250;
const OUT_MS = 250;

export const newId = () => Math.random().toString(36).slice(2, 10);

export function newCue(start: number, end: number, text = ""): Cue {
  return { id: newId(), start, end, title: "", text, name: "", role: "" };
}

export const sortCues = (cues: Cue[]) => [...cues].sort((a, b) => a.start - b.start);

// ---- easing (the two curves of the Figma animation) ----
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sy = (t: number) => ((ay * t + by) * t + cy) * t;
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const e = sx(t) - x;
      const d = dx(t);
      if (Math.abs(e) < 1e-5 || Math.abs(d) < 1e-6) break;
      t -= e / d;
    }
    return sy(Math.min(1, Math.max(0, t)));
  };
}
const easeFade = bezier(0.5, 0, 0.5, 1);
const easeRise = bezier(0.45, 1.45, 0.8, 1); // overshoots a little, like the design

// ---- layout ----
export interface Block {
  kind: "title" | "text" | "name" | "role";
  lines: string[];
  x: number;
  y: number; // top
  w: number;
  h: number;
  size: number;
  lineHeight: number;
  padX: number;
  padY: number;
  bg: string;
  color: string;
  weight: number;
}

function wrap(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = [];
  for (const para of text.split(/\n/)) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > max) {
        out.push(line);
        line = word;
      } else line = next;
    }
    out.push(line);
  }
  return out.filter((l, _i, all) => l || all.length === 1);
}

// The safe zone: where subtitles may go (owner, 2026-12-02): 64 px in from the left and right, 1350 px high in the middle.
// On a landscape video it is 64 px in from every edge.
export function safeZone(w: number, h: number) {
  const k = Math.min(w, h) / 1080;
  const x = D.left * k;
  const sw = w - 2 * x;
  const sh = Math.min(D.safeHeight * k, h - 2 * x);
  return { x, y: (h - sh) / 2, w: sw, h: sh };
}

// How wide the title bar and the text box of a card are, in video pixels.
export function cardWidth(cue: Cue, w: number, h: number) {
  const k = Math.min(w, h) / 1080;
  const z = safeZone(w, h);
  const full = Math.min(z.w, D.maxWidth * k);
  return cue.width !== undefined ? Math.min(full, Math.max(MIN_WIDTH * k, cue.width * k)) : full;
}

// The parts of one card, placed for a video of width w and height h.
function layout(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, cue: Cue, w: number, h: number, look: SubsLook): Block[] {
  const k = Math.min(w, h) / 1080;
  const z = safeZone(w, h);
  const cardW = cardWidth(cue, w, h);
  const make = (kind: Block["kind"], text: string, size: number, lh: number, padX: number, padY: number, bg: string, color: string, weight: number, fill: boolean, limit = cardW): Block | null => {
    if (!text.trim()) return null;
    ctx.font = `${weight} ${size * k}px ${SUB_FONT}`;
    const lines = wrap(ctx, text.trim(), limit - 2 * padX * k);
    const textW = Math.max(...lines.map((l) => ctx.measureText(l).width));
    const cap = size * k * 0.7; // cap height of Fira Sans Condensed: the design trims the text box to it
    const hgt = (lines.length - 1) * size * lh * k + cap + 2 * padY * k;
    return { kind, lines, x: 0, y: 0, w: fill ? limit : Math.min(limit, textW + 2 * padX * k), h: hgt, size: size * k, lineHeight: size * lh * k, padX: padX * k, padY: padY * k, bg, color, weight };
  };
  // The title bar and the text box fill the card's width (952 px by default, or the width the person set); the chips fit their text.
  const title = make("title", cue.title, D.titleSize, 1.25, 32, 32, COLORS.red, COLORS.white, 700, true);
  const text = make("text", cue.text, D.textSize, 1.5, 32, 48, COLORS.white, COLORS.ink, 500, true);
  const name = make("name", cue.name, D.chipSize, 1.25, 32, 32, COLORS.name, COLORS.white, 500, false, cardW * 0.6);
  const role = make("role", cue.role, D.chipSize, 1.25, 32, 32, COLORS.role, COLORS.white, 500, false, cardW * 0.6);
  // Stack from the top: title, text, gap, chips.
  let y = 0;
  if (title) { title.y = y; y += title.h; }
  if (text) { text.y = y; y += text.h; }
  const chips = [name, role].filter((b): b is Block => !!b);
  if (chips.length) {
    if (text || title) y += D.gapToChips * k;
    for (const c of chips) c.y = y;
    y += Math.max(...chips.map((c) => c.h));
  }
  const cardH = y;
  const boxes = title || text;
  const chipsW = chips.reduce((n, c) => n + c.w, 0);
  const wide = boxes ? cardW : chipsW; // a card of only chips is as wide as the chips
  // Where the card goes: dragged by hand (left and bottom edge), or one of the nine places in the safe zone.
  const anchor = cue.anchor ?? look.anchor;
  const hz = anchor[1] as "l" | "c" | "r";
  let left: number;
  let top: number;
  if (cue.x !== undefined && cue.y !== undefined) {
    left = cue.x * w;
    top = cue.y * h - cardH;
  } else {
    left = hz === "l" ? z.x : hz === "c" ? z.x + (z.w - wide) / 2 : z.x + z.w - wide;
    top = anchor[0] === "t" ? z.y : anchor[0] === "m" ? z.y + (z.h - cardH) / 2 : z.y + z.h - cardH;
  }
  for (const b of [title, text]) if (b) b.x = left;
  // The chips line up with the card's side: left, centre or right (a dragged card keeps them on the left).
  const dragged = cue.x !== undefined;
  let cx = dragged || hz === "l" ? left : hz === "c" ? left + (wide - chipsW) / 2 : left + wide - chipsW;
  for (const c of chips) { c.x = cx; cx += c.w; }
  for (const b of [title, text, name, role]) if (b) b.y += top;
  return [title, text, name, role].filter((b): b is Block => !!b);
}

// The parts of a card at rest, in video pixels: which part a click on the video hit (to edit its text there).
export function cueBlocks(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, cue: Cue, w: number, h: number, look: SubsLook): Block[] {
  return layout(ctx, cue, w, h, look);
}

// When a card is fully in (its animation over): the moment to show it while its text is edited on the video.
export const restTime = (cue: Cue) => Math.min(cue.end - 0.05, cue.start + (IN_MS + 3 * STAGGER_MS) / 1000);

// The box around a card at rest, in video pixels (null when the subtitle has nothing to show).
export function cueBounds(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, cue: Cue, w: number, h: number, look: SubsLook) {
  const blocks = layout(ctx, cue, w, h, look);
  if (!blocks.length) return null;
  const x = Math.min(...blocks.map((b) => b.x));
  const y = Math.min(...blocks.map((b) => b.y));
  const r = Math.max(...blocks.map((b) => b.x + b.w));
  const bot = Math.max(...blocks.map((b) => b.y + b.h));
  return { x, y, w: r - x, h: bot - y };
}

// ---- drawing ----
let mark: HTMLImageElement | null = null;
export function setWatermark(img: HTMLImageElement) {
  mark = img;
}

export function drawSubs(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, w: number, h: number, time: number, cues: Cue[], look: SubsLook) {
  const k = Math.min(w, h) / 1080;
  if (look.watermark && mark && mark.complete) {
    const s = D.watermark * k;
    // Portrait: top right, 285 px down (Figma "watermark"); landscape: bottom right (Figma "watermark-landscape").
    const x = w - (h > w ? 64 : 128) * k - s;
    const y = h > w ? 285 * k : h - 128 * k - s;
    ctx.drawImage(mark, x, y, s, s);
  }
  for (const cue of cues) {
    if (time < cue.start || time >= cue.end) continue;
    const blocks = layout(ctx, cue, w, h, look);
    const local = (time - cue.start) * 1000;
    const left = (cue.end - time) * 1000;
    const out = look.motion === "none" ? 1 : Math.min(1, left / OUT_MS);
    blocks.forEach((b, i) => {
      let alpha = 1;
      let dy = 0;
      if (look.motion !== "none") {
        const p = Math.min(1, Math.max(0, (local - i * STAGGER_MS) / IN_MS));
        alpha = easeFade(p);
        if (look.motion === "rise") dy = 32 * k * (1 - easeRise(p));
      }
      alpha *= Math.max(0, out);
      if (alpha <= 0) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = b.bg;
      ctx.fillRect(b.x, b.y + dy, b.w, b.h);
      ctx.fillStyle = b.color;
      ctx.font = `${b.weight} ${b.size}px ${SUB_FONT}`;
      ctx.textBaseline = "alphabetic";
      const cap = b.size * 0.7;
      b.lines.forEach((line, li) => ctx.fillText(line, b.x + b.padX, b.y + dy + b.padY + cap + li * b.lineHeight));
      ctx.restore();
    });
  }
}

// ---- time and SRT ----
export function formatTime(s: number, withMs = false): string {
  const m = Math.floor(s / 60);
  const sec = s - m * 60;
  return withMs ? `${m}:${sec.toFixed(1).padStart(4, "0")}` : `${m}:${String(Math.floor(sec)).padStart(2, "0")}`;
}

const srtTime = (s: number) => {
  const ms = Math.round(s * 1000);
  const pad = (n: number, l = 2) => String(n).padStart(l, "0");
  return `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)},${pad(ms % 1000, 3)}`;
};

// SRT for platforms that take subtitles as a separate file: the title, the text and "name, role" as lines of one subtitle.
export function toSrt(cues: Cue[]): string {
  return sortCues(cues)
    .map((c, i) => {
      const who = [c.name, c.role].filter((s) => s.trim()).join(", ");
      const lines = [c.title, c.text, who].map((s) => s.trim()).filter(Boolean);
      return `${i + 1}\n${srtTime(c.start)} --> ${srtTime(c.end)}\n${lines.join("\n")}\n`;
    })
    .join("\n");
}

export function fromSrt(text: string): Cue[] {
  const cues: Cue[] = [];
  const toS = (t: string) => {
    const m = /(\d+):(\d+):(\d+)[,.](\d+)/.exec(t);
    return m ? +m[1]! * 3600 + +m[2]! * 60 + +m[3]! + +m[4]! / 1000 : NaN;
  };
  for (const block of text.replace(/\r/g, "").split(/\n\s*\n/)) {
    const lines = block.split("\n").filter((l) => l.trim());
    const i = lines.findIndex((l) => l.includes("-->"));
    if (i < 0) continue;
    const [a, b] = lines[i]!.split("-->");
    const start = toS(a ?? ""), end = toS(b ?? "");
    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) continue;
    cues.push(newCue(start, end, lines.slice(i + 1).join("\n").replace(/<[^>]+>/g, "")));
  }
  return sortCues(cues);
}

// ---- export settings (the export itself is lib/subsExport.ts, loaded only when needed) ----
export interface ExportQuality {
  id: "small" | "better";
  videoBitrate: number; // bit/s
}
export const QUALITIES: ExportQuality[] = [
  { id: "small", videoBitrate: 2_250_000 }, // HandBrake "OL": 2250 kbit/s
  { id: "better", videoBitrate: 4_000_000 },
];
const MAX_SHORT_SIDE = 1080;

export interface VideoInfo {
  width: number; // as shown (rotation applied)
  height: number;
  duration: number;
  audio: string | null; // codec of the sound, null when there is none
}

// The size of the result: as it is, or smaller so the short side is at most 1080 px (even numbers, as encoders want).
export function outputSize(w: number, h: number) {
  const k = Math.min(1, MAX_SHORT_SIDE / Math.min(w, h));
  const even = (n: number) => Math.max(2, Math.round((n * k) / 2) * 2);
  return { width: even(w), height: even(h) };
}

// ---- examples ----
// Every kind of card the design allows, spread over the video and in different places, to see and copy what works.
export function exampleCues(duration: number): Cue[] {
  const kinds: Omit<Cue, "id" | "start" | "end">[] = [
    { title: "Kahtlased valikud", text: "Olles teinud terve oma karjääri küsitletavaid valikuid, otsustas endine ajakirjanik juuksurisse minna.", name: "Küsitletav Kristofer", role: "Ettevõtja" },
    { title: "", text: "Me ei osanud arvata, et see nii kiiresti juhtub.", name: "Mari Maasikas", role: "" },
    { title: "", text: "Ainult tekst: lühike lause, mida inimene ütleb.", name: "", role: "" },
    { title: "Täna Tallinnas", text: "", name: "", role: "", anchor: "tl", width: 520 },
    { title: "", text: "Nimi ja amet ilma pealkirjata, kaart on keskel.", name: "Jaan Tamm", role: "Arst", anchor: "mc", width: 760 },
    { title: "Pealkiri ja tekst", text: "Ilma nimeta: kui räägib toimetaja või kõlab taustatekst.", name: "", role: "" },
  ];
  // At least 2.5 s each (a full card takes 1.25 s to come in): a short video gets the first, most useful kinds; a longer one all six.
  const n = Math.max(1, Math.min(kinds.length, Math.floor(duration / 2.5)));
  const slot = duration / n;
  return kinds.slice(0, n).map((k, i) => ({ ...k, id: newId(), start: +(i * slot + 0.1).toFixed(2), end: +Math.min(duration, (i + 1) * slot - 0.1).toFixed(2) }));
}

// ---- timeline layers ----
// Every subtitle lives on one row (layer) of the timeline and stays there: it changes row only when it is dragged up or down.
// A subtitle without a row (new, from an SRT or an older version) gets the first row that is free for its whole time.
export function placeTracks(cues: Cue[]): Cue[] {
  if (cues.every((c) => c.track !== undefined)) return cues;
  const placed = cues.filter((c) => c.track !== undefined);
  const out = cues.map((c) => ({ ...c }));
  for (const c of sortCues(out)) {
    if (c.track !== undefined) continue;
    let t = 0;
    while (placed.some((p) => p.track === t && p.start < c.end - 1e-6 && c.start < p.end - 1e-6)) t++;
    c.track = t;
    placed.push(c);
  }
  return out;
}

// How many rows hold subtitles (at least one).
export const trackCount = (cues: Cue[]) => Math.max(0, ...cues.map((c) => c.track ?? 0)) + 1;

// Whether a subtitle fits on a row for the given time without covering another one.
export const trackFree = (cues: Cue[], id: string, track: number, start: number, end: number) =>
  !cues.some((c) => c.id !== id && (c.track ?? 0) === track && c.start < end - 1e-6 && start < c.end - 1e-6);
