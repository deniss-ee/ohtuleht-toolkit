import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { AlignHorizontalJustifyCenter, Users, RectangleHorizontal, RectangleVertical, ZoomIn, ZoomOut, Download, FileText, FileUp, FlaskConical, Loader2, Pause, Play, Plus, Redo2, Scissors, Trash2, Undo2, Video } from "lucide-react";
import { toast } from "sonner";
import { SwitchRow } from "@/components/editor/FormParts";
import { Choice } from "@/components/editor/Fields";
import { SettingsTabs } from "@/components/editor/SettingsTabs";
import { ToolShell, type ToolProblem } from "@/components/editor/ToolShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ui, videoSubs as t } from "@/content";
import { formatSize } from "@/lib/format";
import { caretAt, cardHasText, isCaption, lookFor, newCaption, newId, cardWidth, cueBlocks, cueBounds, restTime, type Block, migrateLook, safeZone, DEFAULT_LOOK, drawSubs, exampleCues, formatTime, fromSrt, newCue, outputSize, QUALITIES, setWatermark, SUB_FONT, sortCues, toSrt, type Cue, type ExportQuality, type SubsLook, type VideoInfo } from "@/lib/subs";
import { activeAt, appendAt, clipAt, drawCover, joinPeaks, splitClip, totalDuration, type Clip } from "@/lib/clips";
import { cleanShot, clampX, clampZoom, dropPerson, framed, freeColour, freePlace, givePart, MAX_PEOPLE, migrate, parseTime, speakAt, tidy, type Speaker, fitShots, MAX_ZOOM, moveCut, positionAt, posOf, removeCut, setPosition, shotIndexAt, startShots, VERTICAL, type Pos, type Shot } from "@/lib/reframe";
import { download } from "@/formats/banner/zip";
import markUrl from "@/assets/subs-watermark.svg";
import { CaptionRow, CueCard } from "@/components/video/TextList";
import { AddPersonButton, NewPersonForm, PersonChip, personDot, PosPicker, TimeInput } from "@/components/video/People";
import { Panel, IconButton } from "@/components/video/Parts";
import { OnVideoEditor } from "@/components/video/OnVideoEditor";
import { Timeline } from "@/components/video/Timeline";

// The video library (about 140 KB) loads when a video is chosen, not with the page.
const exporter = () => import("@/lib/subsExport");
const clipsExporter = () => import("@/lib/clipsExport");

