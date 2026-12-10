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
  // Its own place (dragged on the video, or centred): the card's left edge and bottom edge as a share of the video's width and height.
  // Not set: the usual place, the bottom left corner of the safe zone.
  x?: number;
  y?: number;
  width?: number; // its own width of the title bar and the text box, in design pixels (1080 px short side); not set: 640
  // "caption": a plain subtitle (what people say, white on a dark box at the bottom, only `text` is used); not set: a design card.
  kind?: "caption";
  // Made by "Who speaks when" (a name card): made again, not duplicated, the next time the list is applied.
  auto?: boolean;
  who?: string; // the person a name card is about
  cut?: number; // where their first part started when the card was last placed (seconds)
}

export const isCaption = (c: Cue) => c.kind === "caption";

// A card with any one part filled in is a card: a name alone is enough (a person's name tag).
export const cardHasText = (c: Cue) => [c.title, c.text, c.name, c.role].some((s) => s.trim() !== "");

// What a card says, in one line (its label on the timeline): the text, else the title, else "name, role".
export const cueLabel = (c: Cue) => c.text.trim() || c.title.trim() || [c.name, c.role].map((s) => s.trim()).filter(Boolean).join(", ");

export type Motion = "rise" | "fade" | "none";

export interface SubsLook {
  motion: Motion;
  watermark: boolean;
  // Worked out, not chosen: the video has plain subtitles, so the cards' usual place moves up above them (see captionRoom).
  captions?: boolean;
}

export const DEFAULT_LOOK: SubsLook = { motion: "rise", watermark: true };

// A look kept by an older version can have "place" or "anchor": the place is now per subtitle.
export function migrateLook(look: Partial<SubsLook> & { place?: string; anchor?: string }): SubsLook {
  return { motion: look.motion ?? DEFAULT_LOOK.motion, watermark: look.watermark ?? DEFAULT_LOOK.watermark };
}

// The look for drawing a set of subtitles: knows whether there are plain subtitles among them.
export function lookFor(look: SubsLook, cues: Cue[]): SubsLook {
  const captions = cues.some(isCaption);
  return look.captions === captions ? look : { ...look, captions };
}

export const MIN_WIDTH = 320; // the narrowest a card can be made, design pixels
// The usual width of the title bar and the text box: about two thirds of the safe zone (952 x 2/3 = 635), rounded to 640,
// a number of the 8 and 16 px grid. A card can be made wider, up to the whole safe zone (952), or narrower.
export const DEFAULT_WIDTH = 640;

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

export function newCaption(start: number, end: number, text = ""): Cue {
  return { ...newCue(start, end, text), kind: "caption" };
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
  center?: boolean; // lines centred (a caption)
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
  return Math.min(full, Math.max(MIN_WIDTH * k, (cue.width ?? DEFAULT_WIDTH) * k));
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
  const name = make("name", cue.name, D.chipSize, 1.25, 32, 32, COLORS.name, COLORS.white, 500, false, cardW);
  const role = make("role", cue.role, D.chipSize, 1.25, 32, 32, COLORS.role, COLORS.white, 500, false, cardW);
  // Stack from the top: title, text, gap, chips.
  let y = 0;
  if (title) { title.y = y; y += title.h; }
  if (text) { text.y = y; y += text.h; }
  const chips = [name, role].filter((b): b is Block => !!b);
  if (chips.length) {
    if (text || title) y += D.gapToChips * k;
    // Name and role side by side; when they do not fit in the card's width together, the role goes under the name.
    const stacked = !!name && !!role && name.w + role.w > cardW + 0.5;
    if (name) name.y = y;
    if (role) role.y = stacked && name ? y + name.h : y;
    y += stacked && name && role ? name.h + role.h : Math.max(...chips.map((c) => c.h));
  }
  const cardH = y;
  // Where the card goes: its own place (left and bottom edge), or the usual place, the bottom left corner of the safe zone.
  // The card grows upwards from its bottom edge as its text gets longer.
  // The card's width on screen: the title bar and text box, or the chips when it has only those.
  const wide = Math.max(title || text ? cardW : 0, ...[name, role].filter((b): b is Block => !!b).map((b) => b.w + (name && role && b === role && role.y === name.y ? name.w : 0)));
  // A card never leaves the safe zone (owner, 2026-12-02): near the top it grows downwards, near the bottom upwards.
  const fitX = (x: number) => Math.min(Math.max(x, z.x), Math.max(z.x, z.x + z.w - wide));
  const fitY = (y0: number) => Math.min(Math.max(y0, z.y), Math.max(z.y, z.y + z.h - cardH));
  const left = fitX(cue.x !== undefined ? cue.x * w : z.x);
  // With plain subtitles in the video, the usual place is above the room of a two-line subtitle, so the two never overlap.
  const top = fitY((cue.y !== undefined ? cue.y * h : z.y + z.h - (look.captions ? captionRoom(k) : 0)) - cardH);
  for (const b of [title, text]) if (b) b.x = left;
  // The chips start at the card's left edge.
  if (name) name.x = left;
  if (role) role.x = name && role.y === name.y ? left + name.w : left;
  for (const b of [title, text, name, role]) if (b) b.y += top;
  return [title, text, name, role].filter((b): b is Block => !!b);
}

