// Video editor: the timeline (clips, who speaks, subtitles, cards and the playhead).
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { Users, Film, Captions, Minus, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { videoSubs as t } from "@/content";
import { cueLabel, isCaption, formatTime, type Cue } from "@/lib/subs";
import { fadesOf, clipEnd, clipLen, FADE, MIN_CLIP, type Clip } from "@/lib/clips";
import { type Speaker, moveCut, posOf, shotEnd, shotIndexAt, VERTICAL, windowShare, type Shot } from "@/lib/reframe";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { personColour, personDot, TimeInput } from "@/components/video/People";
import { IconButton, KeysButton } from "@/components/video/Parts";

// The timeline: thin rows (a block is 22 px high, 4 px apart): the clips, the plain subtitles, then one row per card. It keeps
// one height (seven rows show: the clips, the subtitles and five cards); with more cards the rows scroll inside it, so the
// video above never gets smaller.
const LANE_H = 26;
const HEAD_H = 62; // time marks and the sound wave, always in view
const ROWS_SHOWN = 7;

// The timeline: time marks, the sound wave (where people speak), the subtitles as blocks and the playhead.
// Click to jump, double-click an empty place to add a subtitle there, drag a block to move it, drag its ends to make it longer or shorter.
export function Timeline({ clips, onClips, shots, speakers, onShots, onPartPerson, onPartStart, onPartRemove, duration, time, cues, selected, peaks, onSeek, onSelect, onChange, onDragStart, onAdd }: { clips: Clip[]; onClips: (cs: Clip[]) => void; shots: Shot[] | null; speakers: Speaker[]; onShots: (s: Shot[]) => void; onPartPerson: (id: string, who: string) => void; onPartStart: (id: string, text: string) => boolean; onPartRemove: (id: string) => void; duration: number; time: number; cues: Cue[]; selected: string | null; peaks: Float32Array | null; onSeek: (s: number) => void; onSelect: (id: string) => void; onChange: (id: string, p: Partial<Cue>) => void; onDragStart: () => void; onAdd: (at: number) => void }) {
  // Row 0: the clips; row 1: the plain subtitles; then one row per card, in the order they were made.
  const cardIds = cues.filter((c) => !isCaption(c)).map((c) => c.id);
  // With the vertical reframe there is a row for the cuts right under the clips.
  const extra = shots ? 1 : 0;
  const windowOf = (sh: Shot) => (clips[0] ? windowShare(VERTICAL.width, VERTICAL.height, clips[0].info.width, clips[0].info.height, posOf(sh).zoom) : { w: 1, h: 1 }); // how much of the picture the window shows

  const rowOf = (c: Cue | Clip) => ("file" in c ? 0 : isCaption(c) ? 1 + extra : 2 + extra + cardIds.indexOf(c.id));
  const rows = 2 + extra + cardIds.length;
  const clipsLive = useRef(clips);
  clipsLive.current = clips;
  const shotsLive = useRef(shots);
  shotsLive.current = shots;

  const box = useRef<HTMLDivElement>(null);
  const waveRef = useRef<HTMLCanvasElement>(null);
  const [boxW, setBoxW] = useState(800);
  const [zoom, setZoom] = useState(1);
  const [openPart, setOpenPart] = useState<string | null>(null); // the part whose menu is open
  // A press on a part (without a drag) opens its menu when the pointer is let go. Not a click: the press moves the playhead under
  // the pointer, so the release lands on the playhead, not on the part.
  const openOnRelease = (e: RPointerEvent, id: string) => {
    const x0 = e.clientX;
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointerup", up);
      if (Math.abs(ev.clientX - x0) < 4) setOpenPart(id);
    };
    window.addEventListener("pointerup", up);
  };
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBoxW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      setZoom((z) => Math.min(12, Math.max(1, z * (e.deltaY < 0 ? 1.15 : 1 / 1.15))));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);
  // The timeline's length, like an editing program's: it grows when the video or a subtitle goes further, and stays when clips get
  // shorter (so nothing jumps while trimming); the fit button (the %) sets it to the video again.
  const end = Math.max(duration, ...cues.map((c) => c.end));
  const [span, setSpan] = useState(end);
  useEffect(() => setSpan((s) => Math.max(s, end)), [end]);
  const fit = () => {
    setSpan(end);
    setZoom(1);
  };
  const pps = span > 0 ? ((boxW - 2) * zoom) / span : 1; // pixels per second
  const width = Math.max(boxW - 2, span * pps);
  const step = [0.5, 1, 2, 5, 10, 15, 30, 60].find((s) => s * pps >= 70) ?? 120;

  // The sound wave
  useEffect(() => {
    const c = waveRef.current;
    if (!c) return;
    c.width = Math.min(16000, Math.round(width));
    c.height = 36;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, c.width, c.height);
    if (!peaks) return;
    ctx.fillStyle = getComputedStyle(c).color;
    for (let x = 0; x < c.width; x++) {
      const v = peaks[Math.floor((x / c.width) * peaks.length)] ?? 0;
      const hgt = Math.max(1, v * 32);
      ctx.fillRect(x, 18 - hgt / 2, 1, hgt);
    }
  }, [peaks, width]);

  // Keep the playhead in view while playing.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const x = time * pps;
    if (x < el.scrollLeft || x > el.scrollLeft + el.clientWidth - 40) el.scrollLeft = Math.max(0, x - 80);
  }, [time, pps]);

  const at = (clientX: number) => {
    const el = box.current!;
    return Math.min(duration, Math.max(0, (clientX - el.getBoundingClientRect().left + el.scrollLeft) / pps));
  };
  // Press and drag on the time marks, the sound or the playhead: the video follows (scrub).
  const scrub = (e: RPointerEvent) => {
    e.preventDefault();
    onSeek(at(e.clientX));
    const move = (ev: PointerEvent) => onSeek(at(ev.clientX));
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  // Dragging a block or one of its ends.
  const drag = (e: RPointerEvent, cue: Cue, mode: "move" | "start" | "end") => {
    e.stopPropagation();
    e.preventDefault();
    onSelect(cue.id);
    let moved = false;
    const x0 = e.clientX;
    const { start, end } = cue;
    const len = end - start;
    // Plain subtitles share one row: a block stops at the subtitles before and after it.
    const mates = isCaption(cue) ? cues.filter((c) => c.id !== cue.id && isCaption(c)) : [];
    const from = Math.max(0, ...mates.filter((c) => c.end <= start + 1e-6).map((c) => c.end));
    const to = Math.min(duration, ...mates.filter((c) => c.start >= end - 1e-6).map((c) => c.start));
    // Edges snap to the playhead and to the other subtitles when they come within 8 px.
    const marks = [0, duration, time, ...cues.filter((c) => c.id !== cue.id).flatMap((c) => [c.start, c.end])];
    const snap = (v: number) => {
      const m = marks.find((x) => Math.abs(x - v) * pps < 8);
      return m ?? v;
    };
    const move = (ev: PointerEvent) => {
      const d = (ev.clientX - x0) / pps;
      if (!moved) {
        if (Math.abs(ev.clientX - x0) < 3) return;
        moved = true;
        onDragStart();
      }
      if (mode === "move") {
        let s = start + d;
        const sStart = snap(s);
        const sEnd = snap(s + len);
        if (sStart !== s) s = sStart;
        else if (sEnd !== s + len) s = sEnd - len;
        s = Math.min(Math.max(from, s), to - len);
        onChange(cue.id, { start: s, end: s + len });
      } else if (mode === "start") onChange(cue.id, { start: Math.min(Math.max(from, snap(start + d)), end - 0.3) });
      else onChange(cue.id, { end: Math.max(Math.min(to, snap(end + d)), start + 0.3) });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  // The left edge of a cut: drag to move where the cut starts (it snaps to the playhead and to the edges of the subtitles, so a cut
  // can be put exactly where a speaker starts talking).
  const dragShot = (e: RPointerEvent, id: string) => {
    e.stopPropagation();
    e.preventDefault();
    const s0 = shotsLive.current?.find((s) => s.id === id);
    if (!s0) return;
    let moved = false;
    const x0 = e.clientX;
    const marks = [time, ...cues.flatMap((c) => [c.start, c.end])];
    const snap = (v: number) => marks.find((m) => Math.abs(m - v) * pps < 8) ?? v;
    const move = (ev: PointerEvent) => {
      if (!moved) {
        if (Math.abs(ev.clientX - x0) < 3) return;
        moved = true;
        onDragStart();
      }
      if (shotsLive.current) onShots(moveCut(shotsLive.current, id, snap(s0.at + (ev.clientX - x0) / pps), duration));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  // A clip, as in an editing program: drag it to move it in time (gaps and overlaps are fine: where it overlaps another clip,
  // it dissolves over it); drag its left edge to cut from its start (the right edge stays), its right edge to cut from its end.
  // Edges snap to the playhead, to the start, to the other clips' edges and to the place that gives a crossfade.
  const dragClip = (e: RPointerEvent, clip: Clip, mode: "move" | "start" | "end") => {
    e.stopPropagation();
    e.preventDefault();
    onSelect(clip.id);
    let moved = false;
    const x0 = e.clientX;
    const { in: in0, out: out0, at: at0 } = clip;
    const len = out0 - in0;
    const others = clipsLive.current.filter((c) => c.id !== clip.id);
    // Two ways to join another clip, and the snaps are only these (and the start of the video): edge to edge (a fade through
    // black) or overlapping by the crossfade (seamless). A clip never overlaps another by more than the crossfade.
    const marks = [0, ...others.flatMap((c) => [c.at, clipEnd(c), clipEnd(c) - FADE, c.at + FADE])];
    const snap = (v: number) => marks.find((m) => Math.abs(m - v) * pps < 8) ?? v;
    const overlap = (a: number, l: number, o: Clip) => Math.min(a + l, clipEnd(o)) - Math.max(a, o.at);
    const fits = (a: number, l: number) => a >= -1e-6 && others.every((o) => overlap(a, l, o) <= FADE + 1e-6);
    // The free place nearest to where the pointer wants it: there, or next to a clip (crossfade on either side), or edge to edge.
    const place = (want: number) => {
      if (fits(want, len)) return want;
      const spots = [0, ...others.flatMap((o) => [clipEnd(o) - FADE, o.at - len + FADE, clipEnd(o), o.at - len])].filter((a) => fits(a, len));
      return spots.reduce((best, a) => (Math.abs(a - want) < Math.abs(best - want) ? a : best), spots[0] ?? at0);
    };
    const move = (ev: PointerEvent) => {
      const d = (ev.clientX - x0) / pps;
      if (!moved) {
        if (Math.abs(ev.clientX - x0) < 3) return;
        moved = true;
        onDragStart();
      }
      const set = (p: Partial<Clip>) => onClips(clipsLive.current.map((q) => (q.id === clip.id ? { ...q, ...p } : q)));
      if (mode === "move") {
        let at = at0 + d;
        const a1 = snap(at);
        const a2 = snap(at + len);
        if (a1 !== at) at = a1;
        else if (a2 !== at + len) at = a2 - len;
        set({ at: place(Math.max(0, at)) });
      } else if (mode === "start") {
        // The new start on the timeline; the file is cut by as much (never before its beginning), the right edge stays.
        const end = at0 + len;
        // Not further back than the crossfade with the clip before it.
        const before = Math.max(0, ...others.filter((o) => o.at < at0).map((o) => clipEnd(o) - FADE));
        const at = Math.min(Math.max(snap(at0 + d), at0 - in0, before), end - MIN_CLIP);
        set({ at, in: in0 + (at - at0) });
      } else {
        // Not further on than the crossfade with the clip after it.
        const after = Math.min(Infinity, ...others.filter((o) => o.at > at0).map((o) => o.at + FADE));
        const end = Math.max(Math.min(snap(at0 + len + d), at0 + (clip.info.duration - in0), after), at0 + MIN_CLIP);
        set({ out: in0 + (end - at0) });
      }
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  // The chosen subtitle's row scrolls into view.
  useEffect(() => {
    const el = box.current;
    const sel = cues.find((c) => c.id === selected) ?? clips.find((c) => c.id === selected);
    if (!el || !sel) return;
    const i = rowOf(sel);
    const top = HEAD_H + i * LANE_H;
    if (top < el.scrollTop + HEAD_H) el.scrollTop = top - HEAD_H;
    else if (top + LANE_H > el.scrollTop + el.clientHeight) el.scrollTop = top + LANE_H - el.clientHeight + 4;
  }, [selected, cues]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="rounded-2xl bg-card px-3 pt-1.5 pb-3">
      <div className="mb-1 flex items-center gap-1">
        <span className="px-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">{t.timeline}</span>
        {/* the keys, in the free space of the header, so they need no line of their own */}
        <KeysButton />
        <span className="flex-1" />
        <IconButton label={t.zoomOut} why={t.zoomOutWhy} disabled={zoom <= 1} onClick={() => setZoom((z) => Math.max(1, z / 1.5))}><Minus className="size-4" /></IconButton>
        <button type="button" title={t.zoomFit} onClick={fit} className="min-w-12 rounded-full px-2 py-1 text-center font-mono text-xs text-muted-foreground tabular-nums hover:bg-foreground/10 hover:text-foreground">
          {Math.round(zoom * 100)}%
        </button>
        <IconButton label={t.zoomIn} why={t.zoomInWhy} disabled={zoom >= 12} onClick={() => setZoom((z) => Math.min(12, z * 1.5))}><Plus className="size-4" /></IconButton>
      </div>
      <div ref={box} className="ol-scroll relative overflow-auto rounded-xl bg-foreground/[0.03]" style={{ height: HEAD_H + ROWS_SHOWN * LANE_H + 6 }}>
        <div className="relative select-none touch-none" style={{ width, height: Math.max(HEAD_H + ROWS_SHOWN * LANE_H + 6, HEAD_H + rows * LANE_H + 6) }} onPointerDown={(e) => { if (e.button === 0) scrub(e); }} onDoubleClick={(e) => onAdd(at(e.clientX))}>
          {/* time marks and sound: they stay in view while the rows scroll */}
          <div className="sticky top-0 z-[5] h-[60px] bg-card">
          <div className="absolute inset-x-0 top-0 h-5">
            {Array.from({ length: Math.floor(span / step) + 1 }, (_, i) => i * step).filter((s) => s * pps <= width - 34).map((s) => (
              <span key={s} className="absolute top-0 h-full border-l border-foreground/10 pl-1 font-mono text-[10px] leading-5 text-muted-foreground" style={{ left: s * pps }}>
                {formatTime(s)}
              </span>
            ))}
          </div>
          {/* sound */}
          <canvas ref={waveRef} className="pointer-events-none absolute top-6 left-0 h-9 text-foreground/20" style={{ width }} />
          </div>
          {/* row 0: the plain subtitles (named in the row); then one row per card */}
          {Array.from({ length: rows }, (_, i) => (
            <div key={`row-${i}`} className="pointer-events-none absolute inset-x-0 flex h-[22px] items-center rounded-md bg-foreground/[0.03] px-2 text-[10px] font-semibold tracking-wider text-muted-foreground/60 uppercase" style={{ top: HEAD_H + i * LANE_H }}>
              {i === 0 ? <><Film className="mr-1 size-3" aria-hidden />{t.videoRow}</> : shots && i === 1 ? <><Users className="mr-1 size-3" aria-hidden />{t.whoRow}</> : i === 1 + extra ? <><Captions className="mr-1 size-3" aria-hidden />{t.captionsRow}</> : ""}
            </div>
          ))}
          {/* who speaks: each part in its person's colour; press one for its menu (person, start, remove the change) */}
          {shots?.map((s, i) => {
            const len = Math.max(0, shotEnd(shots, i, duration) - s.at);
            const p = speakers.find((q) => q.id === s.who);
            const here = i === shotIndexAt(shots, time);
            const before = speakers.find((q) => q.id === shots[i - 1]?.who);
            return (
              <Popover key={s.id} open={openPart === s.id} onOpenChange={(o) => setOpenPart(o ? s.id : null)}>
                <PopoverAnchor asChild>
                  <div
                    role="button"
                    tabIndex={0}
                    title={t.shotHint}
                    aria-label={`${p ? p.name.trim() || t.personShort : t.nobody} ${formatTime(s.at, true)}`}
                    onDoubleClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => { onSelect(s.id); openOnRelease(e, s.id); }}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); setOpenPart(s.id); } }}
                    className={`absolute flex h-[22px] cursor-pointer items-center overflow-hidden rounded-md px-2 text-[11px] font-medium ${here || selected === s.id ? "ring-2 ring-foreground ring-inset" : ""} ${p ? personColour(p.c) : "bg-card text-muted-foreground ring-1 ring-foreground/25 ring-inset"}`}
                    style={{ top: HEAD_H + LANE_H, left: s.at * pps, width: Math.max(8, len * pps - 1) }}
                  >
                    <span className="pointer-events-none truncate">{p ? p.name.trim() || t.personShort : t.nobody}</span>
                    {/* a tiny picture of the frame: the light box is the window that shows */}
                    <span aria-hidden className="pointer-events-none relative ml-auto h-2.5 w-9 shrink-0 rounded-[3px] bg-black/35">
                      <span className="absolute rounded-[3px] bg-white" style={{ width: `${windowOf(s).w * 100}%`, height: `${windowOf(s).h * 100}%`, left: `${posOf(s).x * (1 - windowOf(s).w) * 100}%`, top: `${posOf(s).y * (1 - windowOf(s).h) * 100}%` }} />
                    </span>
                    {i > 0 && <span onPointerDown={(e) => dragShot(e, s.id)} onClick={(e) => e.stopPropagation()} className="absolute inset-y-0 left-0 w-2 cursor-ew-resize bg-white/0 hover:bg-white/40" />}
                  </div>
                </PopoverAnchor>
                <PopoverContent align="start" className="w-72" onOpenAutoFocus={(e) => e.preventDefault()} onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
                  <p className="text-xs font-medium text-muted-foreground">{t.partWho}</p>
                  {speakers.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {speakers.map((q) => (
                        <button key={q.id} type="button" aria-pressed={s.who === q.id} onClick={() => { onPartPerson(s.id, q.id); setOpenPart(null); }} className={`flex h-8 max-w-full items-center gap-1.5 rounded-full border-2 px-3 text-sm font-medium focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none ${s.who === q.id ? `${personColour(q.c)} border-foreground` : "border-transparent bg-foreground/[0.06] hover:bg-foreground/10"}`}>
                          {s.who !== q.id && <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${personDot(q.c)}`} />}
                          <span className="truncate">{q.name.trim() || t.personShort}</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">{t.noPeopleHint}</p>
                  )}
                  {i > 0 ? (
                    <>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        {t.partStart}
                        <TimeInput label={t.partStart} value={formatTime(s.at, true)} onCommit={(text) => onPartStart(s.id, text)} />
                      </div>
                      <Button variant="outline" size="sm" className="justify-start gap-1.5" onClick={() => { onPartRemove(s.id); setOpenPart(null); }}><Trash2 className="size-4" /> {t.partRemove(before ? before.name.trim() || t.personShort : t.nobody)}</Button>
                    </>
                  ) : (
                    <p className="text-xs text-muted-foreground">{t.partRemoveFirst}</p>
                  )}
                </PopoverContent>
              </Popover>
            );
          })}
          {/* the clips, each at its own time (the later one on top where they overlap); a faint wedge shows a fade */}
          {[...clips].sort((p, q) => p.at - q.at).map((c) => (
            <div
              key={c.id}
              role="button"
              tabIndex={0}
              aria-label={c.file.name}
              title={`${c.file.name} · ${t.clipHint}`}
              onPointerDown={(e) => dragClip(e, c, "move")}
              onDoubleClick={(e) => e.stopPropagation()}
              className={`absolute flex h-[22px] cursor-grab items-center gap-1 overflow-hidden rounded-md px-2 text-[11px] font-medium ring-1 ring-card active:cursor-grabbing ${selected === c.id ? "bg-primary text-primary-foreground" : "bg-ink-800 text-white hover:bg-ink-700 dark:bg-ink-700 dark:hover:bg-ink-600"}`}
              style={{ top: HEAD_H, left: c.at * pps, width: Math.max(8, clipLen(c) * pps), zIndex: selected === c.id ? 3 : undefined }}
            >
              <Film className="pointer-events-none size-3 shrink-0" />
              {fadesOf(clips, c).fadeIn > 0 && <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r from-black/45 to-transparent" style={{ width: fadesOf(clips, c).fadeIn * pps }} />}
              {fadesOf(clips, c).pictureOut > 0 && <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 bg-gradient-to-l from-black/45 to-transparent" style={{ width: fadesOf(clips, c).pictureOut * pps }} />}
              <span className="pointer-events-none truncate">{c.file.name}</span>
              <span onPointerDown={(e) => dragClip(e, c, "start")} className="absolute inset-y-0 left-0 w-2 cursor-ew-resize bg-white/0 hover:bg-white/30" />
              <span onPointerDown={(e) => dragClip(e, c, "end")} className="absolute inset-y-0 right-0 w-2 cursor-ew-resize bg-white/0 hover:bg-white/30" />
            </div>
          ))}
          {cues.map((c) => (
            <div
              key={c.id}
              role="button"
              tabIndex={0}
              aria-label={`${formatTime(c.start, true)} ${cueLabel(c)}`}
              onPointerDown={(e) => drag(e, c, "move")}
              onDoubleClick={(e) => e.stopPropagation()}
              className={`absolute flex h-[22px] cursor-grab items-center overflow-hidden rounded-md px-2 text-[11px] font-medium active:cursor-grabbing ${selected === c.id ? "bg-primary text-primary-foreground" : isCaption(c) ? "bg-foreground/70 text-background hover:bg-foreground/80" : "bg-foreground/15 text-foreground hover:bg-foreground/20"}`}
              style={{ top: HEAD_H + rowOf(c) * LANE_H, left: c.start * pps, width: Math.max(8, (c.end - c.start) * pps) }}
            >
              <span className="pointer-events-none truncate">{cueLabel(c) || (isCaption(c) ? t.untitledCaption : t.untitled)}</span>
              <span onPointerDown={(e) => drag(e, c, "start")} className="absolute inset-y-0 left-0 w-2 cursor-ew-resize bg-white/0 hover:bg-white/30" />
              <span onPointerDown={(e) => drag(e, c, "end")} className="absolute inset-y-0 right-0 w-2 cursor-ew-resize bg-white/0 hover:bg-white/30" />
            </div>
          ))}
          {/* after the end of the video: shaded (a subtitle there is not in the video) */}
          {span > duration + 0.01 && (
            <div className="pointer-events-none absolute inset-y-0 z-[4] border-l border-foreground/20" style={{ left: duration * pps, right: 0, backgroundImage: "repeating-linear-gradient(135deg, color-mix(in oklab, var(--foreground) 7%, transparent) 0 6px, transparent 6px 12px)" }} title={t.afterEnd} />
          )}
          {/* playhead */}
          {/* only the head (over the time marks and the sound) takes the pointer: a part, subtitle or clip under the line stays pressable */}
          <div className="pointer-events-none absolute inset-y-0 z-[6] -ml-2 w-4" style={{ left: time * pps }}>
            <span className="absolute inset-y-0 left-[7px] w-0.5 bg-primary" />
            <span className="pointer-events-auto absolute inset-x-0 top-0 cursor-ew-resize" style={{ height: HEAD_H - 2 }} onPointerDown={(e) => { e.stopPropagation(); scrub(e); }} title={t.playhead} />
            <span className="absolute top-1 left-[1px] h-4 w-3.5 rounded-[3px] bg-primary shadow-panel" />
          </div>
        </div>
      </div>
    </div>
  );
}

