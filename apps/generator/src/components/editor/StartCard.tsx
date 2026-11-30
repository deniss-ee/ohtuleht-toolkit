import type { ReactNode } from "react";
import { ArrowRight, type LucideIcon } from "lucide-react";
import { IconChip, type Tone } from "@/components/editor/IconChip";
import { Badge } from "@/components/ui/badge";

// A card that is a way in (v2, docs/REDESIGN.md; the Guide topics): icon, title and text, optional small labels, and "Open →" at the bottom.
// The whole card is the button and lifts a little on hover, like the tiles of the start screens; no red button on every card
// (red stays for the main action of a screen). `variant` is kept for old callers and no longer changes the look.
export function StartCard({
  icon,
  title,
  text,
  badges,
  action,
  onAction,
  tone = "red",
  disabled,
  extra,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  badges?: string[];
  action: string;
  onAction: () => void;
  variant?: "default" | "outline";
  tone?: Tone; // colour of the icon
  disabled?: boolean;
  extra?: ReactNode; // anything the card needs besides the button (for example a hidden file input)
}) {
  return (
    <button type="button" disabled={disabled} onClick={onAction} className="ol-lift flex h-full flex-col gap-3 rounded-xl bg-card p-4 text-left shadow-panel ring-1 ring-foreground/[0.07] focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-60">
      <span className="flex items-start gap-3">
        <IconChip icon={icon} tone={disabled ? "ink" : tone} />
        <span className="grid min-w-0 gap-0.5">
          <span className="font-semibold">{title}</span>
          <span className="text-sm text-muted-foreground">{text}</span>
        </span>
      </span>
      {badges && badges.length > 0 && (
        <span className="flex flex-wrap gap-1.5">
          {badges.map((b) => (
            <Badge key={b} variant="secondary" className="font-normal">
              {b}
            </Badge>
          ))}
        </span>
      )}
      <span className="mt-auto flex items-center gap-1 text-sm font-medium text-muted-foreground">
        {action} {!disabled && <ArrowRight className="size-3.5" aria-hidden />}
      </span>
      {extra}
    </button>
  );
}