// The parts of a card at rest, in video pixels: which part a click on the video hit (to edit its text there).
export function cueBlocks(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, cue: Cue, w: number, h: number, look: SubsLook): Block[] {
  if (isCaption(cue)) return [captionBlock(ctx, cue, w, h)].filter((b): b is Block => !!b);
  return layout(ctx, cue, w, h, look);
}

// Where the caret of a part being edited on the video goes: after the `index`-th character of that part's text, in the wrapped
// lines the canvas draws (spaces and line breaks count as one between words, as the drawing joins them).
export function caretAt(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, cue: Cue, w: number, h: number, look: SubsLook, field: Block["kind"], index: number) {
  const b = cueBlocks(ctx, cue, w, h, look).find((p) => p.kind === field);
  if (!b) return null;
  const before = cue[field].slice(0, index).replace(/^\s+/, "").replace(/\s+/g, " ");
  let rem = before.length;
  let li = 0;
  while (li < b.lines.length - 1 && rem > b.lines[li]!.length) {
    rem -= b.lines[li]!.length + 1;
    li++;
  }
  const line = b.lines[li] ?? "";
  ctx.font = `${b.weight} ${b.size}px ${SUB_FONT}`;
  const lineW = ctx.measureText(line).width;
  const x0 = b.center ? b.x + (b.w - lineW) / 2 : b.x + b.padX;
  const x = x0 + ctx.measureText(line.slice(0, Math.max(0, Math.min(line.length, rem)))).width;
  const cap = b.size * 0.7;
  const baseline = b.y + b.padY + cap + li * b.lineHeight;
  return { x, y: baseline - b.size * 0.85, h: b.size * 1.05, color: b.color };
}

// When a card is fully in (its animation over): the moment to show it while its text is edited on the video.
export const restTime = (cue: Cue) => Math.min(cue.end - 0.05, cue.start + (IN_MS + 3 * STAGGER_MS) / 1000);

// ---- captions (plain subtitles) ----
// The height kept free for a two-line subtitle at the bottom of the safe zone, plus a gap, in video pixels.
function captionRoom(k: number) {
  return (CAP.size * CAP.lineHeight + CAP.size * 0.7 + 2 * CAP.padY + 32) * k;
}

// A placeholder look until there is a Figma design (owner, 2026-12-02): white Fira Sans Condensed SemiBold 56 px on a black box
// at 70 %, the lines centred, the box centred at the bottom of the safe zone. It fades in and out in 150 ms.
const CAP = { size: 56, lineHeight: 1.3, padX: 28, padY: 22, radius: 10, bg: "rgba(0,0,0,0.7)", fadeMs: 150 };

function captionBlock(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, cue: Cue, w: number, h: number): Block | null {
  if (!cue.text.trim()) return null;
  const k = Math.min(w, h) / 1080;
  const z = safeZone(w, h);
  const size = CAP.size * k;
  ctx.font = `600 ${size}px ${SUB_FONT}`;
  const lines = wrap(ctx, cue.text.trim(), z.w - 2 * CAP.padX * k);
  const textW = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const bw = Math.min(z.w, textW + 2 * CAP.padX * k);
  const lh = size * CAP.lineHeight;
  const bh = (lines.length - 1) * lh + size * 0.7 + 2 * CAP.padY * k;
  return { kind: "text", center: true, lines, x: z.x + (z.w - bw) / 2, y: z.y + z.h - bh, w: bw, h: bh, size, lineHeight: lh, padX: CAP.padX * k, padY: CAP.padY * k, bg: CAP.bg, color: "#ffffff", weight: 600 };
}

