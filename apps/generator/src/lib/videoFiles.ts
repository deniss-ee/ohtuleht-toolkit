// Video editor: reading what the person brings in.

// Subtitle files are usually UTF-8; older Windows ones use the Baltic code page.
export function readText(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("windows-1257").decode(buffer);
  }
}

// The sound as a row of peaks, for the timeline (the loudness in 2000 small pieces). Short videos only: the whole sound is decoded.
export async function wave(file: File): Promise<Float32Array> {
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
