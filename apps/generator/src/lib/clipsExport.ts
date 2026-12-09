// Video editor: the export of several clips (docs/VIDEO-EDITOR-PLAN.md, step 2). One clip as it was brought in (no trim) goes the
// quick way (subsExport.exportVideo: the file is re-encoded frame by frame with the subtitles drawn on). Several clips, or a
// trimmed one, are put together here: every frame of the result is drawn on a canvas (the clip under the playhead, two during a
// crossfade, then the subtitles) and encoded as H.264; the sound of the clips is mixed with the same fades and encoded as AAC.
// The picture has the shape of the video the project started with (at most 1080 px on the short side); a clip of another shape
// fills the frame (cut at the sides; `position` says for each moment which part of the width shows: the vertical reframe). 30 frames per second. Loaded with the page's other video code, only when a video is chosen.
import { AudioBufferSink, AudioBufferSource, BlobSource, BufferTarget, canEncodeAudio, canEncodeVideo, CanvasSink, CanvasSource, ConversionCanceledError, Input, MATROSKA, MP4, Mp4OutputFormat, Output, QTFF, Quality, WEBM, type WrappedCanvas } from "mediabunny";
import { activeAt, drawCover, fadesOf, totalDuration, type Clip } from "@/lib/clips";
import type { Pos } from "@/lib/reframe";
import { drawSubs, outputSize, type Cue, type ExportQuality, type SubsLook } from "@/lib/subs";

const FORMATS = [MP4, QTFF, WEBM, MATROSKA];
const AUDIO_BITRATE = 160_000;
const FPS = 30;

// Reads one clip's frames in order and answers "the frame for this moment of the file", keeping only the latest frame.
class FrameCursor {
  private it: AsyncGenerator<WrappedCanvas, void, unknown>;
  private cur: WrappedCanvas | null = null;
  private next: WrappedCanvas | null = null;
  private done = false;
  constructor(sink: CanvasSink, from: number, to: number) {
    this.it = sink.canvases(from, to);
  }
  async at(t: number): Promise<WrappedCanvas | null> {
    while (!this.done) {
      if (!this.next) {
        const r = await this.it.next();
        if (r.done) {
          this.done = true;
          break;
        }
        this.next = r.value;
      }
      if (this.next.timestamp <= t + 1e-4) {
        this.cur = this.next;
        this.next = null;
      } else break;
    }
    return this.cur ?? this.next;
  }
  async close() {
    await this.it.return();
  }
}

