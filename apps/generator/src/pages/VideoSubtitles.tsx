import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { Captions, ChevronDown, ChevronUp, Download, FileText, FileUp, Loader2, Pause, Play, Plus, Settings2, Trash2, Video } from "lucide-react";
import { toast } from "sonner";
import { Section, SwitchRow } from "@/components/editor/FormParts";
import { Choice } from "@/components/editor/Fields";
import { DOTS_STYLE } from "@/components/editor/SettingsTabs";
import { ToolShell, type ToolProblem } from "@/components/editor/ToolShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ui, videoSubs as t } from "@/content";
import { formatSize } from "@/lib/format";
import { DEFAULT_LOOK, drawSubs, formatTime, fromSrt, newCue, outputSize, QUALITIES, setWatermark, SUB_FONT, sortCues, toSrt, type Cue, type ExportQuality, type SubsLook, type VideoInfo } from "@/lib/subs";

// The video library (about 140 KB) loads when a video is chosen, not with the page.
const exporter = () => import("@/lib/subsExport");
import { download } from "@/lib/zip";
import markUrl from "@/assets/subs-watermark.svg";

// Tool: subtitles on a short video (docs/VIDEO-SUBTITLES.md). The subtitle list on the left, the video with the live subtitles in the
// middle, the look and the export on the right, the timeline across the bottom. Everything happens in the browser.
export function VideoSubtitles({ onBack }: { onBack: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [info, setInfo] = useState<VideoInfo | null>(null);
  const [cues, setCues] = useState<Cue[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [look, setLook] = useState<SubsLook>(DEFAULT_LOOK);
  const [quality, setQuality] = useState<ExportQuality>(QUALITIES[0]!);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState<number | null>(null); // export running: 0..1
  const [peaks, setPeaks] = useState<Float32Array | null>(null);
  const [fontsReady, setFontsReady] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const srtInput = useRef<HTMLInputElement>(null);
  const cancelRef = useRef<{ cancel?: () => Promise<void> }>({});

  // The fonts and the Õ mark must be there before the first subtitle is drawn.
  useEffect(() => {
    const img = new Image();
    img.src = markUrl;
    setWatermark(img);
    void Promise.all([document.fonts.load(`700 60px ${SUB_FONT}`), document.fonts.load(`500 48px ${SUB_FONT}`)]).then(() => setFontsReady(true));
  }, []);

  const open = async (f: File | undefined) => {
    if (!f) return;
    try {
      const i = await (await exporter()).readInfo(f);
      if (url) URL.revokeObjectURL(url);
      setFile(f);
      setInfo(i);
      setUrl(URL.createObjectURL(f));
      setTime(0);
      setPeaks(null);
      // The subtitles of this video from an earlier visit (kept in this browser), so a reload or a closed tab loses nothing.
      const kept = loadKept(f);
      setCues(kept?.cues ?? []);
      if (kept?.look) setLook(kept.look);
      setSelected(null);
      void wave(f).then(setPeaks).catch(() => setPeaks(null));
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      toast.error(code === "no-video" ? t.errors["no-video"] : t.errors.open);
    }
  };

  // Draw the subtitles over the video for the current moment (the same function the export uses).
  const draw = useCallback(() => {
    const c = canvasRef.current;
    const v = videoRef.current;
    if (!c || !info) return;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, c.width, c.height);
    drawSubs(ctx, c.width, c.height, v ? v.currentTime : time, cues, look);
  }, [info, cues, look, time]);
  useEffect(draw, [draw, fontsReady]);
  // While playing: follow the video every frame.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const loop = () => {
      const v = videoRef.current;
      if (v) setTime(v.currentTime);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  // Keep the subtitles and the look of this video in the browser while working.
  useEffect(() => {
    if (file) saveKept(file, { cues, look });
  }, [file, cues, look]);

  const duration = info?.duration ?? 0;
  const seek = (s: number) => {
    const v = videoRef.current;
    const to = Math.min(Math.max(0, s), duration);
    if (v) v.currentTime = to;
    setTime(to);
  };
  const toggle = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) void v.play();
    else v.pause();
  };
  const sorted = useMemo(() => sortCues(cues), [cues]);
  const update = (id: string, patch: Partial<Cue>) => setCues((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const remove = (id: string) => {
    setCues((cs) => cs.filter((c) => c.id !== id));
    setSelected((s) => (s === id ? null : s));
  };
  // A new subtitle at the playhead: 3 s long, or up to the next one.
  const add = (at = time) => {
    if (!info) return;
    const next = sorted.find((c) => c.start > at + 0.05);
    let end = Math.min(at + 3, next ? next.start : duration, duration);
    if (end - at < 0.5) end = Math.min(duration, at + 0.5);
    const cue = newCue(Math.max(0, at), end);
    setCues((cs) => [...cs, cue]);
    setSelected(cue.id);
    window.setTimeout(() => document.getElementById(`cue-${cue.id}-text`)?.focus(), 50);
  };

  // Keys: Space play or pause, N new subtitle, Delete remove the chosen one, arrows one second (Shift: a tenth).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || !info) return;
      if (e.code === "Space") {
        e.preventDefault();
        toggle();
      } else if (e.key === "n" || e.key === "N") add();
      else if ((e.key === "Delete" || e.key === "Backspace") && selected) remove(selected);
      else if (e.key === "ArrowLeft") seek(time - (e.shiftKey ? 0.1 : 1));
      else if (e.key === "ArrowRight") seek(time + (e.shiftKey ? 0.1 : 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const problems: ToolProblem[] = !info
    ? [{ field: "video-choose", message: t.needVideo }]
    : cues.length === 0
      ? [{ field: "cue-add", message: t.needCue }]
      : sorted.flatMap((c, i) => (c.text.trim() || c.title.trim() ? [] : [{ field: `cue-${c.id}-text`, message: t.cueEmpty(i + 1) }]));

  const baseName = (file?.name ?? "video").replace(/\.[^.]+$/, "");
  const saveMp4 = async () => {
    if (!file || progress !== null) return;
    setProgress(0);
    videoRef.current?.pause();
    try {
      const blob = await (await exporter()).exportVideo(file, sorted, look, quality, (p) => setProgress(p), cancelRef.current);
      download(blob, `${baseName}_subtiitrid.mp4`);
      toast.success(t.done(formatSize(blob.size)));
    } catch (e) {
      const name = e instanceof Error ? e.name : "";
      const code = e instanceof Error ? e.message : "";
      if (name === "ConversionCanceledError") toast(t.canceled);
      else toast.error(code in t.errors ? t.errors[code as keyof typeof t.errors] : t.errors.other);
    } finally {
      setProgress(null);
    }
  };
  const saveSrt = () => download(new Blob([toSrt(sorted)], { type: "text/plain" }), `${baseName}.srt`);
  const loadSrt = async (f: File | undefined) => {
    if (!f) return;
    const loaded = fromSrt(await f.text());
    setCues(loaded);
    toast.success(t.srtLoaded(loaded.length));
  };

  const out = info ? outputSize(info.width, info.height) : null;

  return (
    <ToolShell
      title={t.title}
      subtitle={t.subtitle}
      problems={problems}
      readyText={t.readyText}
      doneText={t.doneText}
      busy={progress !== null}
      onDownload={() => void saveMp4()}
      onBack={onBack}
      downloadLabel={
        <>
          {progress !== null ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />} {ui.downloadWord} {t.downloadMp4}
        </>
      }
      moreDownloads={[{ key: "srt", onClick: saveSrt, label: <><FileText className="size-4" /> {ui.downloadWord} {t.downloadSrt}</> }]}
    >
      <input ref={fileInput} type="file" accept="video/*" className="sr-only" aria-label={t.choose} onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={srtInput} type="file" accept=".srt,text/plain" className="sr-only" aria-label={t.importSrt} onChange={(e) => { void loadSrt(e.target.files?.[0]); e.target.value = ""; }} />
      <div className="mx-auto w-full max-w-[1600px] space-y-4 px-4 pb-24 pt-4">
        {!info ? (
          <button
            id="video-choose"
            type="button"
            onClick={() => fileInput.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); void open(e.dataTransfer.files?.[0]); }}
            className="mx-auto mt-6 grid w-full max-w-2xl place-items-center gap-3 rounded-2xl border-2 border-dashed border-foreground/15 bg-card/60 px-6 py-16 text-center shadow-panel transition-colors hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <span className="grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary"><Video className="size-7" /></span>
            <span className="text-lg font-semibold">{t.dropTitle}</span>
            <span className="max-w-md text-sm text-muted-foreground">{t.dropText}</span>
            <span className="text-xs text-muted-foreground">{t.browserNote}</span>
          </button>
        ) : (
          <>
            <div className="grid items-start gap-4 xl:grid-cols-[380px_minmax(0,1fr)_320px]">
              {/* The subtitles */}
              <div className="order-2 min-w-0 xl:order-none">
                <Section title={t.cuesTitle(cues.length)} icon={Captions} tone="red">
                  <div className="flex flex-wrap gap-2">
                    <Button id="cue-add" className="gap-2" onClick={() => add()}>
                      <Plus className="size-4" /> {t.addCue}
                    </Button>
                    <Button variant="outline" className="gap-2" onClick={() => srtInput.current?.click()}>
                      <FileUp className="size-4" /> {t.importSrt}
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">{t.addHint}</p>
                  {sorted.length === 0 ? (
                    <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{t.noCues}</p>
                  ) : (
                    <ol className="space-y-2">
                      {sorted.map((c, i) => (
                        <CueCard key={c.id} cue={c} index={i} open={selected === c.id} active={time >= c.start && time < c.end} onOpen={() => { setSelected(selected === c.id ? null : c.id); seek(c.start); }} onChange={(p) => update(c.id, p)} onRemove={() => remove(c.id)} duration={duration} />
                      ))}
                    </ol>
                  )}
                </Section>
              </div>

              {/* The video with the live subtitles */}
              <div className="order-1 min-w-0 space-y-3 xl:sticky xl:top-3 xl:order-none">
                <div className="grid place-items-center rounded-xl p-2">
                  <div className="relative inline-block max-w-full overflow-hidden rounded-lg bg-black shadow-lifted">
                    <video ref={videoRef} src={url} playsInline className="block max-h-[62vh] w-auto max-w-full" onPlay={() => setPlaying(true)} onPause={() => { setPlaying(false); setTime(videoRef.current?.currentTime ?? 0); }} onSeeked={() => setTime(videoRef.current?.currentTime ?? 0)} onClick={toggle} />
                    <canvas ref={canvasRef} width={info.width} height={info.height} className="pointer-events-none absolute inset-0 size-full" />
                    {progress !== null && (
                      <div className="absolute inset-0 grid place-items-center bg-black/70 p-6 text-white">
                        <div className="grid w-full max-w-xs gap-3 text-center">
                          <span className="text-sm font-medium">{t.making(Math.round(progress * 100))}</span>
                          <div className="h-2 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${progress * 100}%` }} /></div>
                          <Button variant="secondary" size="sm" className="justify-self-center" onClick={() => void cancelRef.current.cancel?.()}>{t.cancel}</Button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <Button variant="outline" size="icon" aria-label={playing ? t.pause : t.play} title={playing ? t.pause : t.play} onClick={toggle}>
                    {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
                  </Button>
                  <span className="font-mono text-sm tabular-nums">{formatTime(time, true)} / {formatTime(duration, true)}</span>
                </div>
              </div>

              {/* Look and export */}
              <div className="order-3 min-w-0 space-y-4 xl:order-none">
                <Section title={t.lookTitle} icon={Settings2} tone="ink">
                  <Choice label={t.motion} value={look.motion} options={(["rise", "fade", "none"] as const).map((id) => ({ id, label: t.motions[id] }))} onChange={(motion) => setLook({ ...look, motion })} />
                  <Choice label={t.place} value={look.place} options={(["lower", "middle"] as const).map((id) => ({ id, label: t.places[id] }))} onChange={(place) => setLook({ ...look, place })} />
                  <SwitchRow id="subs-mark" label={t.watermark} checked={look.watermark} onChange={(watermark) => setLook({ ...look, watermark })} />
                </Section>
                <Section title={t.exportTitle} icon={Download} tone="ink">
                  <Choice label={t.quality} value={quality.id} options={QUALITIES.map((q) => ({ id: q.id, label: t.qualities[q.id] }))} onChange={(id) => setQuality(QUALITIES.find((q) => q.id === id)!)} />
                  {out && <p className="text-xs text-muted-foreground">{t.sizeNote(info.width, info.height, out.width, out.height)} {t.soundNote(info.audio)}</p>}
                  <Button variant="outline" size="sm" className="gap-2" onClick={() => fileInput.current?.click()}>
                    <Video className="size-4" /> {t.otherVideo}
                  </Button>
                </Section>
              </div>
            </div>

            {/* The timeline */}
            <Timeline duration={duration} time={time} cues={sorted} selected={selected} peaks={peaks} onSeek={seek} onSelect={(id) => setSelected(id)} onChange={update} onAdd={add} />
            <p className="text-center text-xs text-muted-foreground">{t.shortcuts}</p>
          </>
        )}
      </div>
    </ToolShell>
  );
}

// One subtitle in the list: its time and its text; open it for the title, the name and role, and exact times.
function CueCard({ cue, index, open, active, duration, onOpen, onChange, onRemove }: { cue: Cue; index: number; open: boolean; active: boolean; duration: number; onOpen: () => void; onChange: (p: Partial<Cue>) => void; onRemove: () => void }) {
  const id = `cue-${cue.id}`;
  const num = (v: string, fallback: number) => (Number.isFinite(Number(v)) ? Math.min(duration, Math.max(0, Number(v))) : fallback);
  return (
    <li className={`rounded-lg border bg-card p-2 transition-colors ${active ? "border-primary/60" : ""} ${open ? "ring-1 ring-foreground/10" : ""}`}>
      <div className="flex items-center gap-2">
        <span className="grid size-6 shrink-0 place-items-center rounded-md bg-muted text-xs font-semibold text-muted-foreground">{index + 1}</span>
        <button type="button" className="min-w-0 flex-1 truncate text-left font-mono text-xs text-muted-foreground hover:text-foreground" onClick={onOpen}>
          {formatTime(cue.start, true)} – {formatTime(cue.end, true)}
        </button>
        <Button variant="ghost" size="icon-sm" aria-label={open ? t.fieldTitle : t.fieldTitle} aria-expanded={open} onClick={onOpen}>
          {open ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label={t.remove} onClick={onRemove}>
          <Trash2 className="size-4" />
        </Button>
      </div>
      <Label htmlFor={`${id}-text`} className="sr-only">{t.fieldText}</Label>
      <Textarea id={`${id}-text`} rows={2} className="mt-2" placeholder={t.fieldText} value={cue.text} onChange={(e) => onChange({ text: e.target.value })} onFocus={() => !open && onOpen()} />
      {open && (
        <div className="mt-3 grid gap-3">
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-title`}>{t.fieldTitle} <span className="font-normal text-muted-foreground">({t.optional})</span></Label>
            <Input id={`${id}-title`} value={cue.title} onChange={(e) => onChange({ title: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-name`}>{t.fieldName} <span className="font-normal text-muted-foreground">({t.optional})</span></Label>
              <Input id={`${id}-name`} value={cue.name} onChange={(e) => onChange({ name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-role`}>{t.fieldRole} <span className="font-normal text-muted-foreground">({t.optional})</span></Label>
              <Input id={`${id}-role`} value={cue.role} onChange={(e) => onChange({ role: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-start`}>{t.start}</Label>
              <Input id={`${id}-start`} type="number" step={0.1} min={0} value={cue.start.toFixed(1)} onChange={(e) => { const s = num(e.target.value, cue.start); onChange({ start: Math.min(s, cue.end - 0.2) }); }} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${id}-end`}>{t.end}</Label>
              <Input id={`${id}-end`} type="number" step={0.1} min={0} value={cue.end.toFixed(1)} onChange={(e) => { const s = num(e.target.value, cue.end); onChange({ end: Math.max(s, cue.start + 0.2) }); }} />
            </div>
          </div>
        </div>
      )}
    </li>
  );
}

// The timeline: time marks, the sound wave (where people speak), the subtitles as blocks and the playhead.
// Click to jump, double-click an empty place to add a subtitle there, drag a block to move it, drag its ends to make it longer or shorter.
function Timeline({ duration, time, cues, selected, peaks, onSeek, onSelect, onChange, onAdd }: { duration: number; time: number; cues: Cue[]; selected: string | null; peaks: Float32Array | null; onSeek: (s: number) => void; onSelect: (id: string) => void; onChange: (id: string, p: Partial<Cue>) => void; onAdd: (at: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const waveRef = useRef<HTMLCanvasElement>(null);
  const [boxW, setBoxW] = useState(800);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBoxW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const pps = duration > 0 ? ((boxW - 2) * zoom) / duration : 1; // pixels per second
  const width = Math.max(boxW - 2, duration * pps);
  const step = [0.5, 1, 2, 5, 10, 15, 30, 60].find((s) => s * pps >= 70) ?? 120;

  // The sound wave
  useEffect(() => {
    const c = waveRef.current;
    if (!c) return;
    c.width = Math.min(16000, Math.round(width));
    c.height = 48;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, c.width, c.height);
    if (!peaks) return;
    ctx.fillStyle = getComputedStyle(c).color;
    for (let x = 0; x < c.width; x++) {
      const v = peaks[Math.floor((x / c.width) * peaks.length)] ?? 0;
      const hgt = Math.max(1, v * 44);
      ctx.fillRect(x, 24 - hgt / 2, 1, hgt);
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
  // Dragging a block or one of its ends.
  const drag = (e: RPointerEvent, cue: Cue, mode: "move" | "start" | "end") => {
    e.stopPropagation();
    e.preventDefault();
    onSelect(cue.id);
    const x0 = e.clientX;
    const { start, end } = cue;
    const len = end - start;
    const move = (ev: PointerEvent) => {
      const d = (ev.clientX - x0) / pps;
      if (mode === "move") {
        const s = Math.min(Math.max(0, start + d), duration - len);
        onChange(cue.id, { start: s, end: s + len });
      } else if (mode === "start") onChange(cue.id, { start: Math.min(Math.max(0, start + d), end - 0.3) });
      else onChange(cue.id, { end: Math.max(Math.min(duration, end + d), start + 0.3) });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  return (
    <div className="rounded-xl bg-card p-3 shadow-panel ring-1 ring-foreground/[0.07]">
      <div className="mb-2 flex items-center justify-end gap-2 text-xs text-muted-foreground">
        <label htmlFor="subs-zoom">{t.zoom}</label>
        <input id="subs-zoom" type="range" min={1} max={8} step={0.5} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-32 accent-[var(--primary)]" />
      </div>
      <div ref={box} className="relative overflow-x-auto overflow-y-hidden rounded-lg border" style={DOTS_STYLE}>
        <div className="relative select-none" style={{ width, height: 136 }} onPointerDown={(e) => { if (e.button === 0) onSeek(at(e.clientX)); }} onDoubleClick={(e) => onAdd(at(e.clientX))}>
          {/* time marks */}
          <div className="absolute inset-x-0 top-0 h-6 border-b bg-card/80">
            {Array.from({ length: Math.floor(duration / step) + 1 }, (_, i) => i * step).map((s) => (
              <span key={s} className="absolute top-0 h-full border-l pl-1 font-mono text-[10px] leading-6 text-muted-foreground" style={{ left: s * pps }}>
                {formatTime(s)}
              </span>
            ))}
          </div>
          {/* sound */}
          <canvas ref={waveRef} className="pointer-events-none absolute top-7 left-0 h-12 text-foreground/25" style={{ width }} />
          {/* subtitles */}
          {cues.map((c) => (
            <div
              key={c.id}
              role="button"
              tabIndex={0}
              aria-label={`${formatTime(c.start, true)} ${c.text || c.title}`}
              onPointerDown={(e) => drag(e, c, "move")}
              onDoubleClick={(e) => e.stopPropagation()}
              className={`absolute top-[84px] flex h-11 cursor-grab items-center overflow-hidden rounded-md px-2 text-xs font-medium shadow-panel active:cursor-grabbing ${selected === c.id ? "bg-primary text-primary-foreground ring-2 ring-primary/40" : "bg-foreground/85 text-background"}`}
              style={{ left: c.start * pps, width: Math.max(8, (c.end - c.start) * pps) }}
            >
              <span className="pointer-events-none truncate">{c.text || c.title || t.untitled}</span>
              <span onPointerDown={(e) => drag(e, c, "start")} className="absolute inset-y-0 left-0 w-2 cursor-ew-resize bg-white/0 hover:bg-white/30" />
              <span onPointerDown={(e) => drag(e, c, "end")} className="absolute inset-y-0 right-0 w-2 cursor-ew-resize bg-white/0 hover:bg-white/30" />
            </div>
          ))}
          {/* playhead */}
          <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-primary" style={{ left: time * pps }}>
            <span className="absolute -top-0.5 -left-1.5 size-3.5 rounded-full bg-primary" />
          </div>
        </div>
      </div>
    </div>
  );
}

// Work kept in this browser, one entry per video (its name and size): the subtitles and the look. Never the video itself.
const keptKey = (f: File) => `ol-subs:${f.name}:${f.size}`;
function loadKept(f: File): { cues: Cue[]; look?: SubsLook } | null {
  try {
    const raw = localStorage.getItem(keptKey(f));
    return raw ? (JSON.parse(raw) as { cues: Cue[]; look?: SubsLook }) : null;
  } catch {
    return null;
  }
}
function saveKept(f: File, data: { cues: Cue[]; look: SubsLook }) {
  try {
    localStorage.setItem(keptKey(f), JSON.stringify(data));
  } catch {
    // storage full or blocked: the work stays only in the page
  }
}

// The sound as a row of peaks, for the timeline (the loudness in 2000 small pieces). Short videos only: the whole sound is decoded.
async function wave(file: File): Promise<Float32Array> {
  if (file.size > 400 * 1024 * 1024) throw new Error("too big");
  const ctx = new AudioContext();
  try {
    const audio = await ctx.decodeAudioData(await file.arrayBuffer());
    const data = audio.getChannelData(0);
    const n = 2000;
    const size = Math.max(1, Math.floor(data.length / n));
    const peaks = new Float32Array(n);
    let max = 0;
    for (let i = 0; i < n; i++) {
      let m = 0;
      for (let j = i * size; j < Math.min(data.length, (i + 1) * size); j += 4) m = Math.max(m, Math.abs(data[j]!));
      peaks[i] = m;
      max = Math.max(max, m);
    }
    if (max > 0) for (let i = 0; i < n; i++) peaks[i] = peaks[i]! / max;
    return peaks;
  } finally {
    void ctx.close();
  }
}
