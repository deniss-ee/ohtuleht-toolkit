import { useState, type ReactNode } from "react";
import { Ellipsis, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ui } from "@/content";

// The top bar of an editor or a tool on a phone (feedback 2026-12-02): the status pill and a "more" button on one row,
// the extra tools (weight, full size, example, language, theme) open under it only when asked, and the downloads as one even row.
// From 1024 px everything sits in one line, as before (`lg:contents` lets the parts join the bar's own row).

export function BarMore({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" size="icon" className="rounded-full lg:hidden" aria-expanded={open} aria-label={ui.moreTools} title={ui.moreTools} onClick={() => setOpen((o) => !o)}>
        {open ? <X className="size-4" /> : <Ellipsis className="size-4" />}
      </Button>
      <div className={`${open ? "flex" : "hidden"} order-last w-full flex-wrap items-center gap-2 lg:contents`}>{children}</div>
    </>
  );
}

// Downloads: on a phone a full-width row of equal buttons (after the extra tools), on a wide screen at the end of the bar.
export function BarDownloads({ children }: { children: ReactNode }) {
  return <div className="order-last flex w-full min-w-0 items-center gap-2 lg:order-none lg:w-auto [&>*]:min-w-0 [&>*]:flex-1 lg:[&>*]:flex-none">{children}</div>;
}
