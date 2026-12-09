// Video editor, who speaks when: the typed time, the five places, the person colours and the forms that add a person.
import { useState } from "react";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { videoSubs as t } from "@/content";
import { POSITIONS } from "@/lib/reframe";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

// A time typed by hand (0:12, 1:05 or plain seconds). It shows `value` (it follows the playhead) until it is typed in; the typed
// time is taken at Enter or when the field is left, and Esc gives it up. Fixed width, so nothing beside it moves.
export function TimeInput({ label, value, onCommit }: { label: string; value: string; onCommit: (text: string) => boolean }) {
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

// The colours of the people (on the timeline and the buttons): one palette of five soft tones (one per person, MAX_PEOPLE). They have the same lightness
// and strength (OKLCH 0.82 / 0.10) and only the hue changes, so none is louder or muddier than another, and all carry black
// text. Not brand colours on purpose: the brand has only red, yellow and grey, too few to tell five people apart, and red is
// for the buttons. Neighbours in the list are far apart on the colour wheel, so the first people always look different.
const PERSON_COLOURS = [
  "bg-[oklch(0.82_0.1_250)] text-black", // blue
  "bg-[oklch(0.82_0.1_80)] text-black", // sand
  "bg-[oklch(0.82_0.1_185)] text-black", // teal
  "bg-[oklch(0.82_0.1_345)] text-black", // pink
  "bg-[oklch(0.82_0.1_135)] text-black", // green
] as const;
const PERSON_DOTS = ["bg-[oklch(0.82_0.1_250)]", "bg-[oklch(0.82_0.1_80)]", "bg-[oklch(0.82_0.1_185)]", "bg-[oklch(0.82_0.1_345)]", "bg-[oklch(0.82_0.1_135)]"] as const;
export const personColour = (c?: number) => PERSON_COLOURS[(c ?? 0) % PERSON_COLOURS.length];
export const personDot = (c?: number) => PERSON_DOTS[(c ?? 0) % PERSON_DOTS.length];

// A person's button (the bar and the part menu). The coloured dot is how you know the person, so it always shows; the chosen
// one is dark (light in dark mode) and keeps its dot.
export function PersonChip({ name, c, on, onClick }: { name: string; c?: number; on: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`flex h-8 max-w-40 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none ${on ? "bg-foreground text-background" : "bg-foreground/[0.06] hover:bg-foreground/10"}`}>
      <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${personDot(c)} ${on ? "ring-2 ring-background" : ""}`} />
      <span className="truncate">{name}</span>
    </button>
  );
}

// A name and an Add button: a person is added only when the name is confirmed (Enter or Add).
export function NewPersonForm({ onAdd, autoFocus }: { onAdd: (name: string) => void; autoFocus?: boolean }) {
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
export function AddPersonButton({ first, onAdd }: { first?: boolean; onAdd: (name: string) => void }) {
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
export function PosPicker({ label, value, onPick }: { label: string; value: number; onPick: (x: number) => void }) {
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