// Tool: subtitles on a short video (docs/VIDEO-EDITOR.md). The subtitle list on the left, the video with the live subtitles in the
// middle, the look and the export on the right, the timeline across the bottom. Everything happens in the browser.
export function VideoEditor({ onBack }: { onBack: () => void }) {
  // The clips of the project, in order (docs/VIDEO-EDITOR-PLAN.md): one video, or several put together one after another.
  const [clips, setClips] = useState<Clip[]>([]);
  const clipsRef = useRef<Clip[]>([]);
  clipsRef.current = clips;
  const file = clips[0]?.file ?? null;
  // The subtitles are kept in the browser under the video the project started with. Removing or moving it later must not
  // file them under another video (that would replace what was saved for that one).
  const keptFile = useRef<File | null>(null);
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
  // Leaving the page: a running export stops (it would download out of nowhere later) and the videos are let go.
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
      void cancelRef.current.cancel?.();
      for (const c of clipsRef.current) URL.revokeObjectURL(c.url);
    };
  }, []);
  // Closing the tab loses the videos and how they were cut together (only the subtitles are kept): ask first.
  const hasClips = clips.length > 0;
  useEffect(() => {
    if (!hasClips) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasClips]);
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
      keptFile.current = made[0]!.file;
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
    const under = keptFile.current;
    if (file && under && !saveKept(under, { cues, look, reframe: { vertical, glide, shots, speakers, nameCards } })) toast.error(t.notKept, { id: "subs-not-kept", duration: 10000 });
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
  const lastDuration = useRef(0);
  useEffect(() => {
    const shorter = duration < lastDuration.current;
    lastDuration.current = duration;
    // Only when the video got shorter: a saved project opened one video at a time keeps the cuts of the ones still to come.
    if (!shorter) return;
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
      return [...rest, ...nameCardsFor(shots, speakers, duration, cs.filter((c) => c.auto))];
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
      const one = !vertical && clips.length === 1 && clips[0]!.at < 0.001 && clips[0]!.in < 0.001 && clips[0]!.out > clips[0]!.info.duration - 0.001;
      const blob = one
        ? await (await exporter()).exportVideo(clips[0]!.file, filled, look, quality, (p) => setProgress(p), cancelRef.current, mute)
        : await (await clipsExporter()).exportClips(clips, info!, filled, look, quality, (p) => setProgress(p), cancelRef.current, mute, vertical ? (at) => positionAt(shown, at, glide) : undefined, Math.max(1, ...shown.map((q) => posOf(q).zoom)));
      if (!open.current) return;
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
    const loaded = fromSrt(readText(await f.arrayBuffer()));
    if (!loaded.length) return void toast.error(t.srtEmpty);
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
      actions={info ? <Button variant="outline" size="sm" className="gap-2" title={t.addVideosHint} onClick={() => fileInput.current?.click()}><Plus className="size-4" /> {t.addVideos}</Button> : undefined}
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
            title={t.browserNote}
            className="mx-auto mt-6 grid w-full max-w-2xl place-items-center gap-3 rounded-2xl border-2 border-dashed border-foreground/15 bg-card/60 px-6 py-16 text-center shadow-panel transition-colors hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <span className="grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary"><Video className="size-7" /></span>
            <span className="text-lg font-semibold">{t.dropTitle}</span>
            <span className="max-w-md text-sm text-muted-foreground">{t.dropText}</span>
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
                        <AddPersonButton first onAdd={(name) => addPerson(name, true)} />
                      ) : (
                        <>
                          <span className="text-xs text-muted-foreground">{t.atTime}</span>
                          <TimeInput label={t.playheadTime} value={formatTime(time, true)} onCommit={goTo} />
                          <span className="mr-1 text-xs text-muted-foreground">{t.startsSpeaking}</span>
                          {speakers.map((sp) => <PersonChip key={sp.id} name={nameOf(sp)} c={sp.c} on={shots[shotI]?.who === sp.id} onClick={() => speak(sp.id)} />)}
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
                  <Choice label={t.format} value={vertical ? "vertical" : "same"} options={(["same", "vertical"] as const).map((id) => ({ id, label: t.formats[id], tip: t.formatHint[id], icon: id === "same" ? <RectangleHorizontal /> : <RectangleVertical /> }))} onChange={(v) => setVertical(v === "vertical")} />
                  {vertical && baseFrame && Math.abs(baseFrame.width / baseFrame.height - 9 / 16) < 0.01 && <p className="text-xs text-muted-foreground">{t.alreadyVertical}</p>}
                  {vertical && <SwitchRow id="subs-glide" label={t.glide} checked={glide} onChange={setGlide} />}
                </Panel>
                {vertical && (
                  <Panel step={2} title={t.whoTitle} actions={<IconButton label={t.exampleWho} onClick={exampleScript}><FlaskConical className="size-4" /></IconButton>}>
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
                  <Choice label={t.quality} value={quality.id} options={QUALITIES.map((q) => ({ id: q.id, label: t.qualities[q.id], tip: t.qualityHint[q.id] }))} onChange={(id) => setQuality(QUALITIES.find((q) => q.id === id)!)} />
                  <SwitchRow id="subs-mark" label={t.watermark} checked={look.watermark} onChange={(watermark) => setLook({ ...look, watermark })} />
                  <SwitchRow id="subs-mute" label={t.mute} checked={mute} onChange={setMute} />
                  {out && <p className="text-xs text-muted-foreground">{vertical ? t.outNote(1080, 1920, !mute && info.audio !== null) : t.outNote(out.width, out.height, !mute && info.audio !== null)}</p>}
                </Panel>
              </div>
            </div>

          </>
        )}
      </div>
    </ToolShell>
  );
}

// One step of undo: the subtitles and the clips as they were.
type Snap = { cues: Cue[]; clips: Clip[]; shots: Shot[]; speakers: Speaker[] };
// A video file's key (for its sound wave, shared by every clip cut from it).
const fileKey = (f: File) => `${f.name}:${f.size}:${f.lastModified}`;

// Work kept in this browser, one entry per video (its name and size): the subtitles and the look. Never the video itself.
// One card where each person first speaks. A card that is already there keeps its place, role and text; its times too,
// unless the cut it belongs to was moved.
function nameCardsFor(shots: Shot[], speakers: Speaker[], duration: number, old: Cue[]): Cue[] {
  const seen = new Set<string>();
  const cards: Cue[] = [];
  shots.forEach((q, i) => {
    const name = q.who ? speakers.find((p) => p.id === q.who)?.name.trim() : "";
    if (!q.who || !name || seen.has(q.who) || q.at >= duration) return;
    seen.add(q.who);
    const end = Math.max(Math.min(q.at + 3, shots[i + 1]?.at ?? duration, duration), q.at + 0.5);
    const was = old.find((c) => c.who === q.who) ?? old.find((c) => !c.who && c.name === name);
    if (!was) cards.push({ ...newCue(q.at, end), name, auto: true, who: q.who, cut: q.at });
    else cards.push({ ...was, name, who: q.who, cut: q.at, ...(was.cut === undefined || was.cut === q.at ? {} : { start: q.at, end }) });
  });
  return cards;
}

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
// false: storage is full or blocked, the work stays only in the page
function saveKept(f: File, data: { cues: Cue[]; look: SubsLook; reframe: Reframe }): boolean {
  try {
    localStorage.setItem(keptKey(f), JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

// Subtitle files are usually UTF-8; older Windows ones use the Baltic code page.
function readText(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("windows-1257").decode(buffer);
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
