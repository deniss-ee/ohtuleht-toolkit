// Video editor: the subtitles, look and framing of a video, kept in this browser under its name and size.
import type { Shot, Speaker } from "@/lib/reframe";
import type { Cue, SubsLook } from "@/lib/subs";

export type Reframe = { vertical: boolean; glide: boolean; shots: Shot[]; speakers?: Speaker[]; nameCards?: boolean };
const keptKey = (f: File) => `ol-subs:${f.name}:${f.size}`;
export function loadKept(f: File): { cues: Cue[]; look?: SubsLook; reframe?: Reframe } | null {
  try {
    const raw = localStorage.getItem(keptKey(f));
    return raw ? (JSON.parse(raw) as { cues: Cue[]; look?: SubsLook; reframe?: Reframe }) : null;
  } catch {
    return null;
  }
}
// false: storage is full or blocked, the work stays only in the page
export function saveKept(f: File, data: { cues: Cue[]; look: SubsLook; reframe: Reframe }): boolean {
  try {
    localStorage.setItem(keptKey(f), JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