export async function exportClips(clips: Clip[], frame: { width: number; height: number }, cues: Cue[], look: SubsLook, quality: ExportQuality, onProgress: (p: number) => void, signal: { cancel?: () => Promise<void> }, mute = false, position?: (t: number) => Pos, maxZoom = 1): Promise<Blob> {
  const first = clips[0];
  if (!first) throw new Error("no-video");
  const size = outputSize(frame.width, frame.height);
  const videoQuality = new Quality({ bitrate: quality.videoBitrate });
  if (!(await canEncodeVideo("avc", { ...size, quality: videoQuality }))) throw new Error("no-h264");
  const total = totalDuration(clips);
  let canceled = false;
  signal.cancel = async () => {
    canceled = true;
  };
  const stop = () => {
    if (canceled) throw new ConversionCanceledError();
  };

  // Every clip reads its file on its own (a file used by two clips is opened twice: simple, and the files are short).
  const inputs = clips.map((c) => new Input({ formats: FORMATS, source: new BlobSource(c.file) }));

  // Sound first: every clip's sound in one mix, with the fades of the joins, 48 kHz stereo.
  const soundTracks = mute ? [] : await Promise.all(inputs.map((i) => i.getPrimaryAudioTrack()));
  let mixed: AudioBuffer | null = null;
  if (soundTracks.some(Boolean)) {
    if (!(await canEncodeAudio("aac", { numberOfChannels: 2, sampleRate: 48000, quality: new Quality({ bitrate: AUDIO_BITRATE }) }))) throw new Error("no-aac");
    const mix = new OfflineAudioContext(2, Math.max(1, Math.ceil(total * 48000)), 48000);
    for (let i = 0; i < clips.length; i++) {
      stop();
      const c = clips[i]!;
      const track = soundTracks[i];
      if (!track) continue;
      const start = c.at;
      const len = c.out - c.in;
      const { fadeIn, soundOut: fadeOut } = fadesOf(clips, c);
      const gain = mix.createGain();
      gain.connect(mix.destination);
      gain.gain.setValueAtTime(fadeIn > 0 ? 0 : 1, start);
      if (fadeIn > 0) gain.gain.linearRampToValueAtTime(1, start + fadeIn);
      if (fadeOut > 0) {
        gain.gain.setValueAtTime(1, start + len - fadeOut);
        gain.gain.linearRampToValueAtTime(0, start + len);
      }
      for await (const w of new AudioBufferSink(track).buffers(c.in, c.out)) {
        const from = Math.max(w.timestamp, c.in);
        const until = Math.min(w.timestamp + w.duration, c.out);
        if (until <= from) continue;
        const src = mix.createBufferSource();
        src.buffer = w.buffer;
        src.connect(gain);
        src.start(start + (from - c.in), from - w.timestamp, until - from);
      }
      onProgress(0.1 * ((i + 1) / clips.length));
    }
    mixed = await mix.startRendering();
  }

  // Then the picture, frame by frame.
  const canvas = new OffscreenCanvas(size.width, size.height);
  const ctx = canvas.getContext("2d")!;
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  const videoSource = new CanvasSource(canvas, { codec: "avc", quality: videoQuality });
  output.addVideoTrack(videoSource, { frameRate: FPS });
  const audioSource = mixed ? new AudioBufferSource({ codec: "aac", quality: new Quality({ bitrate: AUDIO_BITRATE }) }) : null;
  if (audioSource) output.addAudioTrack(audioSource);
  await output.start();
  if (audioSource && mixed) await audioSource.add(mixed);

  // A reader per clip, opened when the clip comes on screen and closed after it.
  const tracks = await Promise.all(inputs.map((i) => i.getPrimaryVideoTrack()));
  const cursors = new Map<string, FrameCursor>();
  try {
    const frames = Math.max(1, Math.round(total * FPS));
    for (let f = 0; f < frames; f++) {
      if (canceled) {
        await output.cancel();
        throw new ConversionCanceledError();
      }
      const t = f / FPS;
      const on = activeAt(clips, t);
      for (const [i, cur] of cursors) {
        if (!on.some((a) => a.clip.id === i)) {
          await cur.close();
          cursors.delete(i);
        }
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, size.width, size.height);
      for (const a of on) {
        const track = tracks[clips.indexOf(a.clip)];
        if (!track) continue;
        let cur = cursors.get(a.clip.id);
        if (!cur) {
          // Frames already scaled to cover the output: less to draw for each frame.
          const vw = await track.getDisplayWidth();
          const vh = await track.getDisplayHeight();
          const s = Math.max(size.width / vw, size.height / vh);
          // Zoomed in, the frames are read larger (never beyond the video's own size), so the picture stays sharp.
          const k = Math.min(maxZoom, Math.max(1, 1 / s));
          cur = new FrameCursor(new CanvasSink(track, { width: Math.round(vw * s * k), height: Math.round(vh * s * k), fit: "fill" }), a.clip.in, a.clip.out);
          cursors.set(a.clip.id, cur);
        }
        const frame = await cur.at(a.src);
        if (!frame) continue;
        ctx.globalAlpha = a.mix;
        const p = position ? position(t) : null;
        drawCover(ctx, frame.canvas, frame.canvas.width, frame.canvas.height, size.width, size.height, p?.x ?? 0.5, p?.y ?? 0.5, p?.zoom ?? 1);
      }
      ctx.globalAlpha = 1;
      drawSubs(ctx, size.width, size.height, t, cues, look);
      await videoSource.add(t, 1 / FPS);
      onProgress(0.1 + 0.9 * ((f + 1) / frames));
    }
  } finally {
    for (const cur of cursors.values()) await cur.close();
  }
  await output.finalize();
  const buffer = (output.target as BufferTarget).buffer;
  if (!buffer) throw new Error("empty");
  return new Blob([buffer], { type: "video/mp4" });
}
