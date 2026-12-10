import type { ReactNode } from "react";
import { Ellipsis } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InMenu } from "@/components/editor/HoverPill";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ui } from "@/content";

// The top bar of an editor or a tool keeps only what you need all the time: Back, the name, the status and the downloads.
// The extra tools (file weight, full size, example, language, theme) live in one "⋯" menu, on every screen size
// (lighter screens, docs/SIMPLIFY.md; before, they filled the bar on a computer).

export function BarMore({ children }: { children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label={ui.moreTools} title={ui.moreTools}>
          <Ellipsis className="size-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-auto min-w-56 flex-col items-stretch gap-2 p-2 [&>*]:justify-start">
        <InMenu.Provider value={true}>{children}</InMenu.Provider>
      </PopoverContent>
    </Popover>
  );
}

// Downloads: on a phone a full-width row of equal buttons, on a wide screen at the end of the bar.
export function BarDownloads({ children }: { children: ReactNode }) {
  return <div className="order-last flex w-full min-w-0 items-center gap-2 lg:order-none lg:w-auto [&>*]:h-auto [&>*]:min-h-9 [&>*]:min-w-0 [&>*]:flex-1 [&>*]:py-1.5 [&>*]:whitespace-normal lg:[&>*]:flex-none lg:[&>*]:whitespace-nowrap">{children}</div>;
}
