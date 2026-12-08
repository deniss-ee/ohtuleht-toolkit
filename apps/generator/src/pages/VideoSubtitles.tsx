import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { AlignHorizontalJustifyCenter, Keyboard, UserPlus, Users, ChevronDown, Film, RectangleHorizontal, RectangleVertical, Captions, ZoomIn, ZoomOut, ChevronUp, Download, FileText, FileUp, FlaskConical, Loader2, Minus, Pause, Play, Plus, Redo2, Scissors, Trash2, Undo2, Video } from "lucide-react";
import { toast } from "sonner";
import { SwitchRow } from "@/components/editor/FormParts";
import { Choice } from "@/components/editor/Fields";
import { SettingsTabs } from "@/components/editor/SettingsTabs";
import { ToolShell, type ToolProblem } from "@/components/editor/ToolShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ui, videoSubs as t } from "@/content";
import { formatSize } from "@/lib/format";
import { caretAt, cardHasText, cueLabel, isCaption, lookFor, newCaption, newId, cardWidth, cueBlocks, cueBounds, restTime, type Block, migrateLook, safeZone, DEFAULT_WIDTH, DEFAULT_LOOK, drawSubs, exampleCues, formatTime, fromSrt, newCue, outputSize, QUALITIES, setWatermark, SUB_FONT, sortCues, toSrt, type Cue, type ExportQuality, type SubsLook, type VideoInfo } from "@/lib/subs";

// The video library (about 140 KB) loads when a video is chosen, not with the page.
const exporter = () => import("@/lib/subsExport");
const clipsExporter = () => import("@/lib/clipsExport");
import { activeAt, appendAt, fadesOf, clipAt, clipEnd, clipLen, drawCover, FADE, joinPeaks, MIN_CLIP, splitClip, totalDuration, type Clip } from "@/lib/clips";
import { cleanShot, clampX, clampZoom, dropPerson, framed, freeColour, freePlace, givePart, MAX_PEOPLE, migrate, parseTime, POSITIONS, speakAt, tidy, type Speaker, fitShots, MAX_ZOOM, moveCut, positionAt, posOf, removeCut, setPosition, shotEnd, shotIndexAt, startShots, VERTICAL, windowShare, type Pos, type Shot } from "@/lib/reframe";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { download } from "@/lib/zip";
import markUrl from "@/assets/subs-watermark.svg";

