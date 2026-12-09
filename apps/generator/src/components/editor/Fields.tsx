import type { ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Hint } from "@/components/editor/Hint";

// A number box with a label. The hint is a "?" beside the label; a warning (something to fix) shows under the box.
export function Num({ id, label, value, min, max, step = 1, onChange, hint, warn }: { id: string; label: string; value: number; min: number; max?: number; step?: number; onChange: (v: number) => void; hint?: string; warn?: string }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}{hint && <Hint text={hint} />}</Label>
      <Input id={id} type="number" inputMode="decimal" min={min} max={max} step={step} value={value} onChange={(ev) => onChange(Number(ev.target.value))} />
      {warn && <p className="text-xs text-yellow-700 dark:text-yellow-300">{warn}</p>}
    </div>
  );
}

// A choice of a few options: one pill switch (studio look, docs/REDESIGN.md). The chosen option's hint is a "?" beside the label.
// A radio group underneath, so it works with the keyboard (arrows move between the options).
export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string; hint?: string; tip?: string; icon?: ReactNode }[]; onChange: (v: T) => void }) {
  // hint: the "?" beside the label for the chosen option; tip: only a tooltip on the option
  const hint = options.find((o) => o.id === value)?.hint;
  return (
    <div className="space-y-1.5">
      <span className="flex items-center gap-1 text-sm">{label}{hint && <Hint text={hint} />}</span>
      <div role="radiogroup" aria-label={label} className="flex w-full gap-0.5 rounded-full bg-foreground/[0.06] p-1">
        {options.map((o) => (
          <label key={o.id} title={o.tip} className="flex min-w-0 flex-1 cursor-pointer items-center justify-center rounded-full px-2 py-1.5 text-center text-[13px] leading-tight text-muted-foreground transition-colors hover:text-foreground has-checked:bg-foreground/15 has-checked:font-medium has-checked:text-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
            <input type="radio" name={label} className="sr-only" checked={value === o.id} onChange={() => onChange(o.id)} />
            {o.icon && <span aria-hidden className="mr-1.5 shrink-0 [&>svg]:size-4">{o.icon}</span>}
            {o.label}
          </label>
        ))}
      </div>
    </div>
  );
}
