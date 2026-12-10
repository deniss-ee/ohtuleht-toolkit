// Video subtitles: the export. The video is read, every frame gets the subtitles drawn on it (drawSubs, the same as the preview),
// and the result is written as an optimised MP4, all in the browser (WebCodecs, through the Mediabunny library). Nothing is uploaded.
// Settings follow the owner's HandBrake preset "OL" (H.264 High, average 2250 kbit/s, AAC 160 kbit/s, keep the size, never upscale),
// with the size capped at 1080 px on the short side (what Instagram and the site show).
import { BlobSource, BufferTarget, canEncodeAudio, canEncodeVideo, Conversion, Input, MATROSKA, MP4, Mp4OutputFormat, Output, QTFF, Quality, WEBM } from "mediabunny";
import { drawSubs, outputSize, type Cue, type ExportQuality, type SubsLook, type VideoInfo } from "@/lib/subs";

// Only the video files people bring (MP4 from phones and cameras, MOV from iPhones, WebM, MKV): a smaller download than every format.
const FORMATS = [MP4, QTFF, WEBM, MATROSKA];

const AUDIO_BITRATE = 160_000;

export async function readInfo(file: File): Promise<VideoInfo> {
  const input = new Input({ formats: FORMATS, source: new BlobSource(file) });
  const video = await input.getPrimaryVideoTrack();
  if (!video) throw new Error("no-video");
  const audio = await input.getPrimaryAudioTrack();
  return { width: await video.getDisplayWidth(), height: await video.getDisplayHeight(), duration: await input.computeDuration(), audio: audio ? await audio.getCodec() : null };
}

export type ExportProblem = "no-video" | "no-h264" | "no-aac" | "no-sound";

export async function exportVideo(
  file: File,
  cues: Cue[],
  look: SubsLook,
  quality: ExportQuality,
  onProgress: (p: number) => void,
  signal: { cancel?: () => Promise<void> },
  mute = false, // leave the sound out
): Promise<Blob> {
  const input = new Input({ formats: FORMATS, source: new BlobSource(file) });
  const video = await input.getPrimaryVideoTrack();
  if (!video) throw new Error("no-video" satisfies ExportProblem);
  const size = outputSize(await video.getDisplayWidth(), await video.getDisplayHeight());
  if (!(await canEncodeVideo("avc", { ...size, quality: new Quality({ bitrate: quality.videoBitrate }) }))) throw new Error("no-h264" satisfies ExportProblem);
  const audioTrack = await input.getPrimaryAudioTrack();
  const audioCodec = audioTrack ? await audioTrack.getCodec() : null;
  // Sound: AAC is copied as it is (no quality lost, nothing to do); anything else becomes AAC 160 kbit/s.
  const audioOk = mute || !audioTrack || audioCodec === "aac" || (await canEncodeAudio("aac", { numberOfChannels: 2, sampleRate: 48000, quality: new Quality({ bitrate: AUDIO_BITRATE }) }));
  if (!audioOk) throw new Error("no-aac" satisfies ExportProblem);

  let ctx: OffscreenCanvasRenderingContext2D | null = null;
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  const conversion = await Conversion.init({
    input,
    output,
    video: {
      codec: "avc",
      width: size.width,
      height: size.height,
      fit: "contain",
      quality: new Quality({ bitrate: quality.videoBitrate }),
      forceTranscode: true,
      process: (sample) => {
        if (!ctx) ctx = new OffscreenCanvas(sample.displayWidth, sample.displayHeight).getContext("2d")!;
        sample.draw(ctx, 0, 0);
        drawSubs(ctx, ctx.canvas.width, ctx.canvas.height, sample.timestamp, cues, look);
        return ctx.canvas;
      },
    },
    audio: mute ? { discard: true } : audioTrack && audioCodec !== "aac" ? { codec: "aac", quality: new Quality({ bitrate: AUDIO_BITRATE }) } : {},
  });
  if (!conversion.isValid) throw new Error(conversion.discardedTracks.map((d) => d.reason).join(", ") || "invalid");
  if (!mute && audioTrack && !conversion.utilizedTracks.some((t) => t.type === "audio")) throw new Error("no-sound" satisfies ExportProblem);
  conversion.onProgress = onProgress;
  signal.cancel = () => conversion.cancel();
  await conversion.execute();
  const buffer = (output.target as BufferTarget).buffer;
  if (!buffer) throw new Error("empty");
  return new Blob([buffer], { type: "video/mp4" });
}