// Tool: subtitles on a short video (docs/VIDEO-EDITOR.md). The subtitle list on the left, the video with the live subtitles in the
// middle, the look and the export on the right, the timeline across the bottom. Everything happens in the browser.
export function VideoSubtitles({ onBack }: { onBack: () => void }) {
  // The clips of the project, in order (docs/VIDEO-EDITOR-PLAN.md): one video, or several put together one after another.
  const [clips, setClips] = useState<Clip[]>([]);
  const clipsRef = useRef<Clip[]>([]);
  clipsRef.current = clips;
  const file = clips[0]?.file ?? null; // the subtitles are kept in the browser under the first video
  // The picture keeps the shape of the video the project started with (moving clips does not change it); the length is all
  // clips together.
  const [baseFrame, setBaseFrame] = useState<{ width: number; height: number } | null>(null);
  // Vertical reframe: the picture is 1080x1920 whatever the video's shape; the video fills the height and is cut at the sides.
  // The video is divided into cuts, each with its own position (which part of the width shows): docs/VIDEO-EDITOR.md.
  const [vertical, setVertical] = useState(false);
  const [glide, setGlide] = useState(false); // move smoothly from one cut's position to the next
  // "Who speaks when": the people (each with one of the five positions), the lines "time who", and the name-card switch
  const [speakers, setSpeakers] = useState<Speaker[]>([]);
  const speakersRef = useRef<Speaker[]>(speakers);
  speakersRef.current = speakers;
  const [nameCards, setNameCards] = useState(false);
  const [shots, setShots] = useState<Shot[]>(() => startShots(newId()));
  const shotsRef = useRef<Shot[]>(shots);
  shotsRef.current = shots;
  // What is shown and exported: each part with its person's framing.
  const shown = useMemo(() => framed(shots, speakers), [shots, speakers]);
  const frame = baseFrame && vertical ? VERTICAL : baseFrame;
  const info = useMemo<VideoInfo | null>(() => (clips[0] ? { ...clips[0].info, ...(frame ?? {}), duration: totalDuration(clips) } : null), [clips, frame]);
  const [cues, setCues] = useState<Cue[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  // The list on the left shows the plain subtitles or the design cards; adding (button, N, double-click) adds that kind.
  const [listTab, setListTab] = useState<"captions" | "cards">("captions");
  useEffect(() => {
    const c = cues.find((q) => q.id === selected);
    if (c) setListTab(isCaption(c) ? "captions" : "cards");
  }, [selected]); // eslint-disable-line react-hooks/exhaustive-deps
  const [look, setLook] = useState<SubsLook>(DEFAULT_LOOK);
  const [quality, setQuality] = useState<ExportQuality>(QUALITIES.find((q) => q.id === "better")!);
  const [mute, setMute] = useState(false); // no sound in the video (the preview is silent too)
  const muteRef = useRef(false);
  muteRef.current = mute;
  const [time, setTime] = useState(0);
  const timeRef = useRef(0);
  timeRef.current = time;
  const [playing, setPlayingState] = useState(false);
  // The truth about playing, updated at once (the state follows a moment later): a pause must stop the play loop and the videos
  // right now, not after the next render, or the loop starts a video once more and its sound goes on with a frozen picture.
  const playingRef = useRef(false);
  const setPlaying = (v: boolean) => {
    playingRef.current = v;
    setPlayingState(v);
  };
  const [progress, setProgress] = useState<number | null>(null); // export running: 0..1
  const [filePeaks, setFilePeaks] = useState<Record<string, Float32Array>>({});
  const peaks = useMemo(() => joinPeaks(clips, (c) => filePeaks[fileKey(c.file)]), [clips, filePeaks]);
  const [fontsReady, setFontsReady] = useState(false);
  // One hidden <video> per clip; the preview canvas draws the frames of the clip(s) under the playhead, then the subtitles.
  const videos = useRef(new Map<string, HTMLVideoElement>());
  const [frameTick, setFrameTick] = useState(0); // a video finished seeking: draw again
  const lastFrames = useRef(new Map<string, HTMLCanvasElement>()); // each clip's last shown frame (see draw)
  // While playing, the time comes from this clock (the videos follow it), not from one video.
  const clock = useRef({ t0: 0, p0: 0 });
  // Each clip's video plays, pauses and seeks to match the timeline at time t; its volume follows the crossfades.
  const syncVideos = useCallback((t: number, play: boolean) => {
    const on = activeAt(clipsRef.current, t);
    for (const [id, el] of videos.current) {
      const a = on.find((x) => x.clip.id === id);
      if (!a) {
        if (!el.paused) el.pause();
        continue;
      }
      el.volume = Math.max(0, Math.min(1, a.volume));
      el.muted = muteRef.current;
      if (play) {
        if (el.paused) {
          el.currentTime = a.src;
          void el.play().catch(() => undefined);
        } else if (Math.abs(el.currentTime - a.src) > 0.3) el.currentTime = a.src;
      } else {
        if (!el.paused) el.pause();
        if (Math.abs(el.currentTime - a.src) > 0.01) el.currentTime = a.src;
      }
    }
  }, []);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const srtInput = useRef<HTMLInputElement>(null);
  const cancelRef = useRef<{ cancel?: () => Promise<void> }>({});
  const history = useRef<{ past: Snap[]; future: Snap[] }>({ past: [], future: [] });
  const cuesRef = useRef<Cue[]>([]);
  cuesRef.current = cues;
  // Remember the subtitles as they are, before a change (a drag remembers once, when it starts).
  const remember = useCallback(() => {
    const h = history.current;
    h.past.push({ cues: cuesRef.current, clips: clipsRef.current, shots: shotsRef.current, speakers: speakersRef.current });
    if (h.past.length > 100) h.past.shift();
    h.future = [];
  }, []);
  const undo = () => {
    const prev = history.current.past.pop();
    if (!prev) return;
    history.current.future.push({ cues: cuesRef.current, clips: clipsRef.current, shots: shotsRef.current, speakers: speakersRef.current });
    setCues(prev.cues);
    setClips(prev.clips);
    setShots(prev.shots);
    setSpeakers(prev.speakers);
  };
  const undoRef = useRef(undo);
  undoRef.current = undo;
  const redo = () => {
    const next = history.current.future.pop();
    if (!next) return;
    history.current.past.push({ cues: cuesRef.current, clips: clipsRef.current, shots: shotsRef.current, speakers: speakersRef.current });
    setCues(next.cues);
    setClips(next.clips);
    setShots(next.shots);
    setSpeakers(next.speakers);
  };
  const [hover, setHover] = useState<"" | "move" | "resize">(""); // over a card on the video (move it), or over its right edge (make it narrower or wider)
  // A part of a card being edited right on the video (double-click): which subtitle, which field, and where (video pixels).
  const [editing, setEditing] = useState<{ id: string; field: Block["kind"] } | null>(null);
  const [caret, setCaret] = useState(0); // the caret's place in the text being edited on the video
  const [blink, setBlink] = useState(true);
  useEffect(() => {
    if (!editing) return;
    setBlink(true);
    const id = window.setInterval(() => setBlink((b) => !b), 530);
    return () => window.clearInterval(id);
  }, [editing, caret]);

  // The fonts and the Õ mark must be there before the first subtitle is drawn.
  useEffect(() => {
    const img = new Image();
    img.src = markUrl;
    setWatermark(img);
    void Promise.all([document.fonts.load(`700 60px ${SUB_FONT}`), document.fonts.load(`500 48px ${SUB_FONT}`)]).then(() => setFontsReady(true));
  }, []);

  // Videos in: the first ones start the project (with the subtitles kept for the first video), more are added at the end.
  const openFiles = async (list: FileList | File[] | null | undefined) => {
    const files = [...(list ?? [])].filter((f) => f.type.startsWith("video/") || /\.(mp4|m4v|mov|webm|mkv)$/i.test(f.name));
    if (!files.length) return;
    const ex = await exporter();
    const made: Clip[] = [];
    for (const f of files) {
      try {
        const i = await ex.readInfo(f);
        made.push({ id: newId(), file: f, url: URL.createObjectURL(f), info: i, in: 0, out: i.duration, at: appendAt([...clipsRef.current, ...made]) });
      } catch (e) {
        const code = e instanceof Error ? e.message : "";
        toast.error(`${f.name}: ${code === "no-video" ? t.errors["no-video"] : t.errors.open}`);
      }
    }
    if (!made.length) return;
    const fresh = clipsRef.current.length === 0;
    if (fresh) {
      // The subtitles of this video from an earlier visit (kept in this browser), so a reload or a closed tab loses nothing.
      const kept = loadKept(made[0]!.file);
      setCues((kept?.cues ?? []).filter(cardHasText));
      if (kept?.look) setLook(migrateLook(kept.look));
      const r = kept?.reframe;
      setVertical(r?.vertical ?? false);
      setGlide(r?.glide ?? false);
      // work saved before people had their own framing is brought up to date (see migrate)
      const m = migrate(r?.shots?.length ? r.shots.map(cleanShot) : startShots(newId()), r?.speakers ?? []);
      setSpeakers(m.speakers);
      setNameCards(r?.nameCards ?? false);
      setShots(m.shots);
      setSelected(null);
      setTime(0);
      setBaseFrame({ width: made[0]!.info.width, height: made[0]!.info.height });
      history.current = { past: [], future: [] };
    } else remember();
    setClips((cs) => [...cs, ...made]);
    if (!fresh) toast.success(t.videosAdded(made.length));
    for (const c of made) {
      const key = fileKey(c.file);
      if (filePeaks[key]) continue;
      void wave(c.file).then((p) => setFilePeaks((ps) => ({ ...ps, [key]: p }))).catch(() => undefined);
    }
  };

  // Draw the subtitles over the video for the current moment (the same function the export uses).
  const draw = useCallback(() => {
    const c = canvasRef.current;
    if (!c || !info) return;
    const ctx = c.getContext("2d")!;
    const now = time;
    // The picture: the clip under the playhead (two during a crossfade), each filling the frame.
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, c.width, c.height);
    const pos: Pos = vertical ? positionAt(shown, now, glide) : { x: 0.5, y: 0.5, zoom: 1 }; // which part shows (vertical reframe)
    for (const a of activeAt(clips, now)) {
      const el = videos.current.get(a.clip.id);
      const kept = lastFrames.current.get(a.clip.id);
      ctx.globalAlpha = a.mix;
      if (el && el.readyState >= 2 && !el.seeking) {
        drawCover(ctx, el, el.videoWidth, el.videoHeight, c.width, c.height, pos.x, pos.y, pos.zoom);
        // Keep this frame (paused only: copying every frame while playing costs too much): if the browser lets go of the
        // video's picture (scrolling, a seek still running), the preview shows this instead of black.
        if (!playing) {
          const k2 = kept ?? document.createElement("canvas");
          k2.width = c.width;
          k2.height = c.height;
          const kc = k2.getContext("2d")!;
          drawCover(kc, el, el.videoWidth, el.videoHeight, c.width, c.height, pos.x, pos.y, pos.zoom);
          lastFrames.current.set(a.clip.id, k2);
        }
      } else if (kept) ctx.drawImage(kept, 0, 0);
    }
    ctx.globalAlpha = 1;
    drawSubs(ctx, c.width, c.height, now, cues, look);
    // Typing on the video: the text is the drawing itself; only the caret is added (no second renderer that could look different).
    const ed = editing && cues.find((q) => q.id === editing.id);
    if (ed && editing && blink) {
      const p = caretAt(ctx, ed, c.width, c.height, drawLook, editing.field, caret);
      if (p) {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, Math.max(2, p.h / 18), p.h);
      }
    }
    if (!playing) {
      // The safe zone, as a thin dashed frame (only in the preview, never in the video)
      const z = safeZone(c.width, c.height);
      const kz = Math.min(c.width, c.height) / 1080;
      ctx.save();
      ctx.setLineDash([10 * kz, 10 * kz]);
      ctx.lineWidth = 2 * kz;
      ctx.strokeStyle = "rgba(255,255,255,.55)";
      ctx.strokeRect(z.x, z.y, z.w, z.h);
      ctx.restore();
    }
    const sel = cues.find((q) => q.id === selected);
    if (sel && !playing && now >= sel.start && now < sel.end) {
      const b = cueBounds(ctx, sel, c.width, c.height, drawLook);
      if (b) {
        const k = Math.min(c.width, c.height) / 1080;
        ctx.save();
        ctx.setLineDash([12 * k, 8 * k]);
        ctx.lineWidth = 4 * k;
        ctx.strokeStyle = "#ffffff";
        ctx.shadowColor = "rgba(0,0,0,.6)";
        ctx.shadowBlur = 6 * k;
        ctx.strokeRect(b.x - 10 * k, b.y - 10 * k, b.w + 20 * k, b.h + 20 * k);
        ctx.restore();
      }
    }
  }, [info, clips, cues, look, time, selected, playing, editing, caret, blink, frameTick, vertical, shown, glide]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(draw, [draw, fontsReady]);
  // While playing: the clock moves the playhead every frame and the clips' videos follow it.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const loop = () => {
      if (!playingRef.current) return;
      const t = clock.current.t0 + (performance.now() - clock.current.p0) / 1000;
      const end = totalDuration(clipsRef.current);
      if (t >= end) {
        setPlaying(false);
        setTime(end);
        syncVideos(end, false);
        return;
      }
      syncVideos(t, true);
      setTime(t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, syncVideos]);
  // Whatever happens, nothing plays when the editor is paused.
  useEffect(() => {
    if (playing) return;
    for (const el of videos.current.values()) if (!el.paused) el.pause();
  }, [playing, time]);
  // Clips changed (trimmed, moved, split) while paused: show the right frames.
  useEffect(() => {
    if (!playing) syncVideos(time, false);
  }, [clips]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the subtitles and the look of this video in the browser while working.
  useEffect(() => {
    if (file) saveKept(file, { cues, look, reframe: { vertical, glide, shots, speakers, nameCards } });
  }, [file, cues, look, vertical, glide, shots, speakers, nameCards]);

  // A card or subtitle left without any text is removed as soon as something else is chosen (or it is closed).
  const lastSelected = useRef<string | null>(null);
  useEffect(() => {
    const left = lastSelected.current;
    lastSelected.current = selected;
    if (left && left !== selected) setCues((cs) => (cs.some((c) => c.id === left && !cardHasText(c)) ? cs.filter((c) => c.id !== left) : cs));
  }, [selected]);

  useEffect(() => {
    for (const el of videos.current.values()) el.muted = mute;
  }, [mute]);

  const duration = info?.duration ?? 0;
  // Vertical reframe: the cut under the playhead is the one being edited.
  const shotI = shotIndexAt(shots, time);
  useEffect(() => {
    setShots((s) => {
      const f = fitShots(s, duration);
      return f.length === s.length ? s : f;
    });
  }, [duration]);
  // The framing (dragging the video, the five places, zoom) belongs to the person on screen now: it changes every part where
  // they speak. With nobody yet, it is the framing of the whole video.
  const setPos = (patch: Partial<Pos>, at = timeRef.current) => {
    const who = shotsRef.current[shotIndexAt(shotsRef.current, at)]?.who;
    if (who && speakersRef.current.some((q) => q.id === who)) {
      setSpeakers((ss) => ss.map((q) => (q.id === who ? { ...q, ...(patch.x !== undefined ? { x: clampX(patch.x) } : {}), ...(patch.y !== undefined ? { y: clampX(patch.y) } : {}), ...(patch.zoom !== undefined ? { zoom: clampZoom(patch.zoom) } : {}) } : q)));
    } else setShots((s) => setPosition(s, at, patch));
  };
  const curPos = posOf(shown[shotI] ?? { id: "", at: 0, x: 0.5 });
  const nowWho = speakers.find((q) => q.id === shots[shotI]?.who);
  const nameOf = (p: Speaker | undefined) => p?.name.trim() || t.personShort;
  // Pressing a name: from the playhead on, this person speaks (a new part, or the empty or just-started part becomes theirs).
  const speak = (id: string, at = time) => {
    const r = speakAt(shotsRef.current, at, id, duration, newId);
    const p = speakersRef.current.find((q) => q.id === id);
    if (r.result === "same") return toast(t.alreadySpeaks(nameOf(p)));
    if (r.result === "near") return toast(t.cutTooNear);
    remember();
    setShots(r.shots);
  };
  // A typed time moves the playhead there.
  const goTo = (text: string): boolean => {
    const at = parseTime(text);
    if (at === null || at > duration) {
      toast(t.cutBadTime);
      return false;
    }
    seek(at);
    return true;
  };
  // The menu of a part on the timeline: another person, another start, or no change here.
  const partPerson = (shotId: string, who: string) => {
    remember();
    setShots((ss) => givePart(ss, shotId, who));
  };
  const partStart = (shotId: string, text: string): boolean => {
    const at = parseTime(text);
    if (at === null || at > duration) {
      toast(t.cutBadTime);
      return false;
    }
    remember();
    setShots((ss) => moveCut(ss, shotId, at, duration));
    seek(at);
    return true;
  };
  const partRemove = (shotId: string) => {
    if (shots[0]?.id === shotId) return;
    remember();
    setShots((ss) => tidy(removeCut(ss, shotId)));
  };
  // A new person (at most five): a place nobody has, far from the picture shown now, and a colour of their own. They speak
  // nowhere until their name is pressed (from the bar's + Person they start at the playhead at once).
  const addPerson = (name: string, speakNow = false) => {
    const ss = speakersRef.current;
    if (ss.length >= MAX_PEOPLE || !name.trim()) return;
    const id = newId();
    remember();
    const p: Speaker = { id, name: name.trim(), x: freePlace(ss, curPos.x), y: 0.5, zoom: 1, c: freeColour(ss) };
    speakersRef.current = [...ss, p];
    setSpeakers(speakersRef.current);
    if (speakNow) {
      const r = speakAt(shotsRef.current, time, id, duration, newId);
      if (r.result === "near") toast(t.cutTooNear);
      else setShots(r.shots);
    }
  };
  const setPerson = (id: string, patch: Partial<Speaker>) => setSpeakers((ss) => ss.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  const removePerson = (id: string) => {
    const p = speakers.find((q) => q.id === id);
    remember();
    setSpeakers((ss) => ss.filter((q) => q.id !== id));
    setShots((ss) => dropPerson(ss, id));
    toast(t.personRemoved(nameOf(p)), { action: { label: t.undoAction, onClick: () => undoRef.current() } });
  };
  // Name cards follow the cuts: one where each person first speaks (3 s), when the switch is on. Cards made by hand stay.
  useEffect(() => {
    setCues((cs) => {
      const rest = cs.filter((c) => !c.auto);
      if (!nameCards) return rest.length === cs.length ? cs : rest;
      const seen = new Set<string>();
      const cards: Cue[] = [];
      shots.forEach((q, i) => {
        const name = q.who ? speakers.find((p) => p.id === q.who)?.name.trim() : "";
        if (!q.who || !name || seen.has(q.who)) return;
        seen.add(q.who);
        const end = Math.min(q.at + 3, shots[i + 1]?.at ?? duration, duration);
        cards.push({ ...newCue(q.at, Math.max(end, q.at + 0.5)), name, auto: true });
      });
      return [...rest, ...cards];
    });
  }, [shots, speakers, nameCards, duration]);
  // An example that shows how it works: two people, one on each side, talking in turn over the length of this video.
  const exampleScript = () => {
    if (duration < 3) {
      toast(t.exampleShort);
      return;
    }
    const people: Speaker[] = [{ id: newId(), name: t.examplePeople[0]!, x: 0, y: 0.5, zoom: 1, c: 0 }, { id: newId(), name: t.examplePeople[1]!, x: 1, y: 0.5, zoom: 1, c: 1 }];
    const at = [0, 0.3, 0.55].map((f) => Math.round(duration * f)).filter((v, k, arr) => k === 0 || v > arr[k - 1]!);
    remember();
    setSpeakers(people);
    setNameCards(true);
    setShots(at.map((v, k) => ({ id: newId(), at: v, x: people[k % 2]!.x, who: people[k % 2]!.id })));
  };
  const seek =(s: number) => {
    const to = Math.min(Math.max(0, s), duration);
    const on = playingRef.current;
    if (on) clock.current = { t0: to, p0: performance.now() };
    setTime(to);
    syncVideos(to, on);
  };
  const pause = () => {
    if (!playingRef.current) return;
    const t = Math.min(duration, clock.current.t0 + (performance.now() - clock.current.p0) / 1000);
    setPlaying(false);
    setTime(t);
    syncVideos(t, false);
  };
  const toggle = () => {
    if (playingRef.current) return pause();
    const from = time >= duration - 0.05 ? 0 : time;
    clock.current = { t0: from, p0: performance.now() };
    setTime(from);
    syncVideos(from, true);
    setPlaying(true);
  };
  const toggleRef = useRef(toggle);
  toggleRef.current = toggle;
  const sorted = useMemo(() => sortCues(cues), [cues]);
  const filled = useMemo(() => sorted.filter(cardHasText), [sorted]); // what goes into the video
  const drawLook = useMemo(() => lookFor(look, cues), [look, cues]);
  const captions = useMemo(() => sorted.filter(isCaption), [sorted]);
  const cards = useMemo(() => sorted.filter((c) => !isCaption(c)), [sorted]);
  // Centre a subtitle in the safe zone: exactly in the middle, left to right and top to bottom.
  const centre = (id: string) => {
    const c = canvasRef.current;
    const cue = cues.find((q) => q.id === id);
    if (!c || !cue) return;
    const b = cueBounds(c.getContext("2d")!, cue, c.width, c.height, drawLook);
    if (!b) return;
    const z = safeZone(c.width, c.height);
    remember();
    update(id, { x: (z.x + (z.w - b.w) / 2) / c.width, y: (z.y + (z.h + b.h) / 2) / c.height });
  };
  // A text field keeps the focus when a block is clicked on the timeline (the press is not a click on anything focusable), and
  // then Delete and Backspace would only edit its text: choosing a block takes the focus away first.
  const leaveField = () => {
    const a = document.activeElement as HTMLElement | null;
    if (a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.tagName === "SELECT")) a.blur();
  };
  const update = (id: string, patch: Partial<Cue>) => setCues((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const remove = (id: string) => {
    // A cut of the vertical reframe (not the first one): the cut before it goes on.
    if (shotsRef.current.some((s) => s.id === id)) {
      if (shotsRef.current[0]?.id === id) return;
      remember();
      setShots((ss) => tidy(removeCut(ss, id)));
      setSelected((s) => (s === id ? null : s));
      return;
    }
    remember();
    if (clipsRef.current.some((c) => c.id === id)) setClips((cs) => cs.filter((c) => c.id !== id));
    else setCues((cs) => cs.filter((c) => c.id !== id));
    setSelected((s) => (s === id ? null : s));
  };
  // A new subtitle (or card, on the Cards tab) at the playhead: 2.5 s (a card 3 s) long, or up to the next one of its kind.
  const add = (at = time, kind = listTab) => {
    if (!info) return;
    const caption = kind === "captions";
    if (caption) {
      // Plain subtitles never overlap. Inside a subtitle (or a run of subtitles that touch), the new one starts where they end:
      // it goes to the first gap of at least half a second after the playhead.
      for (const c of captions.filter(cardHasText)) {
        if (c.end <= at + 1e-6) continue;
        if (c.start - at >= 0.5) break;
        at = Math.max(at, c.end);
      }
      if (duration - at < 0.3) {
        toast(t.noRoom);
        return;
      }
    }
    const next = filled.find((c) => isCaption(c) === caption && c.start > at + (caption ? -1e-6 : 0.05));
    let end = Math.min(at + (caption ? 2.5 : 3), next ? next.start : duration, duration);
    if (end - at < 0.5 && !caption) end = Math.min(duration, at + 0.5);
    const cue = caption ? newCaption(Math.max(0, at), end) : newCue(Math.max(0, at), end);
    remember();
    setCues((cs) => [...cs, cue]);
    setSelected(cue.id);
    if (Math.abs(at - time) > 0.01) seek(at + 0.05);
    window.setTimeout(() => document.getElementById(`cue-${cue.id}-text`)?.focus(), 50);
  };

  // Split the subtitle under the playhead in two: both halves keep the text, so it can be shortened in each.
  const under = sorted.find((c) => time > c.start + 0.15 && time < c.end - 0.15);
  // S: the chosen clip (or, with no subtitle under the playhead, the clip there) is cut in two at the playhead;
  // otherwise the subtitle under the playhead is.
  const chosenClip = clips.find((c) => c.id === selected);
  const split = () => {
    if (chosenClip || !under) {
      const next = splitClip(clips, time, newId);
      if (next) {
        remember();
        setClips(next);
        return;
      }
    }
    if (!under) return;
    remember();
    const second = { ...under, id: newCue(0, 0).id, start: time };
    setCues((cs) => [...cs.map((c) => (c.id === under.id ? { ...c, end: time } : c)), second]);
    setSelected(second.id);
  };
  const example = () => {
    if (!info) return;
    remember();
    setCues(exampleCues(duration));
    setSelected(null);
    seek(0.8);
  };

  // Pressing anywhere that is not a field (the timeline, the video, the empty space) takes the focus out of a text field, so the
  // shortcuts (Delete, Backspace, C, Space ...) work again at once, not only after another click on a button.
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || target.closest("input,textarea,select,label,[contenteditable=true]")) return;
      const a = document.activeElement as HTMLElement | null;
      if (a && (a.tagName === "TEXTAREA" || a.tagName === "SELECT" || (a instanceof HTMLInputElement && !["radio", "checkbox", "range", "button"].includes(a.type)))) a.blur();
    };
    window.addEventListener("pointerdown", onDown, true);
    return () => window.removeEventListener("pointerdown", onDown, true);
  }, []);

  // Keys: Space play or pause, N new subtitle, Delete remove the chosen one, arrows one second (Shift: a tenth).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      // Typing in a text field is the field's own business. A radio button, a switch or the zoom slider is not text: the
      // shortcuts work there too (only the keys the control itself uses, the arrows and Space, stay with it).
      const type = el instanceof HTMLInputElement ? el.type : "";
      const textual = tag === "TEXTAREA" || tag === "SELECT" || el?.isContentEditable || (tag === "INPUT" && !["radio", "checkbox", "range", "button"].includes(type));
      if (textual || !info) return;
      if (tag === "INPUT" && (e.code === "Space" || e.key.startsWith("Arrow"))) return;
      const mod = e.ctrlKey || e.metaKey;
      // e.code is the key's place on the keyboard: Ctrl+Z works with a Russian or Estonian layout too (e.key would be "я").
      if (mod && e.code === "KeyZ") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && e.code === "KeyY") {
        e.preventDefault();
        redo();
      } else if (mod || e.altKey) return; // Ctrl+S is the download, not a split
      else if (e.code === "KeyS") split();
      else if (e.code === "Space") {
        e.preventDefault();
        toggle();
      } else if (e.code === "KeyN") add();
      else if ((e.key === "Delete" || e.key === "Backspace") && selected) remove(selected);
      else if (e.key === "ArrowLeft") seek(time - (e.shiftKey ? 0.1 : 1));
      else if (e.key === "ArrowRight") seek(time + (e.shiftKey ? 0.1 : 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Only a video is needed: subtitles and cards are optional (a video can be reframed, trimmed or put together without any text).
  const problems: ToolProblem[] = !info ? [{ field: "video-choose", message: t.needVideo }] : [];

  const baseName = (file?.name ?? "video").replace(/\.[^.]+$/, "");
  const saveMp4 = async () => {
    if (!clips.length || progress !== null) return;
    setProgress(0);
    pause();
    try {
      // One whole video: the quick way (re-encode with the subtitles). Several clips or a trimmed one: put together frame by frame.
      // The vertical reframe always goes frame by frame (the position changes from cut to cut).
      const one = !vertical && clips.length === 1 && clips[0]!.in < 0.001 && clips[0]!.out > clips[0]!.info.duration - 0.001;
      const blob = one
        ? await (await exporter()).exportVideo(clips[0]!.file, filled, look, quality, (p) => setProgress(p), cancelRef.current, mute)
        : await (await clipsExporter()).exportClips(clips, info!, filled, look, quality, (p) => setProgress(p), cancelRef.current, mute, vertical ? (at) => positionAt(shown, at, glide) : undefined, Math.max(1, ...shown.map((q) => posOf(q).zoom)));
      download(blob, `${baseName}_video.mp4`);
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
  const saveSrt = () => download(new Blob([toSrt(filled)], { type: "text/plain" }), `${baseName}.srt`);
  const loadSrt = async (f: File | undefined) => {
    if (!f) return;
    const loaded = fromSrt(await f.text());
    remember();
    setCues((cs) => [...cs.filter((c) => !isCaption(c)), ...loaded]);
    setListTab("captions");
    toast.success(t.srtLoaded(loaded.length));
  };

  // On the video: press on a card and drag it to a new place (that subtitle keeps its own place); a press anywhere else plays or pauses.
  const toVideo = (e: { clientX: number; clientY: number }) => {
    const c = canvasRef.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
  };
  const hitCue = (p: { x: number; y: number }) => {
    const c = canvasRef.current;
    if (!c) return null;
    const ctx = c.getContext("2d")!;
    const now = time;
    for (const cue of [...sorted].reverse()) {
      if (now < cue.start || now >= cue.end) continue;
      const b = cueBounds(ctx, cue, c.width, c.height, drawLook);
      if (b && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return { cue, b };
    }
    return null;
  };
  // Near the right edge of the chosen subtitle's card: drag to make it narrower or wider.
  const onEdge = (p: { x: number; y: number }, hit: { cue: Cue; b: { x: number; y: number; w: number; h: number } } | null) => {
    if (!hit || !info || playing || hit.cue.id !== selected || isCaption(hit.cue)) return false;
    const k = Math.min(info.width, info.height) / 1080;
    return Math.abs(p.x - (hit.b.x + hit.b.w)) < 28 * k && (hit.cue.title.trim() !== "" || hit.cue.text.trim() !== ""); // only the title bar and text box have a width
  };
  // Vertical reframe: drag the video to choose which part shows (the picture follows the pointer); a press without a drag still
  // plays or pauses.
  const panVideo = (_e: RPointerEvent, p0: { x: number; y: number }) => {
    const at = timeRef.current;
    const a = clipAt(clipsRef.current, at);
    const W = info!.width;
    const H = info!.height;
    const live = framed(shotsRef.current, speakersRef.current);
    const start = posOf(live[shotIndexAt(live, at)] ?? { id: "", at: 0, x: 0.5 });
    // how far the picture reaches past the frame, sideways and up and down (at the zoom of this cut)
    const sc = a ? Math.max(W / a.clip.info.width, H / a.clip.info.height) * start.zoom : 1;
    const overX = a ? a.clip.info.width * sc - W : 0;
    const overY = a ? a.clip.info.height * sc - H : 0;
    const k = Math.min(W, H) / 1080;
    let moved = false;
    const move = (ev: PointerEvent) => {
      const p = toVideo(ev);
      if (!moved) {
        if ((overX < 1 && overY < 1) || Math.hypot(p.x - p0.x, p.y - p0.y) < 4 * k) return;
        moved = true;
        pause();
        remember();
      }
      setPos({ ...(overX >= 1 ? { x: start.x - (p.x - p0.x) / overX } : {}), ...(overY >= 1 ? { y: start.y - (p.y - p0.y) / overY } : {}) }, at);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      if (!moved) toggleRef.current();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const pressVideo = (e: RPointerEvent) => {
    if (progress !== null || !info || e.detail > 1) return;
    const p0 = toVideo(e);
    const hit = hitCue(p0);
    if (!hit) {
      setEditing(null);
      if (vertical) return panVideo(e, p0);
      toggle();
      return;
    }
    e.preventDefault();
    leaveField();
    pause();
    if (isCaption(hit.cue)) {
      setSelected(hit.cue.id);
      return;
    }
    const resize = onEdge(p0, hit);
    setSelected(hit.cue.id);
    let moved = false;
    const W = info.width;
    const H = info.height;
    const k = Math.min(W, H) / 1080;
    const z = safeZone(W, H);
    const startW = cardWidth(hit.cue, W, H);
    const move = (ev: PointerEvent) => {
      const p = toVideo(ev);
      if (!moved) {
        if (Math.hypot(p.x - p0.x, p.y - p0.y) < 4 * k) return;
        moved = true;
        remember();
      }
      if (resize) {
        update(hit.cue.id, { width: Math.round(Math.min(z.x + z.w - hit.b.x, Math.max(0, startW + p.x - p0.x)) / k) });
        return;
      }
      // The card stays inside the safe zone.
      const left = Math.min(Math.max(z.x, hit.b.x + p.x - p0.x), z.x + z.w - hit.b.w);
      const bottom = Math.min(Math.max(z.y + hit.b.h, hit.b.y + hit.b.h + p.y - p0.y), z.y + z.h);
      update(hit.cue.id, { x: left / W, y: bottom / H });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  // Double-click a part of a card: edit its text right there.
  const editOnVideo = (e: React.MouseEvent) => {
    const c = canvasRef.current;
    if (!c || !info) return;
    const p = toVideo(e);
    const hit = hitCue(p);
    if (!hit) return;
    pause();
    const part = cueBlocks(c.getContext("2d")!, hit.cue, c.width, c.height, drawLook).find((q) => p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h);
    if (!part) return;
    remember();
    setSelected(hit.cue.id);
    seek(Math.max(time, restTime(hit.cue))); // the card at rest, not halfway through its animation
    setCaret(hit.cue[part.kind].length);
    setEditing({ id: hit.cue.id, field: part.kind });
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
      extra={info ? <Button variant="outline" size="sm" className="gap-2" title={t.addVideosHint} onClick={() => fileInput.current?.click()}><Plus className="size-4" /> {t.addVideos}</Button> : undefined}
      onDownload={() => void saveMp4()}
      onBack={onBack}
      backLabel={ui.back}
      downloadLabel={
        <>
          {progress !== null ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />} {ui.downloadWord} {t.downloadMp4}
        </>
      }
      moreDownloads={[{ key: "srt", onClick: saveSrt, label: <><FileText className="size-4" /> {ui.downloadWord} {t.downloadSrt}</> }]}
    >
      <input ref={fileInput} type="file" accept="video/*" multiple className="sr-only" aria-label={t.choose} onChange={(e) => { void openFiles(e.target.files); e.target.value = ""; }} />
      <input ref={srtInput} type="file" accept=".srt,text/plain" className="sr-only" aria-label={t.importSrt} onChange={(e) => { void loadSrt(e.target.files?.[0]); e.target.value = ""; }} />
      {/* More videos can be dropped anywhere on the tool: they are added at the end */}
      <div className="w-full space-y-3 px-3 pb-3 pt-3" onDragOver={(e) => { if (info) e.preventDefault(); }} onDrop={(e) => { if (!info) return; e.preventDefault(); void openFiles(e.dataTransfer.files); }}>
        {!info ? (
          <button
            id="video-choose"
            type="button"
            onClick={() => fileInput.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); void openFiles(e.dataTransfer.files); }}
            className="mx-auto mt-6 grid w-full max-w-2xl place-items-center gap-3 rounded-2xl border-2 border-dashed border-foreground/15 bg-card/60 px-6 py-16 text-center shadow-panel transition-colors hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <span className="grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary"><Video className="size-7" /></span>
            <span className="text-lg font-semibold">{t.dropTitle}</span>
            <span className="max-w-md text-sm text-muted-foreground">{t.dropText}</span>
            <span className="text-xs text-muted-foreground">{t.browserNote}</span>
          </button>
        ) : (
          <>
            <div className="grid items-start gap-3 xl:grid-cols-[360px_minmax(0,1fr)_300px] 2xl:grid-cols-[400px_minmax(0,1fr)_340px]">
              {/* The timeline: right under the video; on wide screens under the video and the settings (the list runs down the left) */}
              <div className="order-2 min-w-0 xl:order-none xl:col-span-3 xl:col-start-1 xl:row-start-2">
                {vertical && (
                  <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-card px-3 py-2 shadow-sm" role="group" aria-label={t.whoBarLabel}>
                    {/* Who speaks from the playhead on: the time (typed, it moves the playhead) and one button per person */}
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <Users className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      {speakers.length === 0 ? (
                        <>
                          <AddPersonButton first onAdd={(name) => addPerson(name, true)} />
                          <span className="text-xs text-muted-foreground">{t.noPeopleHint}</span>
                        </>
                      ) : (
                        <>
                          <span className="text-xs text-muted-foreground">{t.atTime}</span>
                          <TimeInput label={t.playheadTime} value={formatTime(time, true)} onCommit={goTo} />
                          <span className="mr-1 text-xs text-muted-foreground">{t.startsSpeaking}</span>
                          {speakers.map((sp) => {
                            const on = shots[shotI]?.who === sp.id;
                            return (
                              <button key={sp.id} type="button" aria-pressed={on} onClick={() => speak(sp.id)} className={`flex h-8 max-w-40 items-center gap-1.5 rounded-full border-2 px-3 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none ${on ? `${personColour(sp.c)} border-foreground` : "border-transparent bg-foreground/[0.06] hover:bg-foreground/10"}`}>
                                {!on && <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${personDot(sp.c)}`} />}
                                <span className="truncate">{nameOf(sp)}</span>
                              </button>
                            );
                          })}
                          {speakers.length < MAX_PEOPLE ? <AddPersonButton onAdd={(name) => addPerson(name, true)} /> : <span className="text-xs text-muted-foreground" title={t.maxPeople}>{t.maxPeople}</span>}
                        </>
                      )}
                    </div>
                    {/* The framing of the person on screen now (all their parts), or of the whole video */}
                    <div className="ml-auto flex flex-wrap items-center gap-2" title={nowWho ? t.framingOfHint(nameOf(nowWho)) : undefined}>
                      <span className="w-32 truncate text-xs font-medium text-muted-foreground">{nowWho ? t.framingOf(nameOf(nowWho)) : t.framingAll}</span>
                      <div className="w-40"><PosPicker label={t.positionLabel} value={curPos.x} onPick={(x) => { remember(); setPos({ x }); }} /></div>
                      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Label htmlFor="subs-zoom" className="sr-only">{t.framingZoom}</Label>
                        <ZoomOut className="size-4 shrink-0" aria-hidden />
                        <input id="subs-zoom" type="range" min={100} max={MAX_ZOOM * 100} step={5} title={t.framingZoomHint} className="w-24 accent-primary" value={Math.round(curPos.zoom * 100)} onPointerDown={remember} onKeyDown={(e) => { if (e.key.startsWith("Arrow")) remember(); }} onChange={(e) => setPos({ zoom: clampZoom(Number(e.target.value) / 100) })} />
                        <ZoomIn className="size-4 shrink-0" aria-hidden />
                        <span className="w-10 text-right font-mono tabular-nums">{Math.round(curPos.zoom * 100)} %</span>
                      </span>
                    </div>
                  </div>
                )}
                <Timeline clips={clips} onClips={setClips} shots={vertical ? shown : null} speakers={speakers} onShots={setShots} onPartPerson={partPerson} onPartStart={partStart} onPartRemove={partRemove} duration={duration} time={time} cues={cues} selected={selected} peaks={peaks} onSeek={seek} onSelect={(id) => { leaveField(); setSelected(id); }} onChange={update} onDragStart={remember} onAdd={add} />
              </div>

              {/* The subtitles */}
              <Panel scroll className="order-3 xl:order-none xl:col-start-1 xl:row-start-1 xl:h-0 xl:min-h-full" step={vertical ? 3 : 2} title={t.listTitle} actions={
                <>
                  <IconButton label={t.importSrt} onClick={() => srtInput.current?.click()}><FileUp className="size-4" /></IconButton>
                  <IconButton label={t.example} onClick={example}><FlaskConical className="size-4" /></IconButton>
                </>
              }>
                <SettingsTabs ids={["captions", "cards"] as const} labels={{ captions: t.tabCaptions(captions.length), cards: t.tabCards(cards.length) }} tab={listTab} onTab={setListTab} label={t.listTitle} />
                <Button id="cue-add" variant="secondary" className="w-full gap-2" title={t.addHint} onClick={() => add()}>
                  <Plus className="size-4" /> {listTab === "captions" ? t.addCaption : t.addCue}
                  <kbd className="ml-auto rounded bg-foreground/10 px-1.5 font-mono text-[11px] text-muted-foreground">N</kbd>
                </Button>
                {listTab === "captions" ? (
                  captions.length === 0 ? (
                    <p className="rounded-xl bg-foreground/[0.04] p-4 text-sm text-muted-foreground">{t.noCaptions}</p>
                  ) : (
                    <ol className="space-y-1.5">
                      {captions.map((c, i) => (
                        <CaptionRow
                          key={c.id}
                          cue={c}
                          index={i}
                          chosen={selected === c.id}
                          active={time >= c.start && time < c.end}
                          onChoose={() => { setSelected(c.id); seek(c.start + 0.05); }}
                          onChange={(p) => update(c.id, p)}
                          onEditStart={remember}
                          onNext={() => add(c.end, "captions")}
                          onRemove={() => remove(c.id)}
                        />
                      ))}
                    </ol>
                  )
                ) : cards.length === 0 ? (
                  <p className="rounded-xl bg-foreground/[0.04] p-4 text-sm text-muted-foreground">{t.noCues}</p>
                ) : (
                  <ol className="space-y-2">
                    {cards.map((c, i) => (
                      <CueCard key={c.id} cue={c} index={i} open={selected === c.id} active={time >= c.start && time < c.end} onOpen={() => { setSelected(selected === c.id ? null : c.id); seek(Math.min(c.end - 0.05, c.start + 0.8)); }} onChange={(p) => update(c.id, p)} onEditStart={remember} onRemove={() => remove(c.id)} onCentre={() => centre(c.id)} duration={duration} />
                    ))}
                  </ol>
                )}
              </Panel>

              {/* The video with the live subtitles, and its toolbar */}
              <div className="order-1 min-w-0 space-y-2 xl:order-none xl:col-start-2 xl:row-start-1">
                <div className="grid place-items-center">
                  <div className="relative inline-block max-w-full overflow-hidden rounded-2xl bg-black shadow-lifted">
                    {clips.map((c) => (
                      <video key={c.id} ref={(el) => { if (el) videos.current.set(c.id, el); else videos.current.delete(c.id); }} src={c.url} playsInline preload="auto" aria-hidden className="pointer-events-none absolute inset-0 size-full object-cover opacity-0" onSeeked={() => setFrameTick((n) => n + 1)} onLoadedData={() => { syncVideos(timeRef.current, playing); setFrameTick((n) => n + 1); }} />
                    ))}
                    <canvas ref={canvasRef} width={info.width} height={info.height} title={`${t.dragCardHint} ${t.editHere}`} className={`block max-h-[60vh] w-auto max-w-full touch-none xl:max-h-[max(220px,calc(100dvh-28.25rem))] ${hover === "resize" ? "cursor-ew-resize" : hover === "move" ? "cursor-move" : "cursor-pointer"}`} onPointerDown={pressVideo} onDoubleClick={editOnVideo} onPointerMove={(e) => { const p = toVideo(e); const h = hitCue(p); setHover(onEdge(p, h) ? "resize" : h ? "move" : ""); }} onPointerLeave={() => setHover("")} />
                    {editing && <OnVideoEditor field={editing.field} cue={cues.find((q) => q.id === editing.id)} canvas={canvasRef.current} look={drawLook} onChange={(v) => update(editing.id, { [editing.field]: v })} onCaret={setCaret} onClose={() => setEditing(null)} />}
                    {progress !== null && (
                      <div className="absolute inset-0 grid place-items-center bg-black/70 p-6 text-white">
                        <div className="grid w-full max-w-xs gap-3 text-center">
                          <span className="text-sm font-medium">{t.making(Math.round(progress * 100))}</span>
                          <div className="h-1.5 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${progress * 100}%` }} /></div>
                          <Button variant="secondary" size="sm" className="justify-self-center" onClick={() => void cancelRef.current.cancel?.()}>{t.cancel}</Button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex justify-center">
                  <div className="inline-flex items-center gap-1 rounded-full bg-card p-1 pr-2 shadow-panel">
                    <button type="button" aria-label={playing ? t.pause : t.play} title={playing ? t.pause : t.play} onClick={toggle} className="grid size-9 place-items-center rounded-full bg-foreground text-background transition-transform hover:scale-105 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
                      {playing ? <Pause className="size-4" /> : <Play className="ml-0.5 size-4" />}
                    </button>
                    <span className="px-2 font-mono text-sm whitespace-nowrap tabular-nums">{formatTime(time, true)} <span className="text-muted-foreground">/ {formatTime(duration, true)}</span></span>
                    <span className="mx-1 h-5 w-px bg-foreground/10" aria-hidden />
                    <button type="button" title={!under && !clipAt(clips, time) ? t.splitWhy : t.splitHint} aria-disabled={!under && !clipAt(clips, time)} onClick={() => { if (under || clipAt(clips, time)) split(); }} className="flex h-8 items-center gap-1.5 rounded-full px-2.5 text-sm text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none aria-disabled:cursor-not-allowed aria-disabled:opacity-35 aria-disabled:hover:bg-transparent"><Scissors className="size-4" /><span className="hidden sm:inline">{t.split}</span></button>
                    <IconButton label={t.undo} onClick={undo}><Undo2 className="size-4" /></IconButton>
                    <IconButton label={t.redo} onClick={redo}><Redo2 className="size-4" /></IconButton>
                    <IconButton label={t.centreHint} why={t.centreWhy} disabled={!selected || !!cues.find((q) => q.id === selected && isCaption(q))} onClick={() => selected && centre(selected)}><AlignHorizontalJustifyCenter className="size-4" /></IconButton>
                  </div>
                </div>
              </div>

              {/* Look and export */}
              {/* In the vertical format the panels are taller than the video: this column then scrolls inside the video's height, so the timeline never moves down. */}
              <div className={`order-4 min-w-0 space-y-3 xl:order-none xl:col-start-3 xl:row-start-1 ${vertical ? "ol-scroll xl:h-0 xl:min-h-full xl:overflow-y-auto" : ""}`}>
                {/* The shape: as the video is, or vertical 9:16 (then the next panel says which part of the width shows). Always offered:
                    a video that is not exactly 9:16 (a square or 4:5 one) is cut at the sides too. */}
                <Panel step={1} title={t.formatTitle}>
                  <Choice label={t.format} value={vertical ? "vertical" : "same"} options={(["same", "vertical"] as const).map((id) => ({ id, label: t.formats[id], hint: t.formatHint[id], icon: id === "same" ? <RectangleHorizontal /> : <RectangleVertical /> }))} onChange={(v) => setVertical(v === "vertical")} />
                  {vertical && baseFrame && Math.abs(baseFrame.width / baseFrame.height - 9 / 16) < 0.01 && <p className="text-xs text-muted-foreground">{t.alreadyVertical}</p>}
                  {vertical && <SwitchRow id="subs-glide" label={t.glide} checked={glide} onChange={setGlide} />}
                </Panel>
                {vertical && (
                  <Panel step={2} title={t.whoTitle} actions={<IconButton label={t.exampleWho} onClick={exampleScript}><FlaskConical className="size-4" /></IconButton>}>
                    <p className="flex items-start gap-2 text-xs text-muted-foreground"><Users className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {t.whoIntro}</p>
                    <div className="space-y-1.5">
                      {speakers.length === 0 && <p className="rounded-lg bg-foreground/[0.04] p-3 text-xs text-muted-foreground">{t.noPeople}</p>}
                      {speakers.map((sp) => (
                        <div key={sp.id} className={`space-y-1.5 rounded-lg p-2 ring-1 transition-colors ${nowWho?.id === sp.id ? "bg-foreground/[0.08] ring-foreground/60" : "bg-foreground/[0.04] ring-transparent"}`}>
                          <div className="flex items-center gap-1.5">
                            <span aria-hidden className={`size-3 shrink-0 rounded-full ${personDot(sp.c)}`} />
                            <Label htmlFor={`who-${sp.id}`} className="sr-only">{t.personName}</Label>
                            <Input id={`who-${sp.id}`} className="h-8" placeholder={t.personName} value={sp.name} onFocus={remember} onChange={(e) => setPerson(sp.id, { name: e.target.value })} />
                            <IconButton label={t.removePerson} onClick={() => removePerson(sp.id)}><Trash2 className="size-4" /></IconButton>
                          </div>
                          <PosPicker label={t.positionLabel} value={sp.x} onPick={(x) => { remember(); setPerson(sp.id, { x }); }} />
                        </div>
                      ))}
                      {speakers.length < MAX_PEOPLE ? <NewPersonForm onAdd={(name) => addPerson(name)} /> : <p className="text-xs text-muted-foreground">{t.maxPeople}</p>}
                    </div>
                    <SwitchRow id="who-cards" label={t.nameCards} checked={nameCards} onChange={setNameCards} />
                  </Panel>
                )}
                <Panel step={vertical ? 4 : 3} title={t.exportTitle}>
                  <Choice label={t.quality} value={quality.id} options={QUALITIES.map((q) => ({ id: q.id, label: t.qualities[q.id], hint: t.qualityHint[q.id] }))} onChange={(id) => setQuality(QUALITIES.find((q) => q.id === id)!)} />
                  <SwitchRow id="subs-mark" label={t.watermark} checked={look.watermark} onChange={(watermark) => setLook({ ...look, watermark })} />
                  <SwitchRow id="subs-mute" label={t.mute} checked={mute} onChange={setMute} />
                  {out && baseFrame && <p className="text-xs text-muted-foreground">{vertical ? t.verticalNote(baseFrame.width, baseFrame.height) : t.sizeNote(info.width, info.height, out.width, out.height)} {mute ? t.soundOff : t.soundNote(info.audio)}</p>}
                </Panel>
              </div>
            </div>

          </>
        )}
      </div>
    </ToolShell>
  );
}

// One plain subtitle in the list: its number, its time (a click jumps there) and its text. Enter starts the next subtitle
// right after this one, so a whole talk can be typed in one go while the video is paused; Shift+Enter is a new line.
function CaptionRow({ cue, index, chosen, active, onChoose, onChange, onEditStart, onNext, onRemove }: { cue: Cue; index: number; chosen: boolean; active: boolean; onChoose: () => void; onChange: (p: Partial<Cue>) => void; onEditStart: () => void; onNext: () => void; onRemove: () => void }) {
  const id = `cue-${cue.id}`;
  return (
    <li className={`group flex items-start gap-2 rounded-xl p-2 transition-colors ${chosen ? "bg-foreground/[0.07] ring-1 ring-primary/50" : "bg-foreground/[0.04] hover:bg-foreground/[0.06]"}`}>
      <button type="button" onClick={onChoose} className="mt-1 flex shrink-0 flex-col items-start gap-0.5 text-left" title={t.captionJump}>
        <span className="relative grid size-6 place-items-center rounded-md bg-foreground/10 text-[11px] font-semibold text-muted-foreground">
          {index + 1}
          {active && <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-primary" aria-hidden />}
        </span>
      </button>
      <div className="min-w-0 flex-1 space-y-1">
        <button type="button" onClick={onChoose} className="font-mono text-[11px] text-muted-foreground hover:text-foreground">
          {formatTime(cue.start, true)} → {formatTime(cue.end, true)}
        </button>
        <Label htmlFor={`${id}-text`} className="sr-only">{t.fieldText}</Label>
        <Textarea
          id={`${id}-text`}
          rows={1}
          className="min-h-9 resize-none py-1.5"
          placeholder={t.captionPlaceholder}
          title={t.captionKeys}
          value={cue.text}
          onFocus={() => { onEditStart(); onChoose(); }}
          onChange={(e) => onChange({ text: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              onNext();
            }
          }}
        />
      </div>
      <IconButton label={t.remove} onClick={onRemove} className="opacity-60 group-hover:opacity-100"><Trash2 className="size-4" /></IconButton>
    </li>
  );
}

// One subtitle in the list (studio look): a soft tile without an outline; the fields say what they are inside them (placeholders),
// the chosen one has a red edge and a playing one a red dot. Open it for the title, name and role, and exact times.
function CueCard({ cue, index, open, active, duration, onOpen, onChange, onEditStart, onRemove, onCentre }: { cue: Cue; index: number; open: boolean; active: boolean; duration: number; onOpen: () => void; onChange: (p: Partial<Cue>) => void; onEditStart: () => void; onRemove: () => void; onCentre: () => void }) {
  const id = `cue-${cue.id}`;
  const num = (v: string, fallback: number) => (Number.isFinite(Number(v)) ? Math.min(duration, Math.max(0, Number(v))) : fallback);
  return (
    <li className={`group rounded-xl p-2.5 transition-colors ${open ? "bg-foreground/[0.07] ring-1 ring-primary/50" : "bg-foreground/[0.04] hover:bg-foreground/[0.06]"}`}>
      <div className="flex items-center gap-2">
        <span className="relative grid size-6 shrink-0 place-items-center rounded-md bg-foreground/10 text-[11px] font-semibold text-muted-foreground">
          {index + 1}
          {active && <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-primary" aria-hidden />}
        </span>
        <button type="button" className="min-w-0 flex-1 truncate text-left font-mono text-xs text-muted-foreground hover:text-foreground" onClick={onOpen}>
          {formatTime(cue.start, true)} → {formatTime(cue.end, true)}
        </button>
        <IconButton label={open ? t.close : t.more} onClick={onOpen}>{open ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}</IconButton>
        <IconButton label={t.remove} onClick={onRemove} className="opacity-60 group-hover:opacity-100"><Trash2 className="size-4" /></IconButton>
      </div>
      <Label htmlFor={`${id}-text`} className="sr-only">{t.fieldText}</Label>
      <Textarea id={`${id}-text`} rows={2} className="mt-2 min-h-14 resize-none" placeholder={t.fieldText} value={cue.text} onChange={(e) => onChange({ text: e.target.value })} onFocus={() => { onEditStart(); if (!open) onOpen(); }} />
      {open && (
        <div className="mt-2 grid gap-2">
          <Label htmlFor={`${id}-title`} className="sr-only">{t.fieldTitle}</Label>
          <Input id={`${id}-title`} placeholder={t.fieldTitle} value={cue.title} onChange={(e) => onChange({ title: e.target.value })} onFocus={onEditStart} />
          <div className="grid grid-cols-2 gap-2">
            <Label htmlFor={`${id}-name`} className="sr-only">{t.fieldName}</Label>
            <Input id={`${id}-name`} placeholder={t.fieldName} value={cue.name} onChange={(e) => onChange({ name: e.target.value })} onFocus={onEditStart} />
            <Label htmlFor={`${id}-role`} className="sr-only">{t.fieldRole}</Label>
            <Input id={`${id}-role`} placeholder={t.fieldRole} value={cue.role} onChange={(e) => onChange({ role: e.target.value })} onFocus={onEditStart} />
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Label htmlFor={`${id}-start`} className="sr-only">{t.start}</Label>
            <Input id={`${id}-start`} type="number" step={0.1} min={0} title={t.start} className="h-8 w-20 font-mono text-xs" value={cue.start.toFixed(1)} onChange={(e) => { const v = num(e.target.value, cue.start); onChange({ start: Math.min(v, cue.end - 0.2) }); }} />
            →
            <Label htmlFor={`${id}-end`} className="sr-only">{t.end}</Label>
            <Input id={`${id}-end`} type="number" step={0.1} min={0} title={t.end} className="h-8 w-20 font-mono text-xs" value={cue.end.toFixed(1)} onChange={(e) => { const v = num(e.target.value, cue.end); onChange({ end: Math.max(v, cue.start + 0.2) }); }} />
            <span>s</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Label htmlFor={`${id}-width`} className="text-xs font-normal">{t.width}</Label>
            <Input id={`${id}-width`} type="number" min={320} max={952} step={8} placeholder={String(DEFAULT_WIDTH)} title={t.widthHint} className="h-8 w-20 font-mono text-xs" value={cue.width ?? ""} onFocus={onEditStart} onChange={(e) => onChange({ width: e.target.value === "" ? undefined : Number(e.target.value) })} />
            <span>px</span>
            <Button variant="outline" size="sm" className="ml-auto h-8 gap-1.5 text-xs" title={t.centreHint} onClick={onCentre}>
              <AlignHorizontalJustifyCenter className="size-3.5" /> {t.centre}
            </Button>
          </div>
          {(cue.x !== undefined || cue.width !== undefined) && (
            <Button variant="ghost" size="sm" className="-ml-2 h-7 justify-self-start text-xs" onClick={() => { onEditStart(); onChange({ x: undefined, y: undefined, width: undefined }); }}>
              {t.resetPlace}
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

// A time typed by hand (0:12, 1:05 or plain seconds). It shows `value` (it follows the playhead) until it is typed in; the typed
// time is taken at Enter or when the field is left, and Esc gives it up. Fixed width, so nothing beside it moves.
function TimeInput({ label, value, onCommit }: { label: string; value: string; onCommit: (text: string) => boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const done = () => {
    if (draft !== null && draft.trim() && draft.trim() !== value) onCommit(draft);
    setDraft(null);
  };
  return (
    <Input
      aria-label={label}
      title={label}
      inputMode="decimal"
      className="h-8 w-[4.75rem] px-2 text-center font-mono text-sm tabular-nums"
      value={draft ?? value}
      onFocus={(e) => { setDraft(value); e.currentTarget.select(); }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={done}
      onKeyDown={(e) => {
        if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); }
        else if (e.key === "Escape") { setDraft(null); e.currentTarget.blur(); }
      }}
    />
  );
}

// The colours of the people (on the timeline and the buttons): five brand tones that tell apart, never the red of the buttons.
// Light tones carry black text, dark ones white (steps 50-500 black, 600 and up white).
const PERSON_COLOURS = ["bg-yellow-300 text-black", "bg-ink-400 text-black", "bg-red-300 text-black", "bg-yellow-600 text-white", "bg-ink-600 text-white"] as const;
const PERSON_DOTS = ["bg-yellow-300", "bg-ink-400", "bg-red-300", "bg-yellow-600", "bg-ink-600"] as const;
const personColour = (c?: number) => PERSON_COLOURS[(c ?? 0) % PERSON_COLOURS.length];
const personDot = (c?: number) => PERSON_DOTS[(c ?? 0) % PERSON_DOTS.length];

// A name and an Add button: a person is added only when the name is confirmed (Enter or Add).
function NewPersonForm({ onAdd, autoFocus }: { onAdd: (name: string) => void; autoFocus?: boolean }) {
  const [name, setName] = useState("");
  const add = () => {
    if (!name.trim()) return;
    onAdd(name);
    setName("");
  };
  return (
    <form className="flex items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); add(); }}>
      <Label htmlFor={autoFocus ? "who-new-bar" : "who-new"} className="sr-only">{t.personName}</Label>
      <Input id={autoFocus ? "who-new-bar" : "who-new"} autoFocus={autoFocus} className="h-8" placeholder={t.personName} value={name} onChange={(e) => setName(e.target.value)} />
      <Button type="submit" size="sm" variant="outline" className="gap-1" disabled={!name.trim()}><UserPlus className="size-4" /> {t.personAdd}</Button>
    </form>
  );
}

// + Person in the bar: a small window with the name; the new person starts speaking at the playhead.
function AddPersonButton({ first, onAdd }: { first?: boolean; onAdd: (name: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant={first ? "default" : "outline"} size="sm" className="gap-1.5 rounded-full"><UserPlus className="size-4" /> {first ? t.addFirstPerson : t.personShort}</Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80">
        <NewPersonForm autoFocus onAdd={(name) => { onAdd(name); setOpen(false); }} />
      </PopoverContent>
    </Popover>
  );
}

// The five ready-made positions as five small buttons; each shows where the window of the picture stands (left, between left and
// centre, centre, ...). The nearest one lights up.
function PosPicker({ label, value, onPick }: { label: string; value: number; onPick: (x: number) => void }) {
  const near = Math.round(Math.min(1, Math.max(0, value)) * 4);
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-5 gap-1">
      {POSITIONS.map((x, i) => {
        // the nearest of the five lights up, so a place set by dragging still shows in the buttons
        const on = i === near;
        return (
          <button key={x} type="button" role="radio" aria-checked={on} aria-label={t.positions[i]} title={t.positions[i]} onClick={() => onPick(x)} className={`grid h-8 place-items-center rounded-lg px-1.5 transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none ${on ? "bg-foreground/15 ring-1 ring-foreground/30" : "bg-foreground/[0.06] hover:bg-foreground/10"}`}>
            <span aria-hidden className="relative block h-3 w-full rounded-[3px] bg-foreground/20">
              <span className={`absolute inset-y-0 rounded-[3px] ${on ? "bg-foreground" : "bg-foreground/60"}`} style={{ width: "32%", left: `${x * 68}%` }} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

// Studio parts: a panel without an outline (a soft shade tells it apart) and a small icon button with a tooltip.
// `scroll`: the content scrolls inside the panel's padding (the panel keeps its round corners; the scrollbar's room is always
// kept, so nothing moves when it appears).
function Panel({ step, title, actions, className = "", scroll, children }: { step?: number; title: string; actions?: React.ReactNode; className?: string; scroll?: boolean; children: React.ReactNode }) {
  return (
    <section className={`flex min-w-0 flex-col gap-3 rounded-2xl bg-card p-4 ${className}`}>
      <div className="flex items-center gap-2">
        <h2 className="flex flex-1 items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          {step !== undefined && <span className="grid size-5 shrink-0 place-items-center rounded-full bg-foreground/10 text-[11px] font-semibold tracking-normal text-foreground">{step}</span>}
          {title}
        </h2>
        {actions}
      </div>
      <div className={scroll ? "ol-scroll -mx-2 -my-1.5 min-h-0 flex-1 space-y-3 overflow-y-auto py-1.5 pr-0.5 pl-2" : "space-y-3"}>{children}</div>
    </section>
  );
}

// A disabled one stays hoverable (aria-disabled, not disabled), so its tooltip can say why it cannot be used now (`why`).
function IconButton({ label, why, onClick, disabled, className = "", children }: { label: string; why?: string; onClick: () => void; disabled?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={disabled && why ? why : label} aria-disabled={disabled || undefined} onClick={() => { if (!disabled) onClick(); }} className={`grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none aria-disabled:cursor-not-allowed aria-disabled:opacity-35 aria-disabled:hover:bg-transparent ${className}`}>
      {children}
    </button>
  );
}

// The keyboard keys, as a short list behind one button (instead of a long line of small text).
function KeysButton() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="h-7 gap-1.5 px-2 text-xs text-muted-foreground"><Keyboard className="size-4" /> {t.keys}</Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80">
        <dl className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5 text-sm">
          {t.keyList.map(([k, what]) => (
            <div key={k} className="contents">
              <dt><kbd className="rounded bg-foreground/10 px-1.5 py-0.5 font-mono text-xs">{k}</kbd></dt>
              <dd className="text-muted-foreground">{what}</dd>
            </div>
          ))}
        </dl>
      </PopoverContent>
    </Popover>
  );
}

// Editing a part of a card right on the video. The text you see is the canvas drawing itself (the same as the finished video),
// so nothing changes its look while typing; this text box is invisible and only takes the typing, the caret keys and the clicks.
// It reports where the caret is, and the canvas draws it. Enter or Esc closes it; Shift+Enter starts a new line.
function OnVideoEditor({ field, cue, canvas, look, onChange, onCaret, onClose }: { field: Block["kind"]; cue: Cue | undefined; canvas: HTMLCanvasElement | null; look: SubsLook; onChange: (v: string) => void; onCaret: (i: number) => void; onClose: () => void }) {
  const box = useRef<HTMLTextAreaElement>(null);
  // Laid out again when the video changes size on the screen (window resized, panels moved).
  const [, relayout] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!canvas) return;
    const ro = new ResizeObserver(relayout);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [canvas]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);
  if (!cue || !canvas) return null;
  const b = cueBlocks(canvas.getContext("2d")!, cue, canvas.width, canvas.height, look).find((p) => p.kind === field);
  const k = canvas.getBoundingClientRect().width / canvas.width; // video pixels to screen pixels
  const names = { title: t.fieldTitle, text: t.fieldText, name: t.fieldName, role: t.fieldRole };
  const report = (el: HTMLTextAreaElement) => onCaret(el.selectionEnd);
  return (
    <textarea
      ref={box}
      aria-label={names[field]}
      className="absolute z-10 block resize-none overflow-hidden border-0 bg-transparent p-0 text-transparent caret-transparent outline-none selection:bg-transparent"
      style={b ? { left: b.x * k, top: b.y * k, width: b.w * k, height: b.h * k } : { left: 0, top: 0, width: 1, height: 1 }}
      value={cue[field]}
      onChange={(e) => {
        onChange(e.target.value);
        report(e.target);
      }}
      onSelect={(e) => report(e.currentTarget)}
      onKeyUp={(e) => report(e.currentTarget)}
      onClick={(e) => report(e.currentTarget)}
      onBlur={onClose}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape" || (e.key === "Enter" && !e.shiftKey)) {
          e.preventDefault();
          onClose();
        }
      }}
    />
  );
}

// The timeline: thin rows (a block is 22 px high, 4 px apart): the clips, the plain subtitles, then one row per card. It keeps
// one height (seven rows show: the clips, the subtitles and five cards); with more cards the rows scroll inside it, so the
// video above never gets smaller.
const LANE_H = 26;
const HEAD_H = 62; // time marks and the sound wave, always in view
const ROWS_SHOWN = 7;

// The timeline: time marks, the sound wave (where people speak), the subtitles as blocks and the playhead.
// Click to jump, double-click an empty place to add a subtitle there, drag a block to move it, drag its ends to make it longer or shorter.
function Timeline({ clips, onClips, shots, speakers, onShots, onPartPerson, onPartStart, onPartRemove, duration, time, cues, selected, peaks, onSeek, onSelect, onChange, onDragStart, onAdd }: { clips: Clip[]; onClips: (cs: Clip[]) => void; shots: Shot[] | null; speakers: Speaker[]; onShots: (s: Shot[]) => void; onPartPerson: (id: string, who: string) => void; onPartStart: (id: string, text: string) => boolean; onPartRemove: (id: string) => void; duration: number; time: number; cues: Cue[]; selected: string | null; peaks: Float32Array | null; onSeek: (s: number) => void; onSelect: (id: string) => void; onChange: (id: string, p: Partial<Cue>) => void; onDragStart: () => void; onAdd: (at: number) => void }) {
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

// One step of undo: the subtitles and the clips as they were.
type Snap = { cues: Cue[]; clips: Clip[]; shots: Shot[]; speakers: Speaker[] };
// A video file's key (for its sound wave, shared by every clip cut from it).
const fileKey = (f: File) => `${f.name}:${f.size}:${f.lastModified}`;

// Work kept in this browser, one entry per video (its name and size): the subtitles and the look. Never the video itself.
type Reframe = { vertical: boolean; glide: boolean; shots: Shot[]; speakers?: Speaker[]; nameCards?: boolean };
const keptKey = (f: File) => `ol-subs:${f.name}:${f.size}`;
function loadKept(f: File): { cues: Cue[]; look?: SubsLook; reframe?: Reframe } | null {
  try {
    const raw = localStorage.getItem(keptKey(f));
    return raw ? (JSON.parse(raw) as { cues: Cue[]; look?: SubsLook; reframe?: Reframe }) : null;
  } catch {
    return null;
  }
}
function saveKept(f: File, data: { cues: Cue[]; look: SubsLook; reframe: Reframe }) {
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
