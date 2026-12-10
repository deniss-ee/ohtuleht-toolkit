import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Maximize2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ui } from "@/content";

// "Full size": the page goes dark and the banner shows at its real size (1 px = 1 px), as it will look on the site, before it is
// downloaded. A banner wider than the window scrolls sideways inside the dark area. Esc, the cross or a click on the dark area closes it.
// `build` makes the banner's page (the editor's own preview page); `themes` adds a light / dark switch for banners that have both.
// sameOrigin: only for the banner whose preview plays a video from this page.
export function FullPreview({ build, width, height, themes, sameOrigin }: { build: (theme: "light" | "dark") => string; width: number; height: number; themes?: boolean; sameOrigin?: boolean }) {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  const dark = theme === "dark";
  return (
    <>
      <Button variant="ghost" size="sm" className="gap-2" title={ui.fullSize} onClick={() => setOpen(true)}>
        <Maximize2 className="size-4" />
        <span>{ui.fullSize}</span>
      </Button>
      {/* On the page itself: inside the "more" menu of a narrow screen it would be squeezed into the menu */}
      {open && createPortal(
        <div role="dialog" aria-modal="true" aria-label={ui.fullSize} className="fixed inset-0 z-[70] flex flex-col bg-black/85 backdrop-blur-sm animate-in fade-in-0 duration-150" onClick={() => setOpen(false)}>
          <div className="flex shrink-0 flex-wrap items-center gap-3 px-4 py-3 text-sm text-white/80" onClick={(e) => e.stopPropagation()}>
            <span className="font-medium text-white">{ui.fullSize}</span>
            <span className="font-mono text-xs">
              {width} × {height}
            </span>
            {themes && (
              <div role="group" aria-label={ui.fullSizeTheme} className="inline-flex gap-0.5 rounded-full bg-white/10 p-1">
                {(["light", "dark"] as const).map((m) => (
                  <button key={m} type="button" aria-pressed={theme === m} onClick={() => setTheme(m)} className={`rounded-full px-3 py-1 text-xs font-medium ${theme === m ? "bg-white text-black" : "text-white/80 hover:text-white"}`}>
                    {m === "light" ? ui.themeLight : ui.themeDark}
                  </button>
                ))}
              </div>
            )}
            <Button variant="ghost" size="icon-sm" className="ml-auto text-white hover:bg-white/15 hover:text-white" aria-label={ui.closeEsc} onClick={() => setOpen(false)}>
              <X className="size-5" />
            </Button>
          </div>
          {/* The banner at its real size, centred; wider than the window: it scrolls inside the dark area */}
          <div className="grid min-h-0 flex-1 overflow-auto p-6">
            <div className="m-auto shadow-2xl" style={{ width, height, background: dark ? "#0f0f0f" : "#fff" }} onClick={(e) => e.stopPropagation()}>
              <iframe title={ui.fullSize} sandbox={`allow-scripts allow-popups allow-popups-to-escape-sandbox${sameOrigin ? " allow-same-origin" : ""}`} srcDoc={build(theme)} width={width} height={height} className="block border-0" style={{ colorScheme: dark ? "dark" : "light" }} />
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
