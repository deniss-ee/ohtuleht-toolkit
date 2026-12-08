// Video editor: the list of subtitles and cards on the left (one row per plain subtitle, one tile per card).
import { AlignHorizontalJustifyCenter, ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { videoSubs as t } from "@/content";
import { DEFAULT_WIDTH, formatTime, type Cue } from "@/lib/subs";
import { IconButton } from "@/components/video/Parts";

// One plain subtitle in the list: its number, its time (a click jumps there) and its text. Enter starts the next subtitle
// right after this one, so a whole talk can be typed in one go while the video is paused; Shift+Enter is a new line.
export function CaptionRow({ cue, index, chosen, active, onChoose, onChange, onEditStart, onNext, onRemove }: { cue: Cue; index: number; chosen: boolean; active: boolean; onChoose: () => void; onChange: (p: Partial<Cue>) => void; onEditStart: () => void; onNext: () => void; onRemove: () => void }) {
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
export function CueCard({ cue, index, open, active, duration, onOpen, onChange, onEditStart, onRemove, onCentre }: { cue: Cue; index: number; open: boolean; active: boolean; duration: number; onOpen: () => void; onChange: (p: Partial<Cue>) => void; onEditStart: () => void; onRemove: () => void; onCentre: () => void }) {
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