function drawCaption(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, cue: Cue, w: number, h: number, time: number) {
  const b = captionBlock(ctx, cue, w, h);
  if (!b) return;
  const k = Math.min(w, h) / 1080;
  const alpha = Math.min(1, ((time - cue.start) * 1000) / CAP.fadeMs, ((cue.end - time) * 1000) / CAP.fadeMs);
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = b.bg;
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, CAP.radius * k);
  ctx.fill();
  ctx.fillStyle = b.color;
  ctx.font = `${b.weight} ${b.size}px ${SUB_FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  b.lines.forEach((line, i) => ctx.fillText(line, b.x + b.w / 2, b.y + b.padY + b.size * 0.7 + i * b.lineHeight));
  ctx.restore();
}

// The box around a card at rest, in video pixels (null when the subtitle has nothing to show).
export function cueBounds(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, cue: Cue, w: number, h: number, look: SubsLook) {
  const blocks = isCaption(cue) ? [captionBlock(ctx, cue, w, h)].filter((b): b is Block => !!b) : layout(ctx, cue, w, h, look);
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

// `skip`: a subtitle not to draw (the one being edited right on the video in the preview: its text box is drawn instead).
export function drawSubs(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, w: number, h: number, time: number, cues: Cue[], look: SubsLook, skip?: string) {
  const k = Math.min(w, h) / 1080;
  if (look.watermark && mark && mark.complete) {
    const s = D.watermark * k;
    // Portrait: the top right corner of the safe zone (Figma "watermark": 64 px from the right, 285 px down in a 1080x1920 video;
    // a taller phone video has its safe zone lower, and the mark goes with it). Landscape: bottom right (Figma "watermark-landscape").
    const z = safeZone(w, h);
    const x = h > w ? z.x + z.w - s : w - 128 * k - s;
    const y = h > w ? z.y : h - 128 * k - s;
    ctx.drawImage(mark, x, y, s, s);
  }
  look = lookFor(look, cues);
  for (const cue of cues) {
    if (time < cue.start || time >= cue.end || cue.id === skip) continue;
    if (isCaption(cue)) {
      drawCaption(ctx, cue, w, h, time);
      continue;
    }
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
// SRT out: the plain subtitles when there are any (that is what an SRT is for), otherwise the text of the cards.
export function toSrt(all: Cue[]): string {
  const filled = all.filter(cardHasText);
  const cues = filled.some(isCaption) ? filled.filter(isCaption) : filled;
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
    cues.push(newCaption(start, end, lines.slice(i + 1).join("\n").replace(/<[^>]+>/g, "")));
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
    { title: "Täna Tallinnas", text: "", name: "", role: "", x: 64 / 1080, y: 0.26, width: 448 },
    { title: "", text: "Nimi ja amet ilma pealkirjata, kaart on keskel.", name: "Jaan Tamm", role: "Arst", x: 220 / 1080, y: 0.62 },
    { title: "Pealkiri ja tekst", text: "Ilma nimeta: kui räägib toimetaja või kõlab taustatekst.", name: "", role: "" },
  ];
  // At least 2.5 s each (a full card takes 1.25 s to come in): a short video gets the first, most useful kinds; a longer one all six.
  const n = Math.max(1, Math.min(kinds.length, Math.floor(duration / 2.5)));
  const slot = duration / n;
  const cards = kinds.slice(0, n).map((k, i) => ({ ...k, id: newId(), start: +(i * slot + 0.1).toFixed(2), end: +Math.min(duration, (i + 1) * slot - 0.1).toFixed(2) }));
  // Plain subtitles, one after another, as they would follow speech.
  const said = ["Tere! Täna räägime sellest, mis juhtus.", "See oli täiesti ootamatu.", "Aga lõpuks läks kõik hästi."];
  const step = duration / said.length;
  const captions = said.map((text, i) => newCaption(+(i * step + 0.2).toFixed(2), +Math.min(duration, (i + 1) * step - 0.1).toFixed(2), text));
  return [...captions, ...cards];
}
