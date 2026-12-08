// Video editor: small studio parts (a panel without an outline, an icon button, the Keys list).
import { Keyboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { videoSubs as t } from "@/content";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

// Studio parts: a panel without an outline (a soft shade tells it apart) and a small icon button with a tooltip.
// `scroll`: the content scrolls inside the panel's padding (the panel keeps its round corners; the scrollbar's room is always
// kept, so nothing moves when it appears).
export function Panel({ step, title, actions, className = "", scroll, children }: { step?: number; title: string; actions?: React.ReactNode; className?: string; scroll?: boolean; children: React.ReactNode }) {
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
export function IconButton({ label, why, onClick, disabled, className = "", children }: { label: string; why?: string; onClick: () => void; disabled?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={disabled && why ? why : label} aria-disabled={disabled || undefined} onClick={() => { if (!disabled) onClick(); }} className={`grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none aria-disabled:cursor-not-allowed aria-disabled:opacity-35 aria-disabled:hover:bg-transparent ${className}`}>
      {children}
    </button>
  );
}

// The keyboard keys, as a short list behind one button (instead of a long line of small text).
export function KeysButton() {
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

