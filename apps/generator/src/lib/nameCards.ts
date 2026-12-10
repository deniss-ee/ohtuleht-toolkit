import type { Shot, Speaker } from "@/lib/reframe";
import { newCue, type Cue } from "@/lib/subs";

// One card where each person first speaks. A card that is already there keeps its place, role and text; its times too,
// unless the cut it belongs to was moved.
export function nameCardsFor(shots: Shot[], speakers: Speaker[], duration: number, old: Cue[]): Cue[] {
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
