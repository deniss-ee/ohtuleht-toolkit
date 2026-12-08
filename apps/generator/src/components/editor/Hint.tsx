import { useState } from "react";
import { CircleHelp } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

// A small "?" beside a label: the explanation of a field, shown on hover or on a tap (phones have no hover), never as a grey line
// under the field. Keeps the screens light: the text is there for whoever wants it (plan: docs/SIMPLIFY.md).
export function Hint({ text, label }: { text: string; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label ?? text}
          className="inline-grid size-5 shrink-0 place-items-center rounded-full align-middle text-muted-foreground/70 transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          onPointerEnter={(e) => { if (e.pointerType === "mouse") setOpen(true); }}
          onPointerLeave={(e) => { if (e.pointerType === "mouse") setOpen(false); }}
          onClick={(e) => { e.preventDefault(); setOpen((o) => !o); }}
        >
          <CircleHelp className="size-3.5" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" align="start" className="w-72 text-sm leading-snug" onOpenAutoFocus={(e) => e.preventDefault()}>
        {text}
      </PopoverContent>
    </Popover>
  );
}
